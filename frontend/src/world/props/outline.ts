import * as THREE from "three";

type Flat = [x: number, z: number];

/**
 * The line round somebody at one height, as a rope would lie: seen from above, in the space of
 * `within`. near = half the height of the layer, far = nothing beyond this counts.
 */
export function outline(body: THREE.Object3D, within: THREE.Object3D, high: number, near: number, far: number, more: Flat[]): Flat[] {
  body.updateMatrixWorld(true);
  const inside = within.matrixWorld.clone().invert();
  const at = new THREE.Vector3();
  const points: Flat[] = [...more];
  body.traverse((o) => {
    const mesh = o as THREE.SkinnedMesh;
    if (!mesh.isSkinnedMesh || !mesh.visible) return;
    const place = inside.clone().multiply(mesh.matrixWorld);
    for (let i = 0; i < mesh.geometry.attributes.position.count; i++) {
      mesh.getVertexPosition(i, at).applyMatrix4(place);
      if (Math.abs(at.y - high) < near && Math.hypot(at.x, at.z) < far) points.push([at.x, at.z]);
    }
  });
  return hull(points);
}

/** The smallest polygon round all points, against the clock; its corners are not nearer than 2 cm. */
function hull(points: Flat[]): Flat[] {
  const sorted = points.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const side = (all: Flat[]) => {
    const line: Flat[] = [];
    for (const p of all) {
      while (line.length > 1 && cross(line[line.length - 2], line[line.length - 1], p) <= 0) line.pop();
      line.push(p);
    }
    return line.slice(0, -1);
  };
  const all = [...side(sorted), ...side([...sorted].reverse())];
  return all.filter((p, i) => {
    const next = all[(i + 1) % all.length];
    return Math.hypot(p[0] - next[0], p[1] - next[1]) > 0.02;
  });
}

const cross = (o: Flat, a: Flat, b: Flat) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
