import * as THREE from "three";
import { freeMemory } from "../../engine/freeMemory";
import { seededRandom } from "../layout";
import { HAND } from "../props/paper";
import { Kit, type Look } from "./Kit";
import { PrintingPress } from "./PrintingPress";
import type { Shop } from "./shops";

const WOOD = "#7d6242";
const PAPERS = ["#efe9da", "#e6dcc0", "#d9e2ea", "#ecd4d0", "#dce6cf", "#efdf9f"];
const INKS = ["#8e1c14", "#1a1a1c", "#1e3f7c", "#24603a", "#b9771b"];

/** Where the machine stands, as in shops.ts: X away from the road, Z along it. */
const MACHINE = { x: 10.55, z: 1.45 };

/** ভালোপুর ছাপাখানা: what stands and hangs in the printing house of the bazaar. */
export class PrintShop {
  readonly root = new THREE.Group();
  /** Everything but the sign: nobody sees it from far away. */
  readonly inside = new THREE.Group();
  readonly press: PrintingPress;
  /** Half of its length along the road. */
  private readonly half: number;

  /** The letters of the sign, before it is painted. */
  static readonly letters = () => document.fonts.load(`700 40px ${HAND}`, "ছাপাখানা");

  /** road = the middle of the road, which here runs along X. */
  constructor(surfaces: Record<Look, THREE.Material>, { z, width, lift }: Shop, road: number) {
    this.root.rotation.y = Math.PI / 2;
    this.root.position.set(z, 0, road);
    const kit = new Kit();
    const half = width / 2;
    this.half = half;
    boards(kit, half);
    counter(kit);
    typeCase(kit);
    shelves(kit, half);
    lines(kit, half);
    smallThings(kit);
    const things = kit.build(surfaces);
    this.press = new PrintingPress(surfaces);
    // the printer stands beside the counter; from the road one sees the machine from its side
    this.press.root.position.set(MACHINE.x, 0.06, MACHINE.z);
    this.press.root.rotation.y = -Math.PI / 2;
    this.press.root.userData.moves = true;
    this.inside.add(things, this.press.root, ...sheets(half));
    this.root.add(this.inside, sign(2.36 + lift * 0.5));
    this.root.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) o.castShadow = o.receiveShadow = true;
    });
  }

  update(dt: number): void {
    this.press.update(dt);
  }

  /** How much brighter the picture has to be for an eye in this room; 1 = outside. */
  exposure(eye: THREE.Vector3): number {
    const { x, z } = this.root.position;
    const deep = z - eye.z; // from the middle of the road
    const aside = Math.abs(eye.x - x);
    if (eye.y > 3.2 || deep > 12.3 || aside > this.half) return 1;
    return 1 + 0.75 * THREE.MathUtils.smoothstep(deep, 7.4, 9);
  }

  dispose(): void {
    freeMemory(this.root);
  }
}

/** Lime-washed boards on the tin, so the room is not so dark. */
function boards(kit: Kit, half: number): void {
  const r = seededRandom(31);
  const pale = () => `#${new THREE.Color("#cfc5ab").multiplyScalar(0.76 + r() * 0.2).getHexString()}`;
  const high = 0.215;
  for (let i = 0; i < 11; i++) {
    const y = 0.17 + i * (high + 0.004);
    kit.box("paint", [0.018, high, half * 2 - 0.1], [12.06, y, 0], pale());
    for (const s of [-1, 1]) kit.box("paint", [3.5, high, 0.018], [10.3, y, s * (half - 0.065)], pale());
  }
}

