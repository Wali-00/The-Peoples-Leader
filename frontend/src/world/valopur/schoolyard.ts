import * as THREE from "three";
import type { CollisionWorld } from "../../engine/Collision";
import { Kit, type Look } from "../bazaar/Kit";
import type { Point } from "./plan";

/** Where the children play football: middle, half length along z, half width. */
export const PITCH = { x: -4.5, z: -56, long: 14.5, wide: 9.5 };
/** Half the width of a goal, and its height. */
export const GOAL = { half: 1.7, high: 2 };

/** The wall of the school: from, to. The gate is open between two of them. */
const WALLS: [Point, Point][] = [
  [[16.6, -83], [16.6, -54.6]],
  [[16.6, -49.4], [16.6, -30]],
  [[16.6, -30], [1.6, -30]],
  [[-1.6, -30], [-21, -30]],
];
const HIGH = 1.45;
const GATE = { x: 16.6, z: -52, half: 2.6 };

/** Pictures on the sheet "valopur/art": x, y, width and height in pixels. */
const SHEET = 2048;
const SIGNS = {
  school: [0, 0, 1400, 200],
  tea: [0, 960, 1000, 170],
  rahim: [1630, 1970, 204, 76],
} as const;

/** A board with one of the painted signs. */
export function signBoard(
  art: THREE.Material,
  name: keyof typeof SIGNS,
  width: number,
): THREE.Mesh {
  const [x, y, w, h] = SIGNS[name];
  const g = new THREE.PlaneGeometry(width, (width * h) / w);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++)
    uv.setXY(
      i,
      (x + uv.getX(i) * w) / SHEET,
      (y + (1 - uv.getY(i)) * h) / SHEET,
    );
  const white = new Float32Array(uv.count * 3).fill(1);
  g.setAttribute("color", new THREE.BufferAttribute(white, 3));
  return new THREE.Mesh(g, art);
}

/** A board with a name on two bamboo posts, beside the way to a house. */
export function createNamePost(
  surfaces: Record<Look, THREE.Material>,
  art: THREE.Material,
  name: keyof typeof SIGNS,
): THREE.Group {
  const kit = new Kit();
  for (const x of [-0.4, 0.4])
    kit.bar("shiny", [x, -0.2, 0], [x, 1.55, 0], 0.028, "#b99a55");
  kit.box("wood", [0.94, 0.4, 0.03], [0, 1.3, 0.03], "#6a4a2c");
  const post = kit.build(surfaces);
  const board = signBoard(art, name, 0.86);
  board.position.set(0, 1.3, 0.05);
  post.add(board);
  return post;
}

/** The wall round the school field with its gate, and the goals of the children. */
export function createSchoolyard(
  surfaces: Record<Look, THREE.Material>,
  art: THREE.Material,
  walls: ((w: CollisionWorld) => void)[],
): THREE.Group {
  const kit = new Kit();
  for (const [[ax, az], [bx, bz]] of WALLS) wall(kit, ax, az, bx, bz);
  gate(kit);
  for (const s of [-1, 1]) goal(kit, PITCH.z + s * PITCH.long);
  const yard = kit.build(surfaces);
  for (const side of [1, -1]) {
    const board = signBoard(art, "school", GATE.half * 2 + 0.5);
    board.position.set(GATE.x + side * 0.13, 3.28, GATE.z);
    board.rotation.y = (side * Math.PI) / 2;
    yard.add(board);
  }
  for (const mesh of yard.children as THREE.Mesh[]) {
    mesh.castShadow = mesh.receiveShadow = true;
  }
  walls.push((w) => {
    for (const [[ax, az], [bx, bz]] of WALLS)
      w.addBox(
        new THREE.Box3(
          new THREE.Vector3(Math.min(ax, bx) - 0.12, 0, Math.min(az, bz) - 0.12),
          new THREE.Vector3(Math.max(ax, bx) + 0.12, HIGH, Math.max(az, bz) + 0.12),
        ),
      );
    for (const s of [-1, 1]) {
      w.addPost(GATE.x, GATE.z + s * (GATE.half + 0.05), 0.26, 3.6);
      for (const k of [-1, 1])
        w.addPost(PITCH.x + k * GOAL.half, PITCH.z + s * PITCH.long, 0.07, 2.2);
    }
  });
  return yard;
}

/** A plastered wall with posts and a red cap. */
function wall(kit: Kit, ax: number, az: number, bx: number, bz: number): void {
  const long = Math.hypot(bx - ax, bz - az);
  const alongX = Math.abs(bx - ax) > Math.abs(bz - az);
  const [mx, mz] = [(ax + bx) / 2, (az + bz) / 2];
  const size = (l: number, h: number, d: number): [number, number, number] =>
    alongX ? [l, h, d] : [d, h, l];
  kit.box("concrete", size(long, HIGH, 0.16), [mx, HIGH / 2, mz], "#efe3bf");
  kit.box("concrete", size(long, 0.34, 0.2), [mx, 0.17, mz], "#a9604a");
  kit.box("concrete", size(long, 0.08, 0.26), [mx, HIGH + 0.04, mz], "#a9604a");
  const n = Math.max(1, Math.round(long / 3.2));
  for (let i = 0; i <= n; i++) {
    const x = ax + ((bx - ax) * i) / n;
    const z = az + ((bz - az) * i) / n;
    kit.box("concrete", [0.3, HIGH + 0.2, 0.3], [x, HIGH / 2 + 0.1, z], "#e6d6a8");
    kit.box("concrete", [0.38, 0.07, 0.38], [x, HIGH + 0.23, z], "#a9604a");
  }
}

/** Two pillars with a beam for the sign; the iron wings stand open. */
function gate(kit: Kit): void {
  const { x, z, half } = GATE;
  for (const s of [-1, 1]) {
    const at = z + s * (half + 0.05);
    kit.box("concrete", [0.46, 3.7, 0.46], [x, 1.85, at], "#efe3bf");
    kit.box("concrete", [0.52, 0.5, 0.52], [x, 0.25, at], "#a9604a");
    kit.box("concrete", [0.62, 0.12, 0.62], [x, 3.76, at], "#a9604a");
    // the open wing, turned into the yard
    const long = half - 0.2;
    const from = x - 0.2;
    const edge = at - s * 0.2;
    for (const y of [0.15, 1.05, 1.95])
      kit.bar("metal", [from, y, edge], [from - long, y, edge], 0.024, "#2f6a52");
    for (let i = 0; i <= 14; i++) {
      const px = from - (i * long) / 14;
      kit.bar("metal", [px, 0.15, edge], [px, 2.05, edge], 0.012, "#2f6a52", 5);
    }
  }
  kit.box("concrete", [0.22, 0.9, half * 2 + 0.6], [x, 3.28, z], "#e6d6a8");
}

/** A goal of bamboo poles. */
function goal(kit: Kit, z: number): void {
  const { x } = PITCH;
  const { half, high } = GOAL;
  for (const s of [-1, 1])
    kit.bar("shiny", [x + s * half, -0.2, z], [x + s * half, high + 0.12, z], 0.045, "#c8b070");
  kit.bar("shiny", [x - half - 0.15, high, z], [x + half + 0.15, high + 0.03, z], 0.038, "#bfa562");
}
