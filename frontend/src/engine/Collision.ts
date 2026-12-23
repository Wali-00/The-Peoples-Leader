import * as THREE from "three";

/**
 * Simple walls for the game: every solid object is a box seen from above.
 * Characters are circles; if a circle overlaps a box it is pushed back out.
 */
export class CollisionWorld {
  private readonly boxes: THREE.Box3[] = [];
  private readonly closest = new THREE.Vector3();

  /** Makes a mesh solid (uses its bounding box). */
  addMesh(mesh: THREE.Object3D): void {
    mesh.updateWorldMatrix(true, true);
    this.boxes.push(new THREE.Box3().setFromObject(mesh));
  }

  /** Makes an area solid without a mesh, e.g. the edge of the map. */
  addBox(box: THREE.Box3): void {
    this.boxes.push(box);
  }

  /** Pushes a position out of every box it overlaps. radius = body size in metres. */
  resolve(position: THREE.Vector3, radius: number): void {
    for (const box of this.boxes) {
      if (position.y > box.max.y) continue; // standing on top / jumping over
      this.closest.set(
        THREE.MathUtils.clamp(position.x, box.min.x, box.max.x),
        0,
        THREE.MathUtils.clamp(position.z, box.min.z, box.max.z),
      );
      const dx = position.x - this.closest.x;
      const dz = position.z - this.closest.z;
      const distSq = dx * dx + dz * dz;
      if (distSq >= radius * radius) continue;
      if (distSq > 1e-8) {
        const dist = Math.sqrt(distSq);
        position.x += (dx / dist) * (radius - dist);
        position.z += (dz / dist) * (radius - dist);
      } else {
        // centre is inside the box: push out on the shortest side
        const left = position.x - box.min.x,
          right = box.max.x - position.x;
        const back = position.z - box.min.z,
          front = box.max.z - position.z;
        const m = Math.min(left, right, back, front);
        if (m === left) position.x = box.min.x - radius;
        else if (m === right) position.x = box.max.x + radius;
        else if (m === back) position.z = box.min.z - radius;
        else position.z = box.max.z + radius;
      }
    }
  }
}