/** The table at the front for those who come with an order: paper, samples and a book. */
function counter(kit: Kit): void {
  const [x, z] = [8.98, -1.5];
  kit.box("wood", [0.62, 0.04, 1.7], [x, 0.88, z], "#8a6c48");
  kit.box("wood", [0.03, 0.78, 1.6], [x - 0.24, 0.47, z], WOOD);
  for (const s of [-1, 1]) kit.box("wood", [0.5, 0.82, 0.04], [x, 0.47, z + s * 0.78], WOOD);
  kit.box("wood", [0.46, 0.025, 1.54], [x + 0.02, 0.44, z], WOOD);
  ream(kit, x + 0.05, 0.9, z - 0.52, 0.16, PAPERS[1]);
  ream(kit, x + 0.02, 0.9, z - 0.12, 0.07, PAPERS[3]);
  kit.box("shiny", [0.24, 0.03, 0.33], [x - 0.02, 0.915, z + 0.45], "#3a4d72");
  kit.box("paint", [0.23, 0.012, 0.32], [x - 0.02, 0.935, z + 0.45], PAPERS[0]);
  for (const [i, y] of [0.47, 0.6].entries()) ream(kit, x + 0.04, y - 0.015, z - 0.45 + i * 0.5, 0.12, PAPERS[2 + i]);
}

/** A stack of paper, not quite straight. */
function ream(kit: Kit, x: number, y: number, z: number, high: number, color: string): void {
  const parts = Math.max(1, Math.round(high / 0.05));
  for (let i = 0; i < parts; i++)
    kit.box("paint", [0.3, high / parts - 0.002, 0.42], [x + Math.sin(i * 5 + z) * 0.008, y + (high * (i + 0.5)) / parts, z], color, [0, Math.sin(i * 7 + z) * 0.05, 0]);
}

/** The slanting desk with many little boxes: every letter has its own. */
function typeCase(kit: Kit): void {
  const [x, z, long, deep] = [11.62, -1.15, 1.7, 0.62];
  const tilt = 0.42;
  for (const s of [-1, 1]) {
    kit.box("wood", [0.05, 0.95, 0.05], [x - 0.24, 0.53, z + s * (long / 2 - 0.05)], WOOD);
    kit.box("wood", [0.05, 1.15, 0.05], [x + 0.24, 0.63, z + s * (long / 2 - 0.05)], WOOD);
  }
  for (let i = 0; i < 4; i++) {
    kit.box("wood", [0.5, 0.09, long - 0.12], [x, 0.36 + i * 0.13, z], "#6f5436");
    for (const s of [-1, 1]) kit.box("metal", [0.012, 0.018, 0.09], [x - 0.258, 0.36 + i * 0.13, z + s * 0.4], "#8a8e90");
  }
  const on = (u: number, up: number): [number, number] => [x + u * Math.cos(tilt) - up * Math.sin(tilt), 1.1 + u * Math.sin(tilt) + up * Math.cos(tilt)];
  const flat = (u: number, up: number, size: [number, number, number], at: number, color: string, look: Look = "wood") => {
    const [px, py] = on(u, up);
    kit.box(look, size, [px, py, at], color, [0, 0, tilt]);
  };
  flat(0, 0, [deep, 0.02, long], z, "#6f5436");
  const [rows, columns] = [6, 15];
  for (let i = 0; i <= rows; i++) flat(-deep / 2 + (i * deep) / rows, 0.026, [0.009, 0.036, long], z, "#8f7048");
  for (let i = 0; i <= columns; i++) flat(0, 0.024, [deep, 0.032, 0.009], z - long / 2 + (i * long) / columns, "#8f7048");
  // the letters of lead in their boxes, some full, some nearly empty
  const r = seededRandom(23);
  for (let i = 0; i < rows; i++)
    for (let k = 0; k < columns; k++) {
      const high = 0.006 + r() * 0.017;
      const grey = new THREE.Color("#6e7274").multiplyScalar(0.6 + r() * 0.6);
      flat(-deep / 2 + ((i + 0.5) * deep) / rows, 0.01 + high / 2, [deep / rows - 0.02, high, long / columns - 0.02], z - long / 2 + ((k + 0.5) * long) / columns, `#${grey.getHexString()}`, "metal");
    }
}

