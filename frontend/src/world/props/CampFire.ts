import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { freeMemory } from "../../engine/freeMemory";
import { type Obstacle, away } from "../../engine/Collision";
import { Kit, type Look } from "../bazaar/Kit";
import { LANDSCAPE, REFLECTED } from "../layers";
import { seededRandom } from "../layout";
import { wear } from "../pbr";

/** A trunk of a tree on which one man sits: the angle round the fire, and its height. */
interface Seat {
  angle: number;
  away: number;
  high: number;
}

/** The pictures of the bark of a tree. */
export interface TreeBark {
  map: THREE.Texture;
  normalMap: THREE.Texture;
  /** Its shade and roughness, see pbr.ts. */
  light: THREE.Texture;
}

/** Four seats; the side of the lane, in the east, is open. */
const SEATS: Seat[] = [
  { angle: -1.2, away: 1.6, high: 0.44 },
  { angle: -2.2, away: 1.6, high: 0.45 },
  { angle: 3.02, away: 1.62, high: 0.43 },
  { angle: 0.12, away: 1.62, high: 0.45 },
];
/** Nobody walks into the ring of bricks. */
const RING = 0.46;
/** The light of the flames: how strong, how high above the ground, and how far it reaches in metres. */
const LIGHT = { color: "#ff8f45", strong: 12.5, high: 0.62, far: 24, fades: 1 };
const EMBERS = 26;
const SMOKE = 16;

const NOISE = /* glsl */ `
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
               mix(hash(i + vec2(0.0, 1.0)), hash(i + 1.0), f.x), f.y);
  }
  float fbm(vec2 p) {
    return noise(p) * 0.55 + noise(p * 2.1 + 3.7) * 0.29 + noise(p * 4.3 + 9.1) * 0.16;
  }`;

