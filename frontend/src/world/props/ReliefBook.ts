import * as THREE from "three";
import { freeMemory } from "../../engine/freeMemory";
import { HAND, INK } from "./paper";
import { thumbPrint } from "./thumb";

/** What is wrong in the book. */
export type Fault = "dead" | "thumb" | "sign";

/** One line of the book: thumb = the number of the print, null = somebody has signed. */
interface Entry {
  name: string;
  from: string;
  thumb: number | null;
  fault?: Fault;
}

/** The same thumb stands three times, one man is dead, and the old woman cannot write. */
export const ENTRIES: Entry[] = [
  { name: "রহিমা বেগম", from: "পূর্বপাড়া", thumb: 3 },
  { name: "আবদুল গফুর", from: "বাজারপাড়া", thumb: 9, fault: "dead" },
  { name: "কমলা দাসী", from: "মন্দিরপাড়া", thumb: 6 },
  { name: "ছকিনা বিবি", from: "পশ্চিমপাড়া", thumb: 14, fault: "thumb" },
  { name: "আলী আকবর", from: "নদীরপাড়া", thumb: 14, fault: "thumb" },
  { name: "মনু ফকির", from: "নদীরপাড়া", thumb: 14, fault: "thumb" },
  { name: "বাদশা মিয়া", from: "পূর্বপাড়া", thumb: 1 },
  { name: "জমিলা খাতুন", from: "দক্ষিণপাড়া", thumb: null, fault: "sign" },
  { name: "ফুলবানু", from: "বাজারপাড়া", thumb: 12 },
];
/** Those who have died this year stand on the other page. */
const DEAD: [name: string, day: string][] = [
  ["লতিফ মোল্লা", "৫ বৈশাখ"],
  ["আবদুল গফুর", "১২ আষাঢ়"],
  ["হরিপদ শীল", "২০ ভাদ্র"],
  ["আছিয়া বেগম", "৩ আশ্বিন"],
];

/** One page in metres, and in points of its picture. */
const PAGE = { wide: 0.31, high: 0.4 };
const DOTS = { wide: 1116, high: 1440 };
/** The lines of the table begin here, and each is so high. */
const TOP = 262;
const LINE = 118;
const COLUMNS = [44, 116, 470, 740, 868, 1072];

/** The open book of the relief. It lies on a table; its lower edge is towards +Z. */
export class ReliefBook {
  readonly root = new THREE.Group();
  private readonly canvas = document.createElement("canvas");
  private readonly map: THREE.CanvasTexture;
  private readonly right: THREE.Mesh;

  static async write(): Promise<ReliefBook> {
    await document.fonts.load('700 40px "Hind Siliguri"', "ক১");
    return new ReliefBook();
  }

  private constructor() {
    this.canvas.width = DOTS.wide;
    this.canvas.height = DOTS.high;
    this.map = pictureOf(this.canvas);
    const left = document.createElement("canvas");
    left.width = DOTS.wide;
    left.height = DOTS.high;
    deaths(left.getContext("2d")!);
    this.right = page(this.map, 1);
    const cover = new THREE.Mesh(
      new THREE.BoxGeometry(PAGE.wide * 2 + 0.03, 0.008, PAGE.high + 0.03),
      new THREE.MeshStandardMaterial({ color: "#6b2320", roughness: 0.7 }),
    );
    const paper = new THREE.MeshStandardMaterial({ color: "#ddd2b6", roughness: 0.95 });
    this.root.add(cover, this.right, page(pictureOf(left), -1));
    for (const s of [-1, 1]) {
      const block = new THREE.Mesh(new THREE.BoxGeometry(PAGE.wide - 0.004, 0.012, PAGE.high - 0.004), paper);
      block.position.set((s * PAGE.wide) / 2, 0.01, 0);
      this.root.add(block);
    }
    this.root.traverse((o) => (o.castShadow = o.receiveShadow = true));
    this.root.userData.moves = true;
    this.root.visible = false;
    this.show(new Set(), null);
  }

  /** The line under a ray, null = beside the table. */
  lineUnder(ray: THREE.Raycaster): number | null {
    const uv = ray.intersectObject(this.right, false)[0]?.uv;
    if (!uv) return null;
    const line = Math.floor(((1 - uv.y) * DOTS.high - TOP) / LINE);
    return line >= 0 && line < ENTRIES.length ? line : null;
  }

  /** Draws the page: a red ring round what he has found, and light on the line under the mouse. */
  show(found: ReadonlySet<Fault>, over: number | null): void {
    const c = this.canvas.getContext("2d")!;
    paper(c);
    heading(c, "ত্রাণের চাল বিতরণ", "কার্তিক মাস, জনপ্রতি ৩০ কেজি");
    if (over !== null) {
      c.fillStyle = "rgba(255,205,80,0.38)";
      c.fillRect(COLUMNS[0], TOP + over * LINE, COLUMNS[5] - COLUMNS[0], LINE);
    }
    grid(c, COLUMNS, ENTRIES.length);
    words(c, ["", "নাম", "পাড়া", "কেজি", "টিপসই"], TOP - 26, 42, "#6b2320");
    ENTRIES.forEach(({ name, from, thumb, fault }, i) => {
      const y = TOP + i * LINE;
      words(c, [bangla(i + 1), name, from, "৩০", ""], y + 76, 48, INK);
      const middle = (COLUMNS[4] + COLUMNS[5]) / 2;
      if (thumb !== null) thumbPrint(c, middle, y + LINE / 2, 98, thumb);
      else signature(c, middle, y + LINE / 2);
      if (fault && found.has(fault)) ring(c, fault, y);
    });
    this.map.needsUpdate = true;
  }

