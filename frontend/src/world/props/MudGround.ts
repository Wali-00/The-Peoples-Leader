import * as THREE from "three";
import { freeMemory } from "../../engine/freeMemory";

/** A soft place in a lane: its middle, and half its size in metres. */
export type MudPatch = [x: number, z: number, wide: number, long: number];

/** Soft places in the lanes after the flood. One can always drive past them. */
const MUD: MudPatch[] = [
  [15.4, -3.2, 1.35, 1.9],
  [17.9, -13.2, 1.3, 2.1],
  [16.6, -21.6, 1.3, 1.9],
  [20.4, -30.2, 1.4, 2.1],
  [18.6, -38.6, 1.35, 2],
];

/** Mud and water in a lane; first on the way from the bazaar to the school, on the morning after the storm. */
export class MudGround {
  readonly root = new THREE.Group();
  private readonly patches: MudPatch[];

  constructor(patches = MUD, color = "#3d2e1e") {
    this.patches = patches;
    const mud = new THREE.MeshStandardMaterial({
      color,
      roughness: 0.22,
      transparent: true,
      depthWrite: false,
      vertexColors: true,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    });
    const water = mud.clone();
    water.color.set("#5a5348");
    water.roughness = 0.03;
    patches.forEach(([x, z, wide, long], n) => {
      for (const [part, material, high] of [[1.25, mud, 0.014], [0.72, water, 0.018]] as const) {
        const patch = new THREE.Mesh(blot(wide * part, long * part, n * 3.7 + part), material);
        patch.position.set(x, high, z);
        patch.receiveShadow = true;
        this.root.add(patch);
      }
    });
    this.root.userData.moves = true;
    this.root.visible = false;
  }

  /** How deep a wheel at this point is in the mud, 0..1. */
  at(x: number, z: number): number {
    let deep = 0;
    for (const [mx, mz, wide, long] of this.patches) {
      const away = Math.hypot((x - mx) / wide, (z - mz) / long);
      deep = Math.max(deep, 1 - THREE.MathUtils.smoothstep(away, 0.6, 1.1));
    }
    return deep;
  }

  dispose(): void {
    freeMemory(this.root);
  }
}

/** A flat patch without a round shape; it fades out at its edge. */
function blot(wide: number, long: number, seed: number): THREE.BufferGeometry {
  const parts = 48;
  const rings = [0, 0.55, 0.8, 1];
  const fade = [0.92, 0.9, 0.75, 0];
  const at: number[] = [];
  const color: number[] = [];
  const index: number[] = [];
  rings.forEach((r, k) => {
    for (let i = 0; i <= parts; i++) {
      const a = (i / parts) * Math.PI * 2;
      const edge = 1 + 0.16 * Math.sin(a * 3 + seed) + 0.1 * Math.sin(a * 7 + seed * 2) + 0.05 * Math.sin(a * 13 + seed);
      at.push(Math.cos(a) * r * edge * wide, 0, Math.sin(a) * r * edge * long);
      color.push(1, 1, 1, fade[k]);
      if (k === 0 || i === parts) continue;
      const [b, c] = [k * (parts + 1) + i, (k - 1) * (parts + 1) + i];
      index.push(c, c + 1, b, b, c + 1, b + 1);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(color, 4));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
