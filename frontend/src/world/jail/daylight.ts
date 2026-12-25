import * as THREE from "three";
import { seededRandom } from "../layout";

/** The window that the sun shines through, in the wall at x. */
export interface SunWindow {
  x: number;
  y0: number;
  y1: number;
  z0: number;
  z1: number;
  /** Its bars: one every so many metres, and half their thickness. */
  barEvery: number;
  barHalf: number;
  /** The wall that ends the beam. */
  end: number;
}

const LONG = 4.6;

/**
 * Sunbeams in dusty air. The beam is cut into thin sheets, one set standing and one
 * lying; each sheet adds the light of the air around it.
 */
export function createBeam(
  w: SunWindow,
  sun: THREE.Vector3,
  color: THREE.Color,
): THREE.Mesh {
  const position: number[] = [];
  const side: number[] = [];
  const index: number[] = [];
  const sheet = (a: THREE.Vector3, b: THREE.Vector3, n: THREE.Vector3) => {
    const first = position.length / 3;
    for (const p of [a, b])
      for (const t of [-0.3, LONG]) {
        position.push(...p.clone().addScaledVector(sun, t).toArray());
        side.push(...n.toArray());
      }
    index.push(first, first + 1, first + 2, first + 2, first + 1, first + 3);
  };
  const at = (y: number, z: number) => new THREE.Vector3(w.x, y, z);
  const up = new THREE.Vector3(0, 1, 0);
  const across = new THREE.Vector3(0, 0, 1);
  const SHEETS = 56;
  const gapZ = (w.z1 - w.z0) / SHEETS;
  const gapY = (w.y1 - w.y0) / SHEETS;
  const n1 = sun.clone().cross(up).normalize();
  const n2 = sun.clone().cross(across).normalize();
  // the length of a normal tells how much air one sheet stands for
  const thick1 = gapZ * Math.abs(n1.z);
  const thick2 = gapY * Math.abs(n2.y);
  for (let i = 0; i < SHEETS; i++) {
    const z = w.z0 + (i + 0.5) * gapZ;
    sheet(at(w.y0, z), at(w.y1, z), n1.clone().multiplyScalar(thick1));
  }
  for (let i = 0; i < SHEETS; i++) {
    const y = w.y0 + (i + 0.5) * gapY;
    sheet(at(y, w.z0), at(y, w.z1), n2.clone().multiplyScalar(thick2));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(side, 3));
  g.setIndex(index);
  const other = n1.clone().cross(n2).lengthSq() > 0 ? n2 : n1;
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uSun: { value: sun },
      uColor: { value: color },
      uN1: { value: n1 },
      uN2: { value: other },
    },
    vertexShader: /* glsl */ `
      varying vec3 vAt, vSide;
      void main() {
        vAt = position;
        vSide = normal;
        gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vAt, vSide;
      uniform vec3 uSun, uColor, uN1, uN2;
      float hash(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
      float noise(vec3 p) {
        vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
                   mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
      }
      void main() {
        if (vAt.x > ${w.x.toFixed(3)} || vAt.z > ${w.end.toFixed(3)} || vAt.y < 0.0) discard;
        // where this bit of light came through the window
        float t = (${w.x.toFixed(3)} - vAt.x) / -uSun.x;
        vec3 hole = vAt - uSun * t;
        float soft = 0.004 + t * 0.007;
        float bar = abs(mod(hole.z - ${w.z0.toFixed(3)}, ${w.barEvery.toFixed(4)}) - ${(w.barEvery / 2).toFixed(4)});
        float open = smoothstep(${w.barHalf.toFixed(4)} - soft, ${w.barHalf.toFixed(4)} + soft, bar);
        open *= smoothstep(${w.y0.toFixed(3)}, ${w.y0.toFixed(3)} + soft * 2.0, hole.y) * smoothstep(${w.y1.toFixed(3)}, ${w.y1.toFixed(3)} - soft * 2.0, hole.y);
        open *= smoothstep(${w.z0.toFixed(3)}, ${w.z0.toFixed(3)} + soft * 2.0, hole.z) * smoothstep(${w.z1.toFixed(3)}, ${w.z1.toFixed(3)} - soft * 2.0, hole.z);
        vec3 v = normalize(vAt - cameraPosition);
        float thick = length(vSide);
        float facing = abs(dot(vSide / thick, v));
        // both sets show the same air: the one that is seen flatter counts more
        float a = pow(abs(dot(uN1, v)), 4.0), b = pow(abs(dot(uN2, v)), 4.0);
        float share = pow(facing, 4.0) / (a + b + 1e-6);
        float dust = 0.55 + 0.9 * noise(vAt * 2.3) * noise(vAt * 6.1 + 4.0) * 2.0;
        // forward scattering: brighter when one looks towards the window
        float towards = 0.55 + 0.75 * pow(max(0.0, dot(-uSun, v)), 3.0);
        float near = smoothstep(0.15, 1.6, distance(vAt, cameraPosition));
        vec3 light = uColor * open * dust * towards * near * share * thick / max(0.12, facing);
        // so little light per sheet would be rounded to steps: a random part hides them
        float grain = hash(vec3(gl_FragCoord.xy * 0.37, vAt.x + vAt.y)) / 255.0;
        gl_FragColor = vec4(open > 0.0 ? light + grain - 0.5 / 255.0 : vec3(0.0), 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(g, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  return mesh;
}

/** Specks of dust that light up when they float through the beam. */
export class Motes {
  readonly points: THREE.Points;
  private readonly seeds: number[][] = [];
  private readonly w: SunWindow;
  private readonly sun: THREE.Vector3;

  constructor(w: SunWindow, sun: THREE.Vector3, color: THREE.Color) {
    this.w = w;
    this.sun = sun;
    const random = seededRandom(5);
    const COUNT = 420;
    for (let i = 0; i < COUNT; i++)
      this.seeds.push(Array.from({ length: 7 }, () => random()));
    const g = new THREE.BufferGeometry();
    g.setAttribute(
      "position",
      new THREE.BufferAttribute(new Float32Array(COUNT * 3), 3),
    );
    g.setAttribute(
      "power",
      new THREE.BufferAttribute(new Float32Array(COUNT), 1),
    );
    const material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uColor: { value: color }, uHeight: { value: 1080 } },
      vertexShader: /* glsl */ `
        attribute float power;
        uniform float uHeight;
        varying float vPower;
        void main() {
          vec4 at = viewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * at;
          float size = 0.0042 * projectionMatrix[1][1] * uHeight * 0.5 / -at.z;
          gl_PointSize = max(1.6, size);
          vPower = power * min(1.0, size / 1.6) * smoothstep(0.25, 1.1, -at.z);
        }`,
      fragmentShader: /* glsl */ `
        varying float vPower;
        uniform vec3 uColor;
        void main() {
          float d = length(gl_PointCoord - 0.5) * 2.0;
          gl_FragColor = vec4(uColor * vPower * smoothstep(1.0, 0.2, d), 1.0);
          #include <colorspace_fragment>
        }`,
    });
    this.points = new THREE.Points(g, material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 6;
  }

  update(time: number, pictureHeight: number): void {
    const { w, sun } = this;
    const at = this.points.geometry.attributes.position;
    const power = this.points.geometry.attributes.power;
    this.seeds.forEach(([a, b, c, d, e, f, size], i) => {
      // a place in the beam, and a slow way of its own through it
      const t = 0.1 + a * 3.4;
      const drift = (s: number, r: number) =>
        Math.sin(time * (0.12 + s * 0.2) + r * 40) * 0.16 +
        Math.sin(time * (0.4 + r * 0.3) + s * 60) * 0.025;
      const x = w.x + sun.x * t + drift(d, e);
      const y =
        w.y0 + (w.y1 - w.y0) * (b * 1.5 - 0.25) + sun.y * t + drift(e, f);
      const z =
        w.z0 + (w.z1 - w.z0) * (c * 1.4 - 0.2) + sun.z * t + drift(f, d);
      at.setXYZ(i, x, y, z);
      const back = (w.x - x) / -sun.x;
      const holeY = y - sun.y * back;
      const holeZ = z - sun.z * back;
      const bar = Math.abs(
        ((holeZ - w.z0) % w.barEvery) - w.barEvery / 2,
      );
      const lit =
        holeY > w.y0 &&
        holeY < w.y1 &&
        holeZ > w.z0 &&
        holeZ < w.z1 &&
        bar > w.barHalf &&
        z < w.end &&
        y > 0.02;
      const edge = lit ? Math.min(1, (bar - w.barHalf) / 0.012) : 0;
      power.setX(i, edge * (0.25 + size * size * 0.9));
    });
    at.needsUpdate = true;
    power.needsUpdate = true;
    (this.points.material as THREE.ShaderMaterial).uniforms.uHeight.value =
      pictureHeight;
  }
}
