import * as THREE from "three";
import { seededRandom } from "../layout";
import { type Point, smoothLine } from "./plan";

/** Metres from its middle to its edge. */
const HALF = 1.9;
/** One repeat of the picture is as long as the road is wide. */
const TILE = HALF * 2;
/** So high it lies over the ground. */
const HIGH = 0.016;
const [LONG, SHORT] = [0.24, 0.12];

/** From the way to the river up to the fields in the north, along the lane of earth. */
export const BRICK_WAY: Point[] = smoothLine([[20.6, -46], [21.4, -80], [24, -112], [27, -141]], 1.5).filter(
  ([, z]) => z < -78.5 && z > -139,
);

/** The new road of bricks to the northern hamlet, over the lane that was mud after every rain. */
export class BrickRoad {
  readonly root = new THREE.Group();

  constructor(ground: (x: number, z: number) => number) {
    const [map, bumpMap] = bricks();
    const material = new THREE.MeshStandardMaterial({
      map,
      bumpMap,
      bumpScale: 2.2,
      roughness: 0.92,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    });
    const road = new THREE.Mesh(ribbon(ground), material);
    road.receiveShadow = true;
    this.root.add(road);
    this.root.userData.moves = true;
    this.root.visible = false;
  }
}

/** A band along the way that follows the ground; it is a little higher in its middle. */
function ribbon(ground: (x: number, z: number) => number): THREE.BufferGeometry {
  const at: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  const across = [-1, -0.5, 0, 0.5, 1];
  let far = 0;
  BRICK_WAY.forEach(([x, z], i) => {
    const [ax, az] = BRICK_WAY[Math.max(0, i - 1)];
    const [bx, bz] = BRICK_WAY[Math.min(BRICK_WAY.length - 1, i + 1)];
    if (i > 0) far += Math.hypot(x - ax, z - az);
    const length = Math.hypot(bx - ax, bz - az);
    const [ox, oz] = [-(bz - az) / length, (bx - ax) / length];
    for (const s of across) {
      const [px, pz] = [x + ox * s * HALF, z + oz * s * HALF];
      at.push(px, ground(px, pz) + HIGH + 0.008 * (1 - s * s), pz);
      uv.push((s + 1) / 2, far / TILE);
    }
    if (i === 0) return;
    const n = across.length;
    for (let k = 0; k < n - 1; k++) {
      const [a, b] = [(i - 1) * n + k, i * n + k];
      index.push(a, a + 1, b, b, a + 1, b + 1);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** Bricks in a zigzag between two rows of whole ones: how they look, and how high they are. */
function bricks(): [THREE.CanvasTexture, THREE.CanvasTexture] {
  const size = 1024;
  const r = seededRandom(31);
  const canvases = ["#8a7a62", "#404040"].map((color) => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const c = canvas.getContext("2d")!;
    c.fillStyle = color;
    c.fillRect(0, 0, size, size);
    return c;
  });
  const [look, high] = canvases;
  const scale = size / TILE;
  const brick = (x: number, y: number, wide: number, long: number) => {
    const tone = 0.78 + r() * 0.4;
    const pale = r() < 0.12 ? 1.18 : 1;
    const [red, green, blue] = [148 * tone * pale, 84 * tone * pale, 62 * tone * pale].map((v) => Math.min(255, Math.round(v)));
    const gap = 0.007;
    const box = [(x + gap) * scale, (y + gap) * scale, (wide - gap * 2) * scale, (long - gap * 2) * scale] as const;
    look.fillStyle = `rgb(${red},${green},${blue})`;
    look.beginPath();
    look.roundRect(...box, 3);
    look.fill();
    const g = Math.round(175 + r() * 60);
    high.fillStyle = `rgb(${g},${g},${g})`;
    high.beginPath();
    high.roundRect(...box, 5);
    high.fill();
    // grains and small holes
    for (let i = 0; i < 9; i++) {
      look.fillStyle = r() < 0.5 ? "rgba(40,20,12,0.22)" : "rgba(235,205,170,0.2)";
      look.fillRect(box[0] + r() * box[2], box[1] + r() * box[3], 1 + r() * 4, 1 + r() * 3);
    }
  };
  // the picture repeats along the road: 32 short sides fit into it nearly, so they are stretched a little
  const rows = Math.round(TILE / SHORT / 4) * 4;
  const unit = TILE / rows;
  for (const c of canvases) {
    c.save();
    c.beginPath();
    c.rect(LONG * scale, 0, size - LONG * 2 * scale, size);
    c.clip();
  }
  for (let row = -4; row < rows + 4; row++)
    for (let k = -rows / 4 - 2; k < rows / 4 + 2; k++) {
      const x = (row + k * 4) * unit;
      brick(x, row * unit, unit * 2, unit);
      brick(x + unit * 2, (row - 1) * unit, unit, unit * 2);
    }
  for (const c of canvases) c.restore();
  // whole bricks across both edges
  for (let row = 0; row < rows; row++) for (const x of [0, TILE - LONG]) brick(x, row * unit, LONG, unit);
  return canvases.map((c, i) => {
    const map = new THREE.CanvasTexture(c.canvas);
    if (i === 0) map.colorSpace = THREE.SRGBColorSpace;
    map.wrapT = THREE.RepeatWrapping;
    map.anisotropy = 8;
    return map;
  }) as [THREE.CanvasTexture, THREE.CanvasTexture];
}
