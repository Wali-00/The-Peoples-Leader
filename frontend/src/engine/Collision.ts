import * as THREE from "three";

/** Walls are looked up by the square of ground they stand on, this many metres wide. */
const CELL = 6;

/** What hangs higher than this over the feet does not stop anybody. */
export const HEADROOM = 1.75;

/** Something solid that moves about or is not square, e.g. a boat. */
export interface Obstacle {
  /** Pushes a position out of it. radius = body size in metres. */
  pushOut(position: THREE.Vector3, radius: number): void;
  /** What hides the view: boxes in the coordinates of this thing. */
  readonly place: THREE.Object3D;
  readonly boxes: THREE.Box3[];
}

/** Pushes a point out of a circle on the ground. */
export function away(p: THREE.Vector3, x: number, z: number, radius: number): void {
  const [dx, dz] = [p.x - x, p.z - z];
  const far = Math.hypot(dx, dz);
  if (far >= radius || far < 1e-4) return;
  p.x += (dx / far) * (radius - far);
  p.z += (dz / far) * (radius - far);
}

/**
 * Simple walls for the game: every solid object is a box seen from above.
 * Characters are circles; if a circle overlaps a box it is pushed back out.
 */
export class CollisionWorld {
  private readonly cells = new Map<number, THREE.Box3[]>();
  private readonly found = new Set<THREE.Box3>();
  /** Thin things such as posts: they stop people, not the view. */
  private readonly thin = new Set<THREE.Box3>();
  private readonly obstacles: Obstacle[] = [];
  private readonly closest = new THREE.Vector3();

  /** Makes a mesh solid (uses its bounding box). */
  addMesh(mesh: THREE.Object3D): void {
    mesh.updateWorldMatrix(true, true);
    this.addBox(new THREE.Box3().setFromObject(mesh));
  }

  /** Makes an area solid without a mesh, e.g. the edge of the map. */
  addBox(box: THREE.Box3): void {
    const { min, max } = box;
    this.eachCell(min.x, min.z, max.x, max.z, (key) => {
      const list = this.cells.get(key);
      if (list) list.push(box);
      else this.cells.set(key, [box]);
    });
  }

  private eachCell(
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    visit: (key: number) => void,
  ): void {
    for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++)
      for (let k = Math.floor(z0 / CELL); k <= Math.floor(z1 / CELL); k++)
        visit(i * 100_000 + k);
  }

  /** All walls that touch this part of the ground. */
  private near(x0: number, z0: number, x1: number, z1: number) {
    this.found.clear();
    this.eachCell(x0, z0, x1, z1, (key) => {
      for (const box of this.cells.get(key) ?? []) this.found.add(box);
    });
    return this.found;
  }

  /** Makes a post solid; the camera may look past it. */
  addPost(x: number, z: number, radius: number, height = 3): void {
    const box = new THREE.Box3(
      new THREE.Vector3(x - radius, 0, z - radius),
      new THREE.Vector3(x + radius, height, z + radius),
    );
    this.addSmall(box);
  }

  /** Stops people, but the camera may look past it. */
  addSmall(box: THREE.Box3): void {
    this.addBox(box);
    this.thin.add(box);
  }

  /** Makes something solid that is not a box or does not stay where it is. */
  addObstacle(obstacle: Obstacle): void {
    this.obstacles.push(obstacle);
  }

  /** Pushes a position out of every box it overlaps. radius = body size in metres. */
  resolve(position: THREE.Vector3, radius: number): void {
    const { x, z } = position;
    for (const box of this.near(x - radius, z - radius, x + radius, z + radius)) {
      if (position.y > box.max.y) continue; // standing on top / jumping over
      if (position.y + HEADROOM < box.min.y) continue; // walking under it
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
    for (const obstacle of this.obstacles) obstacle.pushOut(position, radius);
  }

  /** Every wall, fence and post; things that move are not among them. */
  get walls(): Set<THREE.Box3> {
    return new Set([...this.cells.values()].flat());
  }

  /** How deep somebody would stand in something solid, in metres; 0 = he has room there. */
  depth(position: THREE.Vector3, radius: number): number {
    const { x, y, z } = position;
    let most = 0;
    for (const { min, max } of this.near(x - radius, z - radius, x + radius, z + radius)) {
      if (y > max.y || y + HEADROOM < min.y) continue;
      const dx = Math.max(min.x - x, x - max.x);
      const dz = Math.max(min.z - z, z - max.z);
      const away =
        dx > 0 && dz > 0 ? Math.hypot(dx, dz) : Math.max(dx, dz);
      most = Math.max(most, radius - away);
    }
    for (const obstacle of this.obstacles) {
      obstacle.pushOut(this.closest.copy(position), radius);
      most = Math.max(most, Math.hypot(this.closest.x - x, this.closest.z - z));
    }
    return most;
  }

  private readonly ray = new THREE.Ray();
  private readonly own = new THREE.Ray();
  private readonly inverse = new THREE.Matrix4();
  private readonly thick = new THREE.Box3();
  private readonly hit = new THREE.Vector3();

  /** How far one can see from a point towards another; margin = distance kept from walls. */
  clearView(from: THREE.Vector3, to: THREE.Vector3, margin: number): number {
    let clear = from.distanceTo(to);
    this.ray.origin.copy(from);
    this.ray.direction.subVectors(to, from).normalize();
    const walls = this.near(
      Math.min(from.x, to.x) - margin,
      Math.min(from.z, to.z) - margin,
      Math.max(from.x, to.x) + margin,
      Math.max(from.z, to.z) + margin,
    );
    for (const box of walls)
      if (!this.thin.has(box))
        clear = Math.min(clear, this.meets(this.ray, box, margin));
    for (const { place, boxes } of this.obstacles) {
      if (place.position.distanceTo(from) > clear + 6) continue;
      this.own.copy(this.ray);
      this.own.applyMatrix4(this.inverse.copy(place.matrixWorld).invert());
      for (const box of boxes)
        clear = Math.min(clear, this.meets(this.own, box, margin));
    }
    return clear;
  }

  /** How far along a ray it meets a box; Infinity = never. */
  private meets(ray: THREE.Ray, box: THREE.Box3, margin: number): number {
    this.thick.copy(box).expandByScalar(margin);
    // the eye stands close to this wall: only what is really behind it counts
    const target = this.thick.containsPoint(ray.origin) ? box : this.thick;
    const hit = ray.intersectBox(target, this.hit);
    return hit ? hit.distanceTo(ray.origin) : Infinity;
  }
}
