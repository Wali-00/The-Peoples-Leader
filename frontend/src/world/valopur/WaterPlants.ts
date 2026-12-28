import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { wind } from "../Foliage";
import { noise, seededRandom } from "../layout";
import { sunThrough } from "./sunThrough";
import { POND, SHEET, WATER, insideBanks, insidePond, landHeight, type Rect } from "./plan";

/** Side of a square that is seen or not seen as a whole. */
const PATCH = 26;

type Spot = { x: number; y: number; z: number; size: number; high: number; turn: number; colour: THREE.Color };

/**
 * What grows in and at the water: reeds along the banks, and shapla with its round leaves
 * on the pond. Where, follows from the depth of the water and from noise.
 */
export class WaterPlants {
  readonly root = new THREE.Group();
  /** Tall enough to be mirrored. */
  readonly reeds = new THREE.Group();

  /** free = places where people go into the water or cross it. */
  constructor(free: Rect[]) {
    const taken = (x: number, z: number, room: number) =>
      free.some(([x0, z0, x1, z1]) => x > x0 - room && x < x1 + room && z > z0 - room && z < z1 + room);
    this.lay(this.reeds, WaterPlants.reedSpots(taken), reed(), reedMaterial());
    const pads = WaterPlants.padSpots(taken);
    this.lay(this.root, pads, pad(), floating("#ffffff"));
    // a flower at every sixth leaf
    const flowers = pads
      .filter((_, i) => i % 6 === 0)
      .map((s) => ({ ...s, x: s.x + s.size * 1.3, size: 0.1 + s.size * 0.12, high: 0.1 + s.size * 0.12, colour: new THREE.Color(s.turn > 3 ? "#ffffff" : "#ffb3cf") }));
    this.lay(this.root, flowers, shapla(), floating("#ffffff"));
    this.root.add(this.reeds);
  }

  private static reedSpots(taken: (x: number, z: number, room: number) => boolean): Spot[] {
    const r = seededRandom(515);
    const spots: Spot[] = [];
    const step = 0.55;
    for (let x = 27; x < SHEET[2]; x += step)
      for (let z = SHEET[1]; z < 72; z += step) {
        const px = x + r() * step;
        const pz = z + r() * step;
        const luck = r();
        const turn = r() * 6.28;
        const tall = r();
        if (insideBanks(px, pz) < -0.5) continue;
        const y = landHeight(px, pz);
        if (y > WATER + 0.12 || y < WATER - 0.42) continue;
        // they stand in groups with open banks between them
        const group = noise(px * 0.13 + 7, pz * 0.13);
        if (group < 0.56 || luck > (group - 0.5) * 3.4 || taken(px, pz, 2.2)) continue;
        const high = 0.8 + group * 0.5 + tall * 0.5;
        const dry = tall * 0.5;
        spots.push({ x: px, y: y - 0.05, z: pz, size: 0.8 + tall * 0.5, high, turn, colour: new THREE.Color(0.55 + dry * 0.5, 0.72 + dry * 0.12, 0.3) });
      }
    return spots;
  }

  private static padSpots(taken: (x: number, z: number, room: number) => boolean): Spot[] {
    const r = seededRandom(616);
    const spots: Spot[] = [];
    const [x0, z0, x1, z1] = POND;
    for (let i = 0; i < 9000 && spots.length < 420; i++) {
      const x = x0 + r() * (x1 - x0);
      const z = z0 + r() * (z1 - z0);
      const size = 0.13 + r() ** 2 * 0.2;
      const turn = r() * 6.28;
      const depth = WATER - landHeight(x, z);
      if (insidePond(x, z) < 0 || depth < 0.35 || depth > 1.9) continue;
      if (noise(x * 0.16 + 40, z * 0.16) < 0.6 || taken(x, z, 3.5)) continue;
      if (spots.some((s) => Math.hypot(s.x - x, s.z - z) < (s.size + size) * 0.92)) continue;
      const old = r();
      spots.push({ x, y: WATER + 0.012, z, size, high: size, turn, colour: new THREE.Color(0.17 + old * 0.2, 0.36 + old * 0.08, 0.1) });
    }
    return spots;
  }

  /** Those that stand together become one mesh. */
  private lay(to: THREE.Group, spots: Spot[], shape: THREE.BufferGeometry, material: THREE.Material): void {
    const patches = new Map<string, Spot[]>();
    for (const s of spots) {
      const name = `${Math.floor(s.x / PATCH)},${Math.floor(s.z / PATCH)}`;
      const list = patches.get(name);
      if (list) list.push(s);
      else patches.set(name, [s]);
    }
    const o = new THREE.Object3D();
    for (const list of patches.values()) {
      const mesh = new THREE.InstancedMesh(shape, material, list.length);
      list.forEach(({ x, y, z, size, high, turn, colour }, i) => {
        o.position.set(x, y, z);
        o.rotation.y = turn;
        o.scale.set(size, high, size);
        o.updateMatrix();
        mesh.setMatrixAt(i, o.matrix);
        mesh.setColorAt(i, colour);
      });
      mesh.receiveShadow = true;
      mesh.computeBoundingSphere();
      to.add(mesh);
    }
  }
}