/** Paper and tins of ink on boards along the side wall. */
function shelves(kit: Kit, half: number): void {
  const z = -half + 0.24;
  for (const x of [9.65, 11.15]) for (const s of [-1, 1]) kit.box("wood", [0.045, 2, 0.045], [x, 1.05, z + s * 0.17], WOOD);
  const r = seededRandom(61);
  for (const [i, y] of [0.35, 0.85, 1.35, 1.85].entries()) {
    kit.box("wood", [1.6, 0.025, 0.4], [10.4, y, z], "#8a6c48");
    if (i === 2) {
      for (let k = 0; k < 8; k++) {
        const color = INKS[k % INKS.length];
        const at: [number, number, number] = [9.8 + k * 0.17, y + 0.075, z + (k % 2) * 0.05];
        kit.add("metal", new THREE.CylinderGeometry(0.062, 0.062, 0.12, 14), { at, color: "#9a9d9c" });
        kit.add("shiny", new THREE.CylinderGeometry(0.064, 0.064, 0.05, 14), { at: [at[0], at[1] + 0.01, at[2]], color });
      }
      continue;
    }
    for (let k = 0; k < 4; k++) {
      const high = 0.1 + r() * 0.2;
      kit.box("paint", [0.32, high, 0.3], [9.84 + k * 0.38, y + 0.0125 + high / 2, z], PAPERS[Math.floor(r() * PAPERS.length)], [0, (r() - 0.5) * 0.08, 0]);
    }
  }
}

/** Two strings across the room, on which the wet sheets dry. */
const STRINGS = [
  { x: 11.8, y: 2.32, sheets: 9, high: 0.46 },
  { x: 9.75, y: 2.62, sheets: 6, high: 0.36 },
];

function lines(kit: Kit, half: number): void {
  for (const { x, y } of STRINGS)
    kit.tube("paint", [[x, y + 0.05, -half + 0.03], [x, y, 0], [x, y + 0.05, half - 0.03]], 0.004, "#cfc6b0", 4, 12);
}

/** A stool, a tin of rags, scraps of paper on the floor. */
function smallThings(kit: Kit): void {
  kit.add("wood", new THREE.CylinderGeometry(0.16, 0.16, 0.035, 18), { at: [10.4, 0.5, -0.35], color: "#8a6c48" });
  for (const [a, b] of [[-1, -1], [-1, 1], [1, -1], [1, 1]])
    kit.bar("wood", [10.4 + a * 0.09, 0.49, -0.35 + b * 0.09], [10.4 + a * 0.14, 0.06, -0.35 + b * 0.14], 0.016, WOOD, 6);
  kit.add("metal", new THREE.CylinderGeometry(0.15, 0.12, 0.3, 18, 1, true), { at: [11.7, 0.21, 0.25], color: "#7c8486" });
  const r = seededRandom(7);
  for (let i = 0; i < 16; i++)
    kit.box("paint", [0.05 + r() * 0.13, 0.003, 0.04 + r() * 0.09], [8.7 + r() * 3.1, 0.066 + i * 0.0002, -0.5 + r() * 3], PAPERS[i % PAPERS.length], [0, r() * 6, 0]);
  for (let i = 0; i < 3; i++) ream(kit, 11.55, 0.062 + i * 0.13, 2.35, 0.12, PAPERS[i + 1]);
}

/** Everything he prints, side by side in one picture. */
const DESIGNS: [title: string, below: string, paper: string, ink: string][] = [
  ["শুভ বিবাহ", "সবান্ধব নিমন্ত্রণ", "#f3dcc8", "#a5160f"],
  ["ভর্তি চলছে", "ভালোপুর উচ্চ বিদ্যালয়", "#efe9d6", "#1e3f7c"],
  ["হালখাতা", "সবার দাওয়াত", "#f2e3a8", "#8e1c14"],
  ["যাত্রাপালা", "শীতের রাতে, স্কুল মাঠে", "#e3ead9", "#24603a"],
];

