import * as THREE from "three";
import { type Obstacle, away } from "../../engine/Collision";
import { freeMemory } from "../../engine/freeMemory";
import { bangla } from "../../game/styles";
import { Kit, type Look } from "../bazaar/Kit";
import { picture } from "./HeldSheet";
import { POSTER_SIZE } from "./FalsePoster";
import { HAND, INK } from "./paper";

/** One line of the book: what was bought, and for how much. */
export interface Expense {
  what: string;
  kind: string;
  price: number;
}

/** A receipt on the table. line = the line of the book it belongs to; null = it is false. */
export interface Receipt extends Expense {
  line: number | null;
  shop: string;
}

/** What the player finds on the poster. */
export type Clue = "letter" | "name" | "corner";

/** Metres. The book lies on the left, the receipts on the right; its lower edge is towards +Z. */
const TABLE = { wide: 1.46, deep: 0.78, high: 0.74 };
const PAGE = { wide: 0.32, high: 0.46 };
const BOOK = { x: -0.3, z: 0.01 };
const DOTS = 3000;
/** The lines begin so far below the upper edge, and each is so high. */
const TOP = 0.092;
const LINE = 0.075;
const CARD = { wide: 0.252, high: 0.17 };
/** Where the receipts lie at first: x, z and a little turn. */
const LIES: [number, number, number][] = [
  [0.2, -0.24, 0.05],
  [0.5, -0.21, -0.06],
  [0.19, -0.03, -0.07],
  [0.49, 0.01, 0.05],
  [0.27, 0.2, 0.08],
];
/** In the book a receipt is so much smaller. */
const STUCK = 0.41;
/** Seconds on its way into the book. */
const FLIES = 0.5;

/** The clues on the poster: middle and half size in parts of the sheet, from its upper left corner. */
const CLUES: Record<Clue, { x: number; y: number; wide: number; high: number }> = {
  letter: { x: 0.667, y: 0.226, wide: 0.07, high: 0.043 },
  name: { x: 0.5, y: 0.976, wide: 0.29, high: 0.024 },
  corner: { x: 0.875, y: 0.905, wide: 0.115, high: 0.075 },
};
/** The lower right corner of the poster is folded over by so much, in metres. */
const FOLD = 0.12;
/** Around a clue the click counts a little further out. */
const KIND = 1.25;

/** One receipt as a thing. */
interface Card {
  receipt: Receipt;
  mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>;
  /** Seconds since it left its place; null = it lies there. */
  gone: number | null;
}

/**
 * Mitu's table with the account book of the roof, the receipts, and the poster she has kept.
 * The player matches them, and afterwards looks for clues on the poster.
 */
export class AccountBook implements Obstacle {
  readonly root = new THREE.Group();
  readonly place = this.root;
  readonly boxes: THREE.Box3[] = [];
  /** Height of the table. */
  static readonly HIGH = TABLE.high;
  private readonly book = new THREE.Group();
  private readonly poster = new THREE.Group();
  private readonly front: THREE.Mesh;
  private readonly rings: THREE.CanvasTexture;
  private readonly canvas: HTMLCanvasElement[];
  private readonly maps: THREE.CanvasTexture[];
  private expenses: Expense[] = [];
  private cards: Card[] = [];
  /** 0 = the printed side is up, 1 = its back. */
  private turned = 0;

  /** poster = the printed side of the false poster. */
  static async write(surfaces: Record<Look, THREE.Material>, poster: THREE.Texture): Promise<AccountBook> {
    await document.fonts.load(`700 40px ${HAND}`, "ক১");
    return new AccountBook(surfaces, poster);
  }

  private constructor(surfaces: Record<Look, THREE.Material>, print: THREE.Texture) {
    this.canvas = [0, 1].map(() => {
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(PAGE.wide * DOTS);
      canvas.height = Math.round(PAGE.high * DOTS);
      return canvas;
    });
    this.maps = this.canvas.map((canvas) => {
      const map = new THREE.CanvasTexture(canvas);
      map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = 8;
      return map;
    });
    this.root.add(table(surfaces), this.book, this.poster);
    this.book.position.set(BOOK.x, TABLE.high, BOOK.z);
    const cover = new THREE.Mesh(
      new THREE.BoxGeometry(PAGE.wide * 2 + 0.024, 0.008, PAGE.high + 0.024),
      new THREE.MeshStandardMaterial({ color: "#1f4a3a", roughness: 0.7 }),
    );
    cover.position.y = 0.004;
    this.book.add(cover, page(this.maps[0], -1), page(this.maps[1], 1));

    const flat = new THREE.PlaneGeometry(POSTER_SIZE.wide, POSTER_SIZE.high, 40, 56).rotateX(-Math.PI / 2);
    const under = folded(flat.clone().rotateZ(Math.PI));
    folded(flat);
    this.front = new THREE.Mesh(flat, new THREE.MeshStandardMaterial({ map: print, roughness: 0.95 }));
    const back = new THREE.Mesh(under, new THREE.MeshStandardMaterial({ map: cardsBehind(), roughness: 0.95 }));
    back.position.y = -0.001;
    this.rings = picture(372, 528, "#000", () => {});
    const ring = new THREE.Mesh(flat, new THREE.MeshBasicMaterial({ map: this.rings, transparent: true, depthWrite: false }));
    ring.position.y = 0.002;
    this.poster.add(this.front, back, ring);
    this.poster.position.y = TABLE.high + 0.006;
    this.root.traverse((o) => (o.castShadow = o.receiveShadow = true));
    ring.castShadow = false;
    this.root.userData.moves = true;
    this.root.visible = false;
    this.lay([], []);
  }

