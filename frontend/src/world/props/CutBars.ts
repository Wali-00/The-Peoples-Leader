import * as THREE from "three";

/** The iron bars of a window that somebody can saw off, and that are whole again later. */
export class CutBars {
  private iron: THREE.BufferGeometry | null = null;
  /** So many corners of triangles come before those of the bars. */
  private rest = 0;

  /** scene = everything that is already built; window = the part of the bars that will be gone. */
  constructor(scene: THREE.Object3D, window: THREE.Box3) {
    scene.updateMatrixWorld(true);
    scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (this.iron || !mesh.isMesh || mesh.name !== "metal" || !mesh.geometry.index) return;
      const { geometry, matrixWorld } = mesh;
      geometry.computeBoundingBox();
      if (!geometry.boundingBox!.clone().applyMatrix4(matrixWorld).intersectsBox(window)) return;
      if (this.sort(geometry, matrixWorld, window)) this.iron = geometry;
    });
  }

  /** The triangles of the bars go to the end of the list. False if there are none. */
  private sort(geometry: THREE.BufferGeometry, world: THREE.Matrix4, window: THREE.Box3): boolean {
    const index = geometry.index!;
    const at = geometry.attributes.position;
    const [corner, sum] = [new THREE.Vector3(), new THREE.Vector3()];
    const [stays, goes]: [number[], number[]] = [[], []];
    for (let i = 0; i < index.count; i += 3) {
      const three = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
      sum.set(0, 0, 0);
      for (const k of three) sum.addScaledVector(corner.fromBufferAttribute(at, k).applyMatrix4(world), 1 / 3);
      (window.containsPoint(sum) ? goes : stays).push(...three);
    }
    if (goes.length === 0) return false;
    this.rest = stays.length;
    [...stays, ...goes].forEach((k, i) => index.setX(i, k));
    index.needsUpdate = true;
    return true;
  }

  set gone(on: boolean) {
    this.iron?.setDrawRange(0, on ? this.rest : Infinity);
  }
}
