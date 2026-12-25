import * as THREE from "three";
import { groundHeight } from "../world/layout";

/** Bones too small to matter for where a body rests. */
const SMALL = /Hand(Thumb|Index|Middle|Ring|Pinky)|_End$/;

/** Looking for the outermost skin points in these directions. */
const DIRECTIONS: THREE.Vector3[] = [];
for (const x of [-1, 1])
  for (const y of [-1, 1])
    for (const z of [-1, 1])
      DIRECTIONS.push(new THREE.Vector3(x, y, z).normalize());
for (const s of [-1, 1])
  DIRECTIONS.push(
    new THREE.Vector3(s, 0, 0),
    new THREE.Vector3(0, s, 0),
    new THREE.Vector3(0, 0, s),
  );

/** The soil is uneven by less than this, so only points this low can touch it. */
const UNEVEN = 0.05;

interface ContactPoint {
  mesh: THREE.SkinnedMesh;
  index: number;
  /** Where it is right now. */
  at: THREE.Vector3;
}

/**
 * Keeps a body on the ground. The animations were made for another body, so
 * played as they are, a fallen man floats a little or sinks into the soil.
 * This finds the lowest point of the skin, whatever it is (a sole, a knee,
 * a back), and tells how far the body must move so it just touches the ground.
 */
export class GroundContact {
  private readonly points: ContactPoint[] = [];

  /** Call while the model is in its rest pose. */
  constructor(model: THREE.Object3D) {
    model.traverse((o) => {
      const mesh = o as THREE.SkinnedMesh;
      if (!mesh.isSkinnedMesh) return;
      // Hair and lashes are see-through strips, never what a body lies on.
      if ((mesh.material as THREE.Material).transparent) return;
      this.collect(mesh);
    });
  }

  /** Picks the outermost points of every body part: a few hundred instead of 20 000. */
  private collect(mesh: THREE.SkinnedMesh): void {
    const { position, skinIndex, skinWeight } = mesh.geometry.attributes;
    const at = new THREE.Vector3();
    const best = new Map<number, { index: number; reach: number }[]>();
    for (let i = 0; i < position.count; i++) {
      let bone = -1;
      for (let k = 0; k < 4; k++)
        if (skinWeight.getComponent(i, k) > 0.5)
          bone = skinIndex.getComponent(i, k);
      if (bone < 0 || SMALL.test(mesh.skeleton.bones[bone].name)) continue;
      let list = best.get(bone);
      if (!list) {
        list = DIRECTIONS.map(() => ({ index: -1, reach: -Infinity }));
        best.set(bone, list);
      }
      at.fromBufferAttribute(position, i);
      DIRECTIONS.forEach((d, k) => {
        const reach = d.dot(at);
        if (reach > list[k].reach) list[k] = { index: i, reach };
      });
    }
    const chosen = new Set<number>();
    for (const list of best.values())
      for (const { index } of list) chosen.add(index);
    for (const index of chosen)
      this.points.push({ mesh, index, at: new THREE.Vector3() });
  }

  /**
   * How far up (+) or down (-) the body must move to rest on the ground.
   * base = the height the character is meant to be at (above 0 in a jump).
   */
  correction(
    base: number,
    ground: (x: number, z: number) => number = groundHeight,
  ): number {
    let lowest = Infinity;
    for (const { mesh, index, at } of this.points) {
      mesh.getVertexPosition(index, at).applyMatrix4(mesh.matrixWorld);
      lowest = Math.min(lowest, at.y);
    }
    let need = -Infinity;
    for (const { at } of this.points) {
      if (at.y > lowest + UNEVEN) continue;
      need = Math.max(need, ground(at.x, at.z) - (at.y - base));
    }
    return need === -Infinity ? 0 : need;
  }
}