  /** The book with its lines, and the receipts beside it. order = which receipt lies where. */
  lay(expenses: Expense[], receipts: Receipt[]): void {
    this.expenses = expenses;
    for (const { mesh } of this.cards) {
      mesh.removeFromParent();
      freeMemory(mesh);
    }
    this.cards = receipts.map((receipt, i) => {
      const material = new THREE.MeshStandardMaterial({ map: receiptPicture(receipt, i), roughness: 0.9 });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(CARD.wide, CARD.high).rotateX(-Math.PI / 2), material);
      const [x, z, turn] = LIES[i];
      mesh.position.set(x, TABLE.high + 0.003 + i * 0.0008, z);
      mesh.rotation.y = turn;
      mesh.castShadow = mesh.receiveShadow = true;
      this.root.add(mesh);
      return { receipt, mesh, gone: null };
    });
    this.poster.visible = false;
    this.book.visible = true;
    this.show(null, null);
  }

  /** Now the poster lies there instead of the book. */
  layPoster(): void {
    this.book.visible = false;
    for (const { mesh } of this.cards) mesh.visible = false;
    this.poster.visible = true;
    this.flip(0);
    this.ring([]);
  }

  /** 0 = the printed side, 1 = the back; between them it turns in the air. */
  flip(far: number): void {
    this.turned = far;
    this.poster.rotation.z = far * Math.PI;
    this.poster.position.y = TABLE.high + 0.006 + Math.sin(far * Math.PI) * 0.3;
  }

  /** The receipt under a ray that still lies on the table; null = none. */
  receiptUnder(ray: THREE.Raycaster): number | null {
    const free = this.cards.filter(({ gone, mesh }) => gone === null && mesh.visible).map(({ mesh }) => mesh);
    const hit = ray.intersectObjects(free, false)[0]?.object;
    const i = this.cards.findIndex(({ mesh }) => mesh === hit);
    return i < 0 ? null : i;
  }

  /** The clue under a ray; undefined = beside the poster, null = a place without one. */
  clueUnder(ray: THREE.Raycaster): Clue | null | undefined {
    if (this.turned > 0) return undefined;
    const uv = ray.intersectObject(this.front, false)[0]?.uv;
    if (!uv) return undefined;
    const found = (Object.keys(CLUES) as Clue[]).find((id) => {
      const { x, y, wide, high } = CLUES[id];
      return Math.hypot((uv.x - x) / (wide * KIND), (1 - uv.y - y) / (high * KIND)) < 1;
    });
    return found ?? null;
  }

  /** Draws the book: the line he works on is yellow, and the receipt under the mouse is lighter. */
  show(line: number | null, over: number | null): void {
    const [left, right] = this.canvas.map((canvas) => canvas.getContext("2d")!);
    for (const c of [left, right]) {
      c.fillStyle = "#f4ecd6";
      c.fillRect(0, 0, c.canvas.width, c.canvas.height);
    }
    title(left, "স্কুলের ছাদের খরচ");
    title(right, "রসিদ");
    this.expenses.forEach((expense, i) => this.row(left, right, expense, i, i === line));
    const all = this.expenses.reduce((sum, { price }) => sum + price, 0);
    write(left, `মোট ${bangla(all)} টাকা`, 0.022, TOP + this.expenses.length * LINE + 0.034, 0.024, "#6b2320");
    for (const map of this.maps) map.needsUpdate = true;
    this.cards.forEach(({ mesh, gone }, i) => mesh.material.emissive.set(i === over && gone === null ? "#3a2c08" : "#000000"));
  }

  private row(left: Pen, right: Pen, { what, kind, price }: Expense, i: number, now: boolean): void {
    const y = TOP + i * LINE;
    if (now)
      for (const c of [left, right]) {
        c.fillStyle = "rgba(255,200,60,0.42)";
        c.fillRect(0.012 * DOTS, y * DOTS, (PAGE.wide - 0.024) * DOTS, LINE * DOTS);
      }
    for (const c of [left, right]) {
      c.strokeStyle = "rgba(90,70,110,0.55)";
      c.lineWidth = 3;
      c.strokeRect(0.012 * DOTS, y * DOTS, (PAGE.wide - 0.024) * DOTS, LINE * DOTS);
    }
    write(left, `${bangla(i + 1)}. ${what}`, 0.022, y + 0.031, 0.025, INK);
    write(left, kind, 0.036, y + 0.06, 0.019, "#4a4334");
    left.textAlign = "right";
    write(left, `${bangla(price)} ৳`, PAGE.wide - 0.022, y + 0.05, 0.027, INK);
    left.textAlign = "left";
    right.textAlign = "center";
    write(right, "রসিদ এখানে", PAGE.wide / 2, y + 0.05, 0.018, "rgba(90,80,60,0.45)");
    right.textAlign = "left";
  }

  /** This receipt goes into the book, beside its line. */
  stick(i: number): void {
    this.cards[i].gone = 0;
  }

  /** A red ring round every clue he has found. */
  ring(found: Clue[]): void {
    const canvas = this.rings.image as HTMLCanvasElement;
    const c = canvas.getContext("2d")!;
    c.clearRect(0, 0, canvas.width, canvas.height);
    c.strokeStyle = "#1546d8";
    c.lineWidth = 5;
    for (const id of found) {
      const { x, y, wide, high } = CLUES[id];
      c.beginPath();
      c.ellipse(x * canvas.width, Math.min(y, 0.965) * canvas.height, wide * canvas.width, high * canvas.height, -0.03, 0, 7);
      c.stroke();
    }
    this.rings.needsUpdate = true;
  }

  /** Every frame: receipts fly into the book. */
  update(dt: number): void {
    for (const [i, card] of this.cards.entries()) {
      if (card.gone === null || card.gone >= FLIES) continue;
      card.gone = Math.min(FLIES, card.gone + dt);
      const k = THREE.MathUtils.smootherstep(card.gone / FLIES, 0, 1);
      const [x, z, turn] = LIES[i];
      const line = card.receipt.line ?? 0;
      const to = [BOOK.x + PAGE.wide / 2, BOOK.z - PAGE.high / 2 + TOP + (line + 0.5) * LINE];
      const { lerp } = THREE.MathUtils;
      card.mesh.position.set(lerp(x, to[0], k), TABLE.high + 0.022 + Math.sin(k * Math.PI) * 0.09, lerp(z, to[1], k));
      card.mesh.rotation.y = lerp(turn, 0.02, k);
      card.mesh.scale.setScalar(lerp(1, STUCK, k));
    }
  }

  pushOut(position: THREE.Vector3, radius: number): void {
    if (!this.root.visible) return;
    const { x, z } = this.root.position;
    const c = Math.cos(this.root.rotation.y);
    const s = Math.sin(this.root.rotation.y);
    const [dx, dz] = [position.x - x, position.z - z];
    const [u, v] = [dx * c - dz * s, dx * s + dz * c];
    const nu = THREE.MathUtils.clamp(u, -TABLE.wide / 2, TABLE.wide / 2);
    const nv = THREE.MathUtils.clamp(v, -TABLE.deep / 2, TABLE.deep / 2);
    away(position, x + nu * c + nv * s, z - nu * s + nv * c, radius);
  }

  dispose(): void {
    freeMemory(this.root);
  }
}

