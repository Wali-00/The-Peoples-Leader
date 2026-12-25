import * as THREE from "three";
import type { CollisionWorld } from "../../engine/Collision";
import { type Rect, SHEET } from "./plan";

/** Side of a square of the grid, in metres. */
const FINE = 0.1;
const WIDE = Math.ceil((SHEET[2] - SHEET[0]) / FINE);
const LONG = Math.ceil((SHEET[3] - SHEET[1]) / FINE);
/** What is lower one steps over; what hangs higher one walks under. */
const LOW = 0.11;
const HIGH = 1.62;

/**
 * Makes everything solid that a body would bump into: sacks, baskets, bicycles, posts.
 * It looks at the triangles of the meshes themselves, so nothing can be forgotten.
 * known = places that are solid already, or steps to walk on; ground = height of the land.
 */
export function solidify(
  things: THREE.Object3D[],
  known: Rect[],
  ground: (x: number, z: number) => number,
  world: CollisionWorld,
): void {
  /** How high something stands in every square; 0 = free. */
  const grid = new Float32Array(WIDE * LONG);
  const each = ([x0, z0, x1, z1]: Rect, value: number) => {
    const from = Math.floor((x0 - SHEET[0]) / FINE);
    const to = Math.ceil((x1 - SHEET[0]) / FINE);
    for (let k = Math.floor((z0 - SHEET[1]) / FINE); k < (z1 - SHEET[1]) / FINE; k++)
      grid.fill(value, k * WIDE + from, k * WIDE + to);
  };
  for (const rect of known) each(rect, -1);
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const p = new THREE.Vector3();
  const mark = () => {
    const i = Math.floor((p.x - SHEET[0]) / FINE);
    const k = Math.floor((p.z - SHEET[1]) / FINE);
    if (i < 0 || k < 0 || i >= WIDE || k >= LONG) return;
    const at = k * WIDE + i;
    if (grid[at] < 0) return;
    const land = ground(p.x, p.z);
    if (p.y < land + LOW || p.y > land + HIGH) return;
    grid[at] = Math.max(grid[at], p.y, 0.01);
  };
  const triangle = () => {
    if (Math.min(a.y, b.y, c.y) > HIGH || Math.max(a.y, b.y, c.y) < -2.5) return;
    const longest = Math.sqrt(
      Math.max(a.distanceToSquared(b), b.distanceToSquared(c), c.distanceToSquared(a)),
    );
    const n = Math.max(1, Math.ceil(longest / (FINE * 0.8)));
    for (let i = 0; i <= n; i++)
      for (let k = 0; k <= n - i; k++) {
        const u = i / n;
        const w = k / n;
        p.copy(a).multiplyScalar(1 - u - w).addScaledVector(b, u).addScaledVector(c, w);
        mark();
      }
  };
  for (const thing of things) {
    thing.updateWorldMatrix(true, true);
    thing.traverse((o) => {
      const { isMesh, geometry, matrixWorld } = o as THREE.Mesh;
      if (!isMesh) return;
      const { position } = geometry.attributes;
      const { index } = geometry;
      const count = index?.count ?? position.count;
      const corner = (out: THREE.Vector3, i: number) =>
        out
          .fromBufferAttribute(position, index ? index.getX(i) : i)
          .applyMatrix4(matrixWorld);
      for (let i = 0; i < count; i += 3) {
        corner(a, i);
        corner(b, i + 1);
        corner(c, i + 2);
        triangle();
      }
    });
  }
  for (const rect of known) each(rect, 0);
  for (const box of boxes(grid)) world.addSmall(box);
}

/** Joins squares to boxes, so there is less to look at while somebody walks. */
function* boxes(grid: Float32Array): Generator<THREE.Box3> {
  for (let k = 0; k < LONG; k++)
    for (let i = 0; i < WIDE; i++) {
      if (grid[k * WIDE + i] === 0) continue;
      let wide = 1;
      while (i + wide < WIDE && grid[k * WIDE + i + wide] > 0 && wide < 60) wide++;
      let long = 1;
      const full = (row: number) => {
        for (let n = 0; n < wide; n++)
          if (grid[row * WIDE + i + n] === 0) return false;
        return true;
      };
      while (k + long < LONG && long < 60 && full(k + long)) long++;
      let top = 0;
      for (let row = k; row < k + long; row++)
        for (let n = i; n < i + wide; n++) {
          top = Math.max(top, grid[row * WIDE + n]);
          grid[row * WIDE + n] = 0;
        }
      const x = SHEET[0] + i * FINE;
      const z = SHEET[1] + k * FINE;
      yield new THREE.Box3(
        new THREE.Vector3(x, -9, z),
        new THREE.Vector3(x + wide * FINE, top, z + long * FINE),
      );
    }
}