/** A bunch of long bent blades, 1 high. */
function reed(): THREE.BufferGeometry {
  const r = seededRandom(4);
  const position: number[] = [];
  const normal: number[] = [];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + r();
    const [x, z] = [Math.cos(a), Math.sin(a)];
    const foot = 0.02 + r() * 0.14;
    const lean = 0.05 + r() * 0.26;
    const tall = 0.6 + r() * 0.4;
    const half = 0.009 + r() * 0.006;
    const at = (t: number, side: number) => {
      const out = foot + lean * t * t;
      return [x * out - z * half * side, tall * (t - 0.18 * t * t * (lean > 0.2 ? 1.6 : 1)), z * out + x * half * side];
    };
    const rows = [0, 0.4, 0.75];
    rows.forEach((t, k) => {
      const next = rows[k + 1];
      const thin = 1 - k * 0.15;
      if (next === undefined) position.push(...at(t, -thin), ...at(t, thin), ...at(1, 0));
      else
        position.push(
          ...at(t, -thin), ...at(t, thin), ...at(next, thin - 0.15),
          ...at(t, -thin), ...at(next, thin - 0.15), ...at(next, 0.15 - thin),
        );
    });
    for (let k = 0; k < 15; k++) normal.push(x * 0.4, 0.9, z * 0.4);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
  return g;
}

/** A round leaf with its cut, lying on the water; radius 1. */
function pad(): THREE.BufferGeometry {
  const g = new THREE.CircleGeometry(1, 14, 0.2, Math.PI * 2 - 0.4);
  g.rotateX(-Math.PI / 2);
  g.deleteAttribute("uv");
  return g;
}

/** Shapla: two rings of pointed petals that open upwards; radius about 1. */
function shapla(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (const [count, open, long] of [[9, 0.45, 1], [7, 0.95, 0.8]])
    for (let i = 0; i < count; i++) {
      const petal = new THREE.CircleGeometry(0.5, 5);
      petal.scale(long, 0.34, 1).translate(0.5 * long, 0, 0).rotateX(-Math.PI / 2).rotateZ(open).rotateY(((i + open) / count) * Math.PI * 2);
      parts.push(petal);
    }
  const heart = new THREE.SphereGeometry(0.16, 6, 4).translate(0, 0.2, 0);
  parts.push(heart);
  const g = mergeGeometries(parts);
  g.deleteAttribute("uv");
  g.translate(0, 0.15, 0);
  return g;
}

function reedMaterial(): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial({ color: "#6f8f45", side: THREE.DoubleSide });
  material.customProgramCacheKey = () => "reeds";
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = wind.uTime;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uTime;\nvarying float vTall;")
      .replace(
        "#include <project_vertex>",
        /* glsl */ `
        vTall = position.y;
        vec4 mvPosition = instanceMatrix * vec4(transformed, 1.0);
        vec3 root = instanceMatrix[3].xyz;
        float gust = sin(root.x * 0.4 + root.z * 0.3 - uTime * 1.4) * 0.6 + sin(root.x * 2.1 + root.z * 1.7 + uTime * 2.6) * 0.4;
        mvPosition.xz += vec2(0.09, 0.04) * (gust + 0.5) * vTall * vTall;
        mvPosition = modelViewMatrix * mvPosition;
        gl_Position = projectionMatrix * mvPosition;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vTall;")
      .replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb *= mix(0.4, 1.2, vTall);");
    sunThrough(shader, 0.8);
  };
  return material;
}

/** Things on the water rise and sink with it. */
function floating(color: string): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({ color, roughness: 0.42, side: THREE.DoubleSide });
  material.customProgramCacheKey = () => "floating";
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = wind.uTime;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uTime;")
      .replace(
        "#include <project_vertex>",
        /* glsl */ `
        vec4 mvPosition = instanceMatrix * vec4(transformed, 1.0);
        mvPosition.y += 0.006 * sin(mvPosition.x * 2.3 + uTime * 0.9) + 0.005 * sin(mvPosition.z * 3.1 - uTime * 1.2);
        mvPosition.xz += 0.02 * vec2(sin(uTime * 0.31 + instanceMatrix[3].x), cos(uTime * 0.27 + instanceMatrix[3].z));
        mvPosition = modelViewMatrix * mvPosition;
        gl_Position = projectionMatrix * mvPosition;`,
      );
  };
  return material;
}