type Pen = CanvasRenderingContext2D;

/** Folds the lower right corner of a sheet over, so that one sees that its back is printed as well. */
function folded(sheet: THREE.BufferGeometry): THREE.BufferGeometry {
  const at = sheet.attributes.position;
  const line = POSTER_SIZE.wide / 2 + POSTER_SIZE.high / 2 - FOLD;
  for (let i = 0; i < at.count; i++) {
    const over = at.getX(i) + at.getZ(i) - line;
    if (over <= 0) continue;
    at.setXYZ(i, at.getX(i) - over, 0.003 + over * 0.12, at.getZ(i) - over);
  }
  sheet.computeVertexNormals();
  return sheet;
}

/** Plain wood, four legs. */
function table(surfaces: Record<Look, THREE.Material>): THREE.Object3D {
  const kit = new Kit();
  const { wide, deep, high } = TABLE;
  kit.box("wood", [wide, 0.035, deep], [0, high - 0.0175, 0], "#8d6a42");
  for (const s of [-1, 1]) {
    kit.box("wood", [wide - 0.14, 0.08, 0.025], [0, high - 0.075, s * (deep / 2 - 0.06)], "#74532f");
    kit.box("wood", [0.025, 0.08, deep - 0.14], [s * (wide / 2 - 0.06), high - 0.075, 0], "#74532f");
    for (const t of [-1, 1]) kit.box("wood", [0.055, high - 0.03, 0.055], [s * (wide / 2 - 0.07), (high - 0.03) / 2, t * (deep / 2 - 0.07)], "#74532f");
  }
  return kit.build(surfaces);
}

