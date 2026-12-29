import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { seededRandom } from "../layout";
import type { TreeBark } from "./CampFire";
import { type Point, current } from "../valopur/plan";

/** Trunks that turn slowly between the houses: x, z. */
const CAUGHT: Point[] = [
  [60, -68],
  [43, -96],
  [58, -99],
  [40, -111.5],
  [66, -78],
];
/** So many more come down the river, and where they come from and go to along z. */
const RIVER = { count: 7, from: -138, to: -38 };
/** The river carries them so much quicker than a boat, in metres per second. */
const PACE = 1.9;
/** Points of a trunk that hit something, as a part of its length. */
const POINTS = [-0.42, -0.2, 0, 0.2, 0.42];

interface Trunk {
  mesh: THREE.Mesh;
  long: number;
  thick: number;
  /** null = it comes down the river. */
  home: Point | null;
  /** How it moves on its own. */
  seed: number;
  spin: number;
  /** Pushed by the boat, in metres per second. */
  push: THREE.Vector2;
}

/** The shorter way round whatever is before a trunk: 1 or -1 along x. */
function aside({ x, z }: THREE.Vector3, free: (x: number, z: number) => boolean): number {
  for (let far = 1; far < 8; far++) {
    if (free(x + far, z + 0.5)) return 1;
    if (free(x - far, z + 0.5)) return -1;
  }
  return 1;
}

/** ভাসা গাছ: trunks that float in the flood. A boat that hits one of them springs a leak. */
export class Driftwood {
  readonly root = new THREE.Group();
  private readonly trunks: Trunk[] = [];
  private readonly random = seededRandom(97);
  private time = 0;

  constructor(bark: TreeBark) {
    const material = new THREE.MeshStandardMaterial({
      map: bark.map,
      normalMap: bark.normalMap,
      roughness: 0.55, // wet
      color: "#8d8172",
    });
    for (let i = 0; i < CAUGHT.length + RIVER.count; i++) {
      const home = CAUGHT[i] ?? null;
      const long = 2.6 + this.random() * 1.9;
      const thick = 0.15 + this.random() * 0.08;
      const mesh = new THREE.Mesh(shape(long, thick, this.random), material);
      mesh.receiveShadow = true;
      this.root.add(mesh);
      this.trunks.push({ mesh, long, thick, home, seed: this.random() * 9, spin: this.random() - 0.5, push: new THREE.Vector2() });
    }
    this.root.visible = false;
    this.reset();
  }

  /** Everything is where it was in the beginning. */
  reset(): void {
    this.time = 0;
    this.trunks.forEach((trunk, i) => {
      const { mesh, home, push } = trunk;
      push.set(0, 0);
      mesh.rotation.set(0, trunk.seed * 2, 0, "YXZ");
      if (home) mesh.position.set(home[0], 0, home[1]);
      else {
        const share = (i - CAUGHT.length + 0.5) / RIVER.count;
        this.enter(trunk, RIVER.from + (RIVER.to - RIVER.from) * share);
      }
    });
  }

  /** A trunk appears in the river at this z, somewhere between its banks. */
  private enter({ mesh }: Trunk, z: number): void {
    // the strongest current is the middle of the river
    let [middle, most] = [70, 0];
    for (let x = 55; x < 130; x += 2) {
      const pace = Math.hypot(...current(x, z));
      if (pace > most) [middle, most] = [x, pace];
    }
    mesh.position.set(middle + (this.random() - 0.5) * 13, 0, z);
  }

  /** water = height of the surface; free = there is room for a trunk at this point. */
  update(dt: number, water: (x: number, z: number) => number, free: (x: number, z: number) => boolean): void {
    this.time += dt;
    for (const trunk of this.trunks) {
      const { mesh, home, push, seed } = trunk;
      const { position, rotation } = mesh;
      let [vx, vz] = current(position.x, position.z).map((v) => v * PACE);
      if (home) {
        // it swings to and fro where it has been caught
        const t = this.time * 0.22 + seed;
        vx = (home[0] + Math.sin(t) * 2.1 - position.x) * 0.3;
        vz = (home[1] + Math.cos(t * 0.8) * 1.5 - position.z) * 0.3;
      }
      const x = position.x + (vx + push.x) * dt;
      const z = position.z + (vz + push.y) * dt;
      if (free(x, z)) position.set(x, 0, z);
      else if (!home) position.x += aside(position, free) * PACE * 0.5 * dt;
      push.multiplyScalar(Math.exp(-0.9 * dt));
      rotation.y += (trunk.spin * 0.12 + push.length() * trunk.spin * 0.6) * dt;
      rotation.z = Math.sin(this.time * 1.3 + seed) * 0.03;
      rotation.x = Math.sin(this.time * 0.9 + seed) * 0.025;
      position.y = water(position.x, position.z) + trunk.thick * 0.12;
      if (!home && position.z > RIVER.to) this.enter(trunk, RIVER.from);
    }
  }

  /**
   * Something round hits a trunk: gives back how it is pushed away, or null.
   * The trunk is pushed the other way.
   */
  hit(at: THREE.Vector3, radius: number): THREE.Vector2 | null {
    for (const { mesh, long, thick, push } of this.trunks) {
      const { position, rotation } = mesh;
      if (Math.hypot(position.x - at.x, position.z - at.z) > long / 2 + radius + thick) continue;
      for (const part of POINTS) {
        const dx = at.x - position.x - Math.sin(rotation.y) * part * long;
        const dz = at.z - position.z - Math.cos(rotation.y) * part * long;
        const far = Math.hypot(dx, dz);
        const inside = radius + thick - far;
        if (inside <= 0 || far < 1e-4) continue;
        push.x -= (dx / far) * 0.5;
        push.y -= (dz / far) * 0.5;
        push.clampLength(0, 1.3);
        return new THREE.Vector2((dx / far) * inside, (dz / far) * inside);
      }
    }
    return null;
  }

  dispose(): void {
    for (const { mesh } of this.trunks) mesh.geometry.dispose();
    (this.trunks[0].mesh.material as THREE.Material).dispose();
  }
}

/** A broken trunk along z, thinner at one end, with the stumps of a few branches. */
function shape(long: number, thick: number, random: () => number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const trunk = new THREE.CylinderGeometry(thick * 0.72, thick, long, 12, 8);
  const { position, uv } = trunk.attributes;
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i) / long;
    // it is a little bent, and not quite round
    const uneven = 1 + 0.09 * Math.sin(y * 17 + Math.atan2(position.getZ(i), position.getX(i)) * 3);
    position.setX(i, position.getX(i) * uneven + Math.sin(y * 3.1) * long * 0.03);
    position.setZ(i, position.getZ(i) * uneven);
    uv.setY(i, uv.getY(i) * long * 0.7);
  }
  parts.push(trunk);
  for (let i = 0; i < 4; i++) {
    const stump = new THREE.CylinderGeometry(thick * 0.14, thick * 0.3, 0.35 + random() * 0.55, 7, 1);
    stump.translate(0, 0.25, 0);
    stump.rotateZ(0.7 + random() * 0.5);
    stump.rotateY(random() * Math.PI * 2);
    stump.translate(0, (i / 4 - 0.35) * long, 0);
    parts.push(stump);
  }
  const all = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  all.rotateX(Math.PI / 2);
  all.computeVertexNormals();
  return all;
}