const FLAME = {
  vertexShader: /* glsl */ `
    varying vec2 vAt;
    void main() {
      vAt = vec2(uv.x * 2.0 - 1.0, uv.y);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    uniform float uTime, uSeed;
    varying vec2 vAt;
    ${NOISE}
    void main() {
      float y = vAt.y;
      // the higher, the more the air tears at it
      float sway = (fbm(vec2(vAt.x * 0.9 + uSeed, y * 1.5 - uTime * 1.25)) - 0.5) * 1.15 * y;
      float x = abs(vAt.x + sway);
      float tongues = fbm(vec2(vAt.x * 2.6 + uSeed * 3.0, y * 2.1 - uTime * 2.3));
      float wide = 0.62 * pow(1.0 - y, 0.62) * (0.45 + tongues * 1.1);
      float body = 1.0 - smoothstep(wide * 0.25, wide, x);
      float heat = body * (1.0 - smoothstep(0.35, 1.0, y + (0.5 - tongues) * 0.9));
      heat *= smoothstep(0.0, 0.07, y);
      if (heat < 0.01) discard;
      vec3 color = mix(vec3(0.62, 0.06, 0.0), vec3(1.0, 0.25, 0.02), smoothstep(0.05, 0.5, heat));
      color = mix(color, vec3(1.0, 0.55, 0.13), smoothstep(0.5, 0.95, heat));
      gl_FragColor = vec4(color * (0.9 + heat * 0.7), heat * 0.8);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};

/** Points that rise from the fire: `look` is size, brightness and a number that differs. */
const RISING = {
  vertexShader: /* glsl */ `
    attribute vec3 look;
    varying vec3 vLook;
    uniform float uHigh;
    void main() {
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      vLook = vec3(position.y, look.y, look.z);
      gl_PointSize = look.x * projectionMatrix[1][1] * uHigh / max(0.2, -mv.z);
      gl_Position = projectionMatrix * mv;
    }`,
  smoke: /* glsl */ `
    varying vec3 vLook;
    ${NOISE}
    void main() {
      vec2 p = gl_PointCoord - 0.5;
      float soft = smoothstep(0.5, 0.05, length(p));
      float cloud = fbm(p * 5.0 + vLook.z);
      float a = soft * smoothstep(0.2, 0.75, cloud) * vLook.y;
      if (a < 0.004) discard;
      // lit by the fire from below, by the moon above
      vec3 color = mix(vec3(0.5, 0.24, 0.1), vec3(0.085, 0.1, 0.13), smoothstep(0.6, 2.2, vLook.x));
      gl_FragColor = vec4(color, a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  ember: /* glsl */ `
    varying vec3 vLook;
    void main() {
      float a = smoothstep(0.5, 0.1, length(gl_PointCoord - 0.5)) * vLook.y;
      gl_FragColor = vec4(vec3(1.0, 0.42, 0.1) * 2.6, a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};

/** Something that rises: where it began, how it goes, and its age. */
interface Riser {
  x: number;
  z: number;
  age: number;
  span: number;
  size: number;
}

/**
 * A camp fire between bricks, with four trunks to sit on. The men bring all of it for one
 * night. The origin is the middle of the fire on the ground.
 */
export class CampFire implements Obstacle {
  readonly root = new THREE.Group();
  /** The camera looks past it. */
  readonly place = this.root;
  readonly boxes: THREE.Box3[] = [];
  private readonly flames: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>[] = [];
  /** While nothing burns here a film may borrow it, see KeyLight. */
  readonly light = new THREE.PointLight(LIGHT.color, 0, LIGHT.far, LIGHT.fades);
  private readonly glow: THREE.MeshStandardMaterial;
  /** Bricks, wood, bottles and trunks: everything but the flames and their light. */
  private readonly camp = new THREE.Group();
  /** Those who sat here in mission ঘ have drunk something; friends do not. */
  private bottles: THREE.Object3D | null = null;
  private readonly fire = new THREE.Group();
  private readonly smoke: Rising;
  private readonly embers: Rising;
  private readonly random = seededRandom(41);
  private time = 0;
  private burns = false;
  /** Where it was in mission ঘ. */
  private home: THREE.Vector3 | null = null;

  constructor(surfaces: Record<Look, THREE.Material>, bark: TreeBark) {
    this.camp.add(this.hearth(surfaces), ...trunks(bark));
    this.glow = new THREE.MeshStandardMaterial({
      color: "#120c09",
      emissive: "#ff4a10",
      emissiveIntensity: 0,
      roughness: 1,
    });
    this.camp.add(this.coals());
    for (const seed of [0.3, 4.1, 8.7]) this.flames.push(this.flame(seed));
    this.smoke = new Rising(SMOKE, RISING.smoke, false);
    this.embers = new Rising(EMBERS, RISING.ember, true);
    this.fire.add(...this.flames, this.smoke.points, this.embers.points);
    this.light.position.y = LIGHT.high;
    // the light is always there, so nothing has to be made again when the fire begins
    for (const layer of [REFLECTED, LANDSCAPE]) this.light.layers.enable(layer);
    this.root.add(this.camp, this.fire, this.light);
    this.camp.visible = this.fire.visible = false;
    for (let i = 0; i < 200; i++) this.rise(0.1);
  }

  /** Where a man sits, on the ground right under him, and how he is turned. */
  seat(i: number): { at: THREE.Vector3; turn: number } {
    const { angle, away } = SEATS[i];
    const at = new THREE.Vector3(Math.sin(angle) * away, 0, Math.cos(angle) * away);
    return { at: at.add(this.root.position), turn: angle + Math.PI };
  }

  /** By day, and after that night, nothing of it lies about. */
  set here(on: boolean) {
    this.camp.visible = on;
  }

  set burning(on: boolean) {
    this.burns = on;
    this.fire.visible = on;
    this.glow.emissiveIntensity = on ? 1.6 : 0;
    if (!on) {
      this.light.intensity = 0;
      return;
    }
    // a film may have borrowed the light
    this.light.color.set(LIGHT.color);
    this.light.position.set(0, LIGHT.high, 0);
  }

  /** Friends sit at it somewhere else for one evening, without bottles; null = it is over. */
  gather(at: THREE.Vector3 | null): void {
    this.home ??= this.root.position.clone();
    this.root.position.copy(at ?? this.home);
    this.bottles!.visible = at === null;
    this.here = this.burning = at !== null;
  }

  get burning(): boolean {
    return this.burns;
  }

  /** Bricks, burnt wood, and what the men have left lying about. */
  private hearth(surfaces: Record<Look, THREE.Material>): THREE.Group {
    const kit = new Kit();
    const random = seededRandom(5);
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * Math.PI * 2 + random() * 0.14;
      const r = RING - 0.03 + random() * 0.04;
      const color = new THREE.Color("#8d4632").multiplyScalar(0.55 + random() * 0.4);
      const turn: [number, number, number] = [0, a + (random() - 0.5) * 0.3, (random() - 0.5) * 0.16];
      kit.box("concrete", [0.23, 0.075, 0.115], [Math.sin(a) * r, 0.035, Math.cos(a) * r], color, turn);
    }
    // wood that leans together, black at the lower ends
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + random() * 0.5;
      const [x, z] = [Math.sin(a), Math.cos(a)];
      const [out, high] = [0.3 + random() * 0.08, 0.2 + random() * 0.16];
      const middle: [number, number, number] = [x * 0.13, high * 0.62, z * 0.13];
      kit.bar("wood", [x * out, 0.03, z * out], middle, 0.026 + random() * 0.012, "#0c0705", 7);
      kit.bar("wood", middle, [-x * 0.05, high + 0.04, -z * 0.05], 0.022, "#2a1a10", 7);
    }
    const drunk = new Kit();
    // a bottle that stands, one that lies, and two clay cups
    const glass = "#2c5a3a";
    drunk.bar("shiny", [-0.95, 0, 0.98], [-0.95, 0.17, 0.98], 0.034, glass, 10);
    drunk.bar("shiny", [-0.95, 0.17, 0.98], [-0.95, 0.25, 0.98], 0.014, glass, 8);
    drunk.bar("shiny", [0.42, 0.034, -1.02], [0.58, 0.034, -1.08], 0.034, glass, 10);
    drunk.bar("shiny", [0.58, 0.03, -1.08], [0.655, 0.026, -1.108], 0.014, glass, 8);
    for (const [x, z] of [
      [-0.78, -0.35],
      [0.62, 0.93],
    ])
      kit.bar("concrete", [x, 0, z], [x, 0.055, z], 0.03, "#a4583a", 10);
    const hearth = kit.build(surfaces);
    hearth.traverse((o) => {
      o.castShadow = true;
    });
    this.bottles = drunk.build(surfaces);
    hearth.add(ash(), this.bottles);
    return hearth;
  }

  /** Pieces that glow under the flames. */
  private coals(): THREE.InstancedMesh {
    const random = seededRandom(9);
    const coals = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.036), this.glow, 34);
    const m = new THREE.Matrix4();
    const turn = new THREE.Euler();
    for (let i = 0; i < coals.count; i++) {
      const [a, r] = [random() * 7, Math.sqrt(random()) * 0.28];
      m.makeRotationFromEuler(turn.set(random() * 3, random() * 3, 0));
      m.setPosition(Math.sin(a) * r, 0.02 + (0.28 - r) * 0.14, Math.cos(a) * r);
      coals.setMatrixAt(i, m);
    }
    return coals;
  }

  private flame(seed: number): THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial> {
    const material = new THREE.ShaderMaterial({
      ...FLAME,
      uniforms: { uTime: { value: 0 }, uSeed: { value: seed } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const high = seed < 1 ? 1.02 : 0.72;
    const shape = new THREE.PlaneGeometry(seed < 1 ? 0.78 : 0.6, high);
    shape.translate(0, high / 2, 0);
    const mesh = new THREE.Mesh(shape, material);
    if (seed > 1) mesh.position.set(Math.sin(seed) * 0.13, 0, Math.cos(seed) * 0.13);
    mesh.position.y = 0.03;
    mesh.renderOrder = 6;
    return mesh;
  }

  /** eye = the camera: the flames always show it their broad side. */
  update(dt: number, eye: THREE.Camera): void {
    if (!this.burns) return;
    this.time += dt;
    const { time, light } = this;
    for (const flame of this.flames) {
      flame.material.uniforms.uTime.value = time;
      const { x, z } = flame.position;
      flame.rotation.y = Math.atan2(
        eye.position.x - this.root.position.x - x,
        eye.position.z - this.root.position.z - z,
      );
    }
    const flicker =
      Math.sin(time * 9.1) * 0.05 + Math.sin(time * 15.7 + 1) * 0.045 + Math.sin(time * 27.3 + 2) * 0.03;
    light.intensity = LIGHT.strong * (1 + flicker);
    light.position.x = Math.sin(time * 6.3) * 0.03;
    light.position.z = Math.cos(time * 7.9) * 0.03;
    this.rise(dt);
  }

  private rise(dt: number): void {
    const { random, time } = this;
    this.smoke.update(dt, (p) => {
      p.x = (random() - 0.5) * 0.2;
      p.z = (random() - 0.5) * 0.2;
      p.span = 3.4 + random() * 1.8;
      p.size = 0.34 + random() * 0.2;
    }, ({ x, z, age, span, size }) => {
      const k = age / span;
      const drift = age * age * 0.045;
      return {
        at: [x + drift + Math.sin(time * 0.5 + z * 30) * 0.1 * k, 0.65 + age * 0.72, z - drift * 0.35],
        size: size * (1 + k * 3.2),
        bright: 0.5 * Math.min(1, k * 5) * (1 - k) ** 1.5,
      };
    });
    this.embers.update(dt, (p) => {
      p.x = (random() - 0.5) * 0.3;
      p.z = (random() - 0.5) * 0.3;
      p.span = 0.7 + random() * 1.5;
      p.size = 0.007 + random() * 0.009;
    }, ({ x, z, age, span, size }) => {
      const k = age / span;
      const swirl = Math.sin(age * 5 + x * 40) * 0.09 * k;
      return {
        at: [x * (1 + k) + swirl + k * 0.16, 0.2 + age * 1.15, z * (1 + k) + Math.cos(age * 4 + z * 30) * 0.07 * k],
        size,
        bright: (1 - k) * (0.6 + Math.sin(age * 31) * 0.4),
      };
    });
  }

  /** The ring and the trunks are in the way. */
  pushOut(position: THREE.Vector3, radius: number): void {
    if (!this.camp.visible) return;
    const { x, y, z } = this.root.position;
    if (position.y < y - 0.4 || position.y > y + 0.5) return;
    if (Math.hypot(position.x - x, position.z - z) > 3) return;
    away(position, x, z, RING + 0.05 + radius);
    for (const { angle, away: far } of SEATS)
      for (const along of [-0.22, 0, 0.22])
        away(
          position,
          x + Math.sin(angle) * far + Math.cos(angle) * along,
          z + Math.cos(angle) * far - Math.sin(angle) * along,
          0.2 + radius,
        );
  }

  dispose(): void {
    freeMemory(this.root);
    for (const { points } of [this.smoke, this.embers]) points.geometry.dispose();
  }
}

/** The four pieces of a tree on which they sit: rough bark, and the rings of the years at both ends. */
function trunks({ map, normalMap, light }: TreeBark): THREE.Mesh[] {
  const random = seededRandom(71);
  const barks: THREE.BufferGeometry[] = [];
  const cuts: THREE.BufferGeometry[] = [];
  const LONG = 0.74;
  for (const { angle, away: far, high } of SEATS) {
    const r = high / 2;
    // not quite round, and a little thicker at one end
    const bumps = [random() * 6, random() * 6];
    const round = (a: number, y: number) =>
      r * (1 + Math.sin(a * 2 + bumps[0]) * 0.035 + Math.sin(a * 5 + bumps[1]) * 0.02 + (y / LONG) * 0.07);
    const side = new THREE.CylinderGeometry(1, 1, LONG, 26, 4, true);
    const at = side.attributes.position;
    for (let i = 0; i < at.count; i++) {
      const a = Math.atan2(at.getX(i), at.getZ(i));
      const wide = round(a, at.getY(i));
      at.setXYZ(i, Math.sin(a) * wide, at.getY(i), Math.cos(a) * wide);
    }
    const uv = side.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i), uv.getY(i) * 0.5 + bumps[0]);
    side.computeVertexNormals();
    const pair = [1, -1].map((s) => {
      const cut = new THREE.CircleGeometry(1, 26);
      const p = cut.attributes.position;
      cut.rotateX((-s * Math.PI) / 2);
      for (let i = 0; i < p.count; i++) {
        const [x, z] = [p.getX(i), p.getZ(i)];
        const wide = round(Math.atan2(x, z), (s * LONG) / 2) * 0.985;
        p.setXYZ(i, x * wide, (s * LONG) / 2, z * wide);
      }
      return cut;
    });
    const lie = new THREE.Matrix4()
      .makeRotationY(angle)
      .setPosition(Math.sin(angle) * far, r * 0.985, Math.cos(angle) * far)
      .multiply(new THREE.Matrix4().makeRotationZ(Math.PI / 2));
    for (const g of [side, ...pair]) g.applyMatrix4(lie);
    barks.push(side);
    cuts.push(...pair);
  }
  const bark = new THREE.MeshStandardMaterial({
    map,
    normalMap,
    normalScale: new THREE.Vector2(1.6, 1.6),
    color: "#a8947c",
  });
  wear(bark, light);
  const rings = new THREE.MeshStandardMaterial({ map: yearRings(), roughness: 0.9 });
  return ([
    [barks, bark],
    [cuts, rings],
  ] as const).map(([list, material]) => {
    const mesh = new THREE.Mesh(mergeGeometries([...list]), material);
    for (const g of list) g.dispose();
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  });
}

/** The cut end of a trunk. */
function yearRings(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const ink = canvas.getContext("2d")!;
  const random = seededRandom(3);
  ink.fillStyle = "#9c7a4f";
  ink.fillRect(0, 0, 256, 256);
  for (let r = 126; r > 3; r -= 3 + random() * 4) {
    ink.beginPath();
    for (let a = 0; a <= 6.3; a += 0.2) {
      const wave = r * (1 + Math.sin(a * 3 + 1) * 0.02 + Math.sin(a * 7) * 0.008);
      ink.lineTo(131 + Math.sin(a) * wave, 126 + Math.cos(a) * wave);
    }
    ink.strokeStyle = `rgba(70, 42, 20, ${0.25 + random() * 0.4})`;
    ink.lineWidth = 0.8 + random() * 1.4;
    ink.stroke();
  }
  // it has dried and split
  ink.strokeStyle = "rgba(35, 20, 10, 0.75)";
  for (const a of [0.4, 2.3, 3.9, 5.2]) {
    ink.lineWidth = 1 + random() * 1.6;
    ink.beginPath();
    ink.moveTo(131 + Math.sin(a) * 12, 126 + Math.cos(a) * 12);
    ink.lineTo(131 + Math.sin(a + 0.08) * 60, 126 + Math.cos(a + 0.08) * 60);
    ink.lineTo(131 + Math.sin(a) * (80 + random() * 40), 126 + Math.cos(a) * (80 + random() * 40));
    ink.stroke();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

/** Grey ash and black earth, thin at the edge. */
function ash(): THREE.Mesh {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const ink = canvas.getContext("2d")!;
  const random = seededRandom(23);
  const spot = (x: number, y: number, r: number, color: string) => {
    const g = ink.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, "rgba(0,0,0,0)");
    ink.fillStyle = g;
    ink.fillRect(x - r, y - r, r * 2, r * 2);
  };
  spot(128, 128, 128, "rgba(16,12,10,0.95)");
  spot(128, 128, 84, "rgba(16,12,10,0.9)");
  for (let i = 0; i < 90; i++) {
    const [a, r] = [random() * 7, random() ** 0.7 * 78];
    const grey = Math.round(70 + random() * 70);
    spot(128 + Math.sin(a) * r, 128 + Math.cos(a) * r, 5 + random() * 15, `rgba(${grey},${grey - 4},${grey - 10},0.4)`);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(
    new THREE.CircleGeometry(0.95, 32).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 1, depthWrite: false }),
  );
  mesh.position.y = 0.012;
  mesh.receiveShadow = true;
  return mesh;
}

/** Smoke or sparks: points that rise, disappear and begin again. */
class Rising {
  readonly points: THREE.Points;
  private readonly material: THREE.ShaderMaterial;
  private readonly risers: Riser[];
  private readonly at: THREE.BufferAttribute;
  private readonly look: THREE.BufferAttribute;

  constructor(count: number, fragmentShader: string, shines: boolean) {
    this.risers = Array.from({ length: count }, (_, i) => ({ x: 0, z: 0, age: -i * 0.24, span: 0, size: 1 }));
    this.at = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
    const look = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) look[i * 3 + 2] = i * 5.3;
    this.look = new THREE.BufferAttribute(look, 3);
    const shape = new THREE.BufferGeometry();
    shape.setAttribute("position", this.at);
    shape.setAttribute("look", this.look);
    this.material = new THREE.ShaderMaterial({
      uniforms: { uHigh: { value: 700 } },
      vertexShader: RISING.vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      blending: shines ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.points = new THREE.Points(shape, this.material);
    this.points.frustumCulled = false;
    const size = new THREE.Vector2();
    this.points.onBeforeRender = (renderer) => {
      this.material.uniforms.uHigh.value = renderer.getDrawingBufferSize(size).y / 2;
    };
    this.points.renderOrder = shines ? 8 : 7;
  }

  update(
    dt: number,
    begin: (riser: Riser) => void,
    show: (riser: Riser) => { at: [number, number, number]; size: number; bright: number },
  ): void {
    this.risers.forEach((riser, i) => {
      const before = riser.age;
      riser.age += dt;
      if (riser.age > riser.span || (before < 0 && riser.age >= 0)) {
        riser.age = Math.max(0, riser.age - riser.span);
        begin(riser);
      }
      const { at, size, bright } = riser.age < 0 ? { at: [0, 0, 0], size: 0, bright: 0 } : show(riser);
      this.at.setXYZ(i, at[0], at[1], at[2]);
      this.look.setXY(i, size, Math.max(0, bright));
    });
    this.at.needsUpdate = this.look.needsUpdate = true;
  }
}