  dispose(): void {
    freeMemory(this.root);
  }
}

const bangla = (n: number) => "০১২৩৪৫৬৭৮৯"[n];

function pictureOf(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

/** A page that rises a little towards the middle of the book. side: 1 = the right one. */
function page(map: THREE.Texture, side: 1 | -1): THREE.Mesh {
  const shape = new THREE.PlaneGeometry(PAGE.wide, PAGE.high, 16, 1);
  const at = shape.attributes.position;
  for (let i = 0; i < at.count; i++) {
    const out = (at.getX(i) * side) / PAGE.wide + 0.5; // 0 at the back of the book
    at.setZ(i, 0.018 + 0.012 * Math.sin(Math.min(1, out * 2.2) * Math.PI) * (1 - out * 0.4));
  }
  shape.rotateX(-Math.PI / 2).translate((side * PAGE.wide) / 2, 0, 0);
  shape.computeVertexNormals();
  return new THREE.Mesh(shape, new THREE.MeshStandardMaterial({ map, roughness: 0.9 }));
}

type Pen = CanvasRenderingContext2D;

function paper(c: Pen): void {
  c.fillStyle = "#f3ead3";
  c.fillRect(0, 0, DOTS.wide, DOTS.high);
}

function heading(c: Pen, title: string, below: string): void {
  c.textAlign = "center";
  c.fillStyle = "#6b2320";
  c.font = `700 72px ${HAND}`;
  c.fillText(title, DOTS.wide / 2, 98);
  c.fillStyle = "#4a4334";
  c.font = `500 42px ${HAND}`;
  c.fillText(below, DOTS.wide / 2, 160);
  c.textAlign = "left";
}

function grid(c: Pen, columns: number[], lines: number): void {
  c.strokeStyle = "rgba(90,70,110,0.55)";
  c.lineWidth = 3;
  c.beginPath();
  for (const x of columns) {
    c.moveTo(x, TOP - 78);
    c.lineTo(x, TOP + lines * LINE);
  }
  for (let i = -1; i <= lines; i++) {
    const y = i < 0 ? TOP - 78 : TOP + i * LINE;
    c.moveTo(columns[0], y);
    c.lineTo(columns[columns.length - 1], y);
  }
  c.stroke();
}

function words(c: Pen, row: string[], y: number, size: number, color: string): void {
  c.fillStyle = color;
  c.font = `600 ${size}px ${HAND}`;
  row.forEach((word, i) => c.fillText(word, COLUMNS[i] + 16, y, COLUMNS[i + 1] - COLUMNS[i] - 24));
}

/** Somebody has written her name with an easy hand. */
function signature(c: Pen, x: number, y: number): void {
  c.save();
  c.translate(x, y + 14);
  c.rotate(-0.12);
  c.textAlign = "center";
  c.fillStyle = "#16206a";
  c.font = `italic 600 58px ${HAND}`;
  c.fillText("জমিলা", 0, 0);
  c.strokeStyle = "#16206a";
  c.lineWidth = 4;
  c.beginPath();
  c.moveTo(-70, 26);
  c.quadraticCurveTo(10, 12, 84, 22);
  c.stroke();
  c.restore();
}

/** Round the name of the dead man, round the thumb, or round the signature. */
function ring(c: Pen, fault: Fault, y: number): void {
  const [x0, x1] = fault === "dead" ? [COLUMNS[1], COLUMNS[2]] : [COLUMNS[4], COLUMNS[5]];
  c.strokeStyle = "#d3221a";
  c.lineWidth = 9;
  c.beginPath();
  c.ellipse((x0 + x1) / 2, y + LINE / 2, (x1 - x0) / 2 + 2, LINE / 2 + 1, -0.02, 0, 7);
  c.stroke();
}

/** The left page: who has died this year. */
function deaths(c: Pen): void {
  paper(c);
  heading(c, "মৃত্যুর তালিকা", "এই বছর");
  const columns = [60, 620, 1056];
  c.textAlign = "left";
  grid(c, columns, DEAD.length);
  const write = (text: string, x: number, y: number, size: number, color: string) => {
    c.fillStyle = color;
    c.font = `600 ${size}px ${HAND}`;
    c.fillText(text, x + 24, y);
  };
  write("নাম", columns[0], TOP - 26, 42, "#6b2320");
  write("তারিখ", columns[1], TOP - 26, 42, "#6b2320");
  DEAD.forEach(([name, day], i) => {
    write(name, columns[0], TOP + i * LINE + 78, 54, INK);
    write(day, columns[1], TOP + i * LINE + 78, 54, INK);
  });
}