/** Text in metres on a page. */
function write(c: Pen, text: string, x: number, y: number, size: number, color: string): void {
  c.fillStyle = color;
  c.font = `600 ${Math.round(size * DOTS)}px ${HAND}`;
  c.fillText(text, x * DOTS, y * DOTS, (PAGE.wide - 0.03) * DOTS);
}

function title(c: Pen, text: string): void {
  c.textAlign = "center";
  write(c, text, PAGE.wide / 2, 0.056, 0.032, "#6b2320");
  c.textAlign = "left";
}

/** A page that rises a little towards the middle of the book. */
function page(map: THREE.Texture, side: 1 | -1): THREE.Mesh {
  const shape = new THREE.PlaneGeometry(PAGE.wide, PAGE.high, 14, 1);
  const at = shape.attributes.position;
  for (let i = 0; i < at.count; i++) {
    const out = (at.getX(i) * side) / PAGE.wide + 0.5;
    at.setZ(i, 0.011 + 0.008 * Math.sin(Math.min(1, out * 2.2) * Math.PI) * (1 - out * 0.4));
  }
  shape.rotateX(-Math.PI / 2).translate((side * PAGE.wide) / 2, 0, 0);
  shape.computeVertexNormals();
  return new THREE.Mesh(shape, new THREE.MeshStandardMaterial({ map, roughness: 0.92 }));
}

const PAPERS = ["#fbf3dc", "#f3dfe0", "#e4eedd", "#e3e9f2", "#f6e8c4"];

/** A receipt of a small shop: a printed head, the rest written by hand. */
function receiptPicture({ shop, what, kind, price }: Receipt, i: number): THREE.CanvasTexture {
  const [wide, high] = [630, 426];
  return picture(wide, high, PAPERS[i % PAPERS.length], (c) => {
    c.strokeStyle = "rgba(60,50,90,0.6)";
    c.lineWidth = 4;
    c.strokeRect(14, 14, wide - 28, high - 28);
    c.textAlign = "center";
    c.fillStyle = "#8e1c14";
    c.font = `700 56px ${HAND}`;
    c.fillText(shop, wide / 2, 84, wide - 60);
    c.fillStyle = "#4a4334";
    c.font = `500 30px ${HAND}`;
    c.fillText("ক্যাশ মেমো", wide / 2, 126);
    c.beginPath();
    c.moveTo(30, 146);
    c.lineTo(wide - 30, 146);
    c.stroke();
    c.textAlign = "left";
    c.fillStyle = INK;
    c.font = `600 54px ${HAND}`;
    c.fillText(what, 40, 214, 360);
    c.font = `600 40px ${HAND}`;
    c.fillText(kind, 40, 272, 330);
    c.textAlign = "right";
    c.font = `700 72px ${HAND}`;
    c.fillText(`${bangla(price)} ৳`, wide - 40, 330);
    c.textAlign = "left";
    c.font = `italic 600 38px ${HAND}`;
    c.save();
    c.translate(48, 372);
    c.rotate(-0.06);
    c.fillText("পরিশোধ", 0, 0);
    c.restore();
  });
}

/** Behind the poster: wedding cards that nobody needed, printed two by two and askew. */
function cardsBehind(): THREE.CanvasTexture {
  return picture(744, 1056, "#ece4cd", (c) => {
    c.translate(372, 528);
    c.rotate(-0.02);
    c.translate(-372, -528);
    for (const [x, y] of [[40, 50], [392, 50], [40, 560], [392, 560]]) {
      c.strokeStyle = "#a5342c";
      c.lineWidth = 5;
      c.strokeRect(x, y, 312, 450);
      c.strokeRect(x + 12, y + 12, 288, 426);
      c.textAlign = "center";
      c.fillStyle = "#a5342c";
      c.font = `700 66px ${HAND}`;
      c.fillText("শুভ বিবাহ", x + 156, y + 120);
      c.fillStyle = "#5c3a34";
      c.font = `600 32px ${HAND}`;
      ["আপনার সপরিবারে", "উপস্থিতি কামনা করি", "স্থান: ভালোপুর"].forEach((text, i) => c.fillText(text, x + 156, y + 210 + i * 56));
      c.font = `500 26px ${HAND}`;
      c.fillText("ভালোপুর ছাপাখানা", x + 156, y + 412);
    }
  });
}