function designs(): THREE.Texture {
  const [w, h] = [256, 384];
  const canvas = document.createElement("canvas");
  canvas.width = w * DESIGNS.length;
  canvas.height = h;
  const c = canvas.getContext("2d")!;
  c.textAlign = "center";
  DESIGNS.forEach(([title, below, paper, ink], i) => {
    const x = i * w;
    c.fillStyle = paper;
    c.fillRect(x, 0, w, h);
    c.strokeStyle = c.fillStyle = ink;
    c.lineWidth = 5;
    c.strokeRect(x + 14, 14, w - 28, h - 28);
    c.lineWidth = 2;
    c.strokeRect(x + 22, 22, w - 44, h - 44);
    c.font = `700 50px ${HAND}`;
    c.fillText(title, x + w / 2, 118, w - 60);
    c.font = `600 22px ${HAND}`;
    c.fillText(below, x + w / 2, 166, w - 60);
    for (let k = 0; k < 6; k++) c.fillRect(x + 52 + (k % 2) * 12, 206 + k * 24, w - 104 - (k % 2) * 24, 4);
  });
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

/** The printed sheets on the strings, and samples on the back wall. */
function sheets(half: number): THREE.Mesh[] {
  const material = new THREE.MeshStandardMaterial({ map: designs(), roughness: 0.92, side: THREE.DoubleSide });
  const r = seededRandom(17);
  const sheet = (design: number, high: number) => {
    const g = new THREE.PlaneGeometry((high * 2) / 3, high, 4, 4);
    const { position, uv } = g.attributes;
    const bend = 0.01 + r() * 0.02;
    for (let i = 0; i < uv.count; i++) {
      position.setZ(i, Math.sin(uv.getX(i) * 3 + r() * 0.2) * bend * (1 - uv.getY(i)));
      uv.setX(i, (uv.getX(i) + design) / DESIGNS.length);
    }
    g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, material);
    mesh.rotation.y = -Math.PI / 2;
    return mesh;
  };
  const all: THREE.Mesh[] = [];
  for (const [n, { x, y, sheets: count, high }] of STRINGS.entries())
    for (let i = 0; i < count; i++) {
      const mesh = sheet(n ? 0 : (i * 3 + 1) % DESIGNS.length, high);
      const z = -half + 0.35 + ((half * 2 - 0.7) * (i + 0.5)) / count;
      mesh.position.set(x, y - high / 2 + 0.006, z);
      mesh.rotation.y += (r() - 0.5) * 0.16;
      all.push(mesh);
    }
  return all;
}

/** The painted board over the way in. */
function sign(front: number): THREE.Mesh {
  const [wide, high] = [3.6, 0.78];
  const canvas = document.createElement("canvas");
  canvas.width = 1110;
  canvas.height = 240;
  const c = canvas.getContext("2d")!;
  c.fillStyle = "#1c4a72";
  c.fillRect(0, 0, 1110, 240);
  c.strokeStyle = "#f3d489";
  c.lineWidth = 8;
  c.strokeRect(12, 12, 1086, 216);
  c.textAlign = "center";
  c.fillStyle = "#fff6df";
  c.font = `700 108px ${HAND}`;
  c.fillText("ভালোপুর ছাপাখানা", 555, 132);
  c.fillStyle = "#f6cf5e";
  c.font = `600 46px ${HAND}`;
  c.fillText("পোস্টার · লিফলেট · বিয়ের কার্ড", 555, 200);
  // rain and dust of some years
  const r = seededRandom(3);
  for (let i = 0; i < 46; i++) {
    c.fillStyle = `rgba(74, 58, 40, ${0.04 + r() * 0.1})`;
    c.fillRect(r() * 1110, r() * 60, 3 + r() * 9, 60 + r() * 150);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const face = new THREE.MeshStandardMaterial({ map, roughness: 0.6 });
  const edge = new THREE.MeshStandardMaterial({ color: "#5d4630", roughness: 0.85 });
  const board = new THREE.Mesh(new THREE.BoxGeometry(wide, high, 0.035), [edge, edge, edge, edge, face, edge]);
  board.position.set(5.6, front + 0.12 + high / 2, 0);
  board.rotation.set(0, -Math.PI / 2, 0);
  return board;
}
