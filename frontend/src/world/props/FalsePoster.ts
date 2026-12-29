import * as THREE from "three";
import { freeMemory } from "../../engine/freeMemory";
import { picture } from "./HeldSheet";

/** Metres. */
export const POSTER_SIZE = { wide: 0.62, high: 0.88 };
const { wide: WIDE, high: HIGH } = POSTER_SIZE;
const DOTS = { wide: 744, high: 1056 };
/** On the wall at the south end of the school, a little askew. */
export const POSTER = new THREE.Vector3(-25.4, 1.72, -42.93);
const WORDS = '"Hind Siliguri", sans-serif';

/** Where a poster hangs: its middle, the way it looks, and how much it is askew. */
export interface Pasted {
  at: THREE.Vector3;
  turned: number;
  askew: number;
}

/** Somebody pulls a poster off by its loose corner: from there to the other end of the sheet. */
const CORNER = new THREE.Vector2(WIDE / 2, -HIGH / 2);
const PULL = new THREE.Vector2(-0.42, 0.91).normalize();
const LONG = WIDE * -PULL.x + HIGH * PULL.y;
/** Paper that comes off the wall bends round so much. */
const BEND = 0.07;

/** All posters with the lie about Shanto are printed in one go; each hangs on its own wall. */
export class FalsePosters {
  readonly root = new THREE.Group();
  readonly sheets: PosterSheet[];
  /** The printed side, for the book of proofs. */
  readonly map: THREE.CanvasTexture;
  /** One of them, crumpled in a hand. */
  readonly ball: THREE.Mesh;

  static async print(places: Pasted[]): Promise<FalsePosters> {
    const face = new Image();
    face.src = "/textures/valopur/shanto-poster.webp";
    await Promise.all([face.decode(), document.fonts.load(`700 60px ${WORDS}`, "চোর")]);
    return new FalsePosters(face, places);
  }

  private constructor(face: HTMLImageElement, places: Pasted[]) {
    this.map = picture(DOTS.wide, DOTS.high, "#e8dfc4", (c) => paint(c, face));
    const rest = remains(this.map);
    const paper = new THREE.MeshStandardMaterial({ map: this.map, roughness: 0.95, side: THREE.DoubleSide });
    const scraps = new THREE.MeshStandardMaterial({ map: rest, roughness: 0.95, alphaTest: 0.5 });
    this.sheets = places.map((place) => new PosterSheet(place, paper, scraps));
    this.ball = crumpled();
    this.root.add(...this.sheets.map(({ root }) => root), this.ball);
  }

  dispose(): void {
    freeMemory(this.root);
  }
}

/** One poster on a wall, and what is left of it when somebody has torn it down. */
export class PosterSheet {
  readonly root = new THREE.Group();
  readonly paper: THREE.Mesh;
  private readonly scraps: THREE.Mesh;
  /** The points of the sheet as it hangs on the wall. */
  private readonly flat: Float32Array;

  constructor({ at, turned, askew }: Pasted, paper: THREE.Material, scraps: THREE.Material) {
    const shape = new THREE.PlaneGeometry(WIDE, HIGH, 14, 20);
    const { position, uv } = shape.attributes;
    // the lower corner has come off the wall
    for (let i = 0; i < position.count; i++) {
      const [u, v] = [uv.getX(i), uv.getY(i)];
      const loose = Math.max(0, u - v * 1.4 - 0.55);
      position.setZ(i, 0.004 + Math.sin(u * 9 + v * 5) * 0.0015 + loose ** 1.5 * 0.35);
    }
    shape.computeVertexNormals();
    this.flat = Float32Array.from(position.array);
    this.paper = new THREE.Mesh(shape, paper);
    this.scraps = new THREE.Mesh(new THREE.PlaneGeometry(WIDE, HIGH), scraps);
    this.scraps.position.z = 0.002;
    this.paper.castShadow = this.paper.receiveShadow = this.scraps.receiveShadow = true;
    this.root.add(this.paper, this.scraps);
    this.root.position.copy(at);
    this.root.rotation.set(0, turned, askew);
    this.root.userData.moves = true;
    this.set("gone");
  }

  /** hangs = as it was pasted; torn = only scraps are left; gone = nobody has been here. */
  set(state: "hangs" | "torn" | "gone"): void {
    this.paper.visible = state === "hangs";
    this.scraps.visible = state === "torn";
    this.paper.position.set(0, 0, 0);
    this.paper.rotation.set(0, 0, 0);
    this.paper.scale.setScalar(1);
    if (state === "hangs") this.peel(0);
  }

  /** The scraps stay on the wall while the rest is in his hand. */
  rip(): void {
    this.scraps.visible = true;
  }

  /**
   * He pulls: 0 = it hangs, 1 = all of it has come off. The part that is off bends back over
   * the rest, as a page does.
   */
  peel(far: number): void {
    const { position } = this.paper.geometry.attributes;
    const line = far * LONG;
    for (let i = 0; i < position.count; i++) {
      const [x, y, z] = [this.flat[i * 3], this.flat[i * 3 + 1], this.flat[i * 3 + 2]];
      const along = (x - CORNER.x) * PULL.x + (y - CORNER.y) * PULL.y;
      const off = line - along;
      if (off <= 0) {
        position.setXYZ(i, x, y, z);
        continue;
      }
      const { to, out } = bent(off);
      position.setXYZ(i, x + PULL.x * (off - to), y + PULL.y * (off - to), 0.004 + out);
    }
    position.needsUpdate = true;
    this.paper.geometry.computeVertexNormals();
  }

  /** Where the corner is that he holds, in the world. */
  corner(far: number): THREE.Vector3 {
    const off = far * LONG;
    const { to, out } = bent(off);
    const at = new THREE.Vector3(CORNER.x + PULL.x * (off - to), CORNER.y + PULL.y * (off - to), 0.004 + out);
    at.addScaledVector(new THREE.Vector3(-0.03, 0.03, 0), 1);
    return this.root.localToWorld(at);
  }
}

/** A ball of cheap paper. */
function crumpled(): THREE.Mesh {
  const shape = new THREE.IcosahedronGeometry(0.052, 3);
  const at = shape.attributes.position;
  const p = new THREE.Vector3();
  for (let i = 0; i < at.count; i++) {
    p.fromBufferAttribute(at, i).normalize();
    const folds = Math.sin(p.x * 11 + p.y * 7) * Math.sin(p.y * 13 - p.z * 9) + 0.5 * Math.sin(p.z * 23 + p.x * 17);
    p.multiplyScalar(0.05 + folds * 0.0075);
    at.setXYZ(i, p.x, p.y, p.z);
  }
  shape.computeVertexNormals();
  const ball = new THREE.Mesh(shape, new THREE.MeshStandardMaterial({ color: "#d9cfb3", roughness: 1, flatShading: true }));
  ball.castShadow = true;
  ball.visible = false;
  ball.userData.moves = true;
  return ball;
}

/** Paper that is so far off the wall lies so far before the line of the fold, and so far out. */
function bent(off: number): { to: number; out: number } {
  const round = Math.PI * BEND;
  if (off < round) return { to: Math.sin(off / BEND) * BEND, out: (1 - Math.cos(off / BEND)) * BEND };
  return { to: -(off - round), out: 2 * BEND };
}

/** Cheap print: his picture, and big letters over and under it. */
function paint(c: CanvasRenderingContext2D, face: HTMLImageElement): void {
  c.textAlign = "center";
  c.fillStyle = "#a5160f";
  c.fillRect(24, 24, 696, 156);
  c.fillStyle = "#fff4d8";
  c.font = `700 104px ${WORDS}`;
  c.fillText("সাবধান!", 372, 138);
  c.fillStyle = "#1d1a17";
  c.font = `700 58px ${WORDS}`;
  c.fillText("স্কুলের টাকা চোর", 372, 256);
  c.drawImage(face, 152, 284, 440, 440);
  c.strokeStyle = "#1d1a17";
  c.lineWidth = 8;
  c.strokeRect(152, 284, 440, 440);
  c.fillStyle = "#a5160f";
  c.font = `700 124px ${WORDS}`;
  c.fillText("শান্ত", 372, 846);
  c.fillStyle = "#1d1a17";
  c.font = `600 46px ${WORDS}`;
  c.fillText("ছাদের নামে চাঁদা তুলে", 372, 934);
  c.fillText("নিজের পকেট ভরেছে", 372, 998);
  // the printer has to write his name below; somebody has scratched most of it away
  c.font = `600 25px ${WORDS}`;
  c.fillText("মুদ্রণে: ভালোপুর ছাপাখানা, বাজার", 372, 1038);
  c.fillStyle = "#e8dfc4";
  for (const [x, wide] of [[318, 34], [392, 40]]) {
    c.beginPath();
    c.ellipse(x + wide / 2, 1031, wide / 2, 12, 0.2, 0, 7);
    c.fill();
  }
  // one of the old lead letters is broken: a white crack goes through it
  c.strokeStyle = "#e8dfc4";
  c.lineWidth = 5;
  c.beginPath();
  c.moveTo(486, 222);
  c.lineTo(506, 246);
  c.lineTo(500, 266);
  c.stroke();
  // rain has run down the paper, and there are stains
  for (let i = 0; i < 26; i++) {
    const x = (i * 293) % DOTS.wide;
    const y = (i * 181) % 900;
    const run = c.createLinearGradient(0, y, 0, y + 170);
    run.addColorStop(0, "rgba(120, 98, 62, 0.16)");
    run.addColorStop(1, "rgba(120, 98, 62, 0)");
    c.fillStyle = run;
    c.fillRect(x, y, 5 + (i % 5) * 7, 170);
  }
}

/** Torn scraps along the edges where the paste was: the same print with a big hole. */
function remains(map: THREE.CanvasTexture): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = DOTS.wide / 2;
  canvas.height = DOTS.high / 2;
  const c = canvas.getContext("2d")!;
  c.scale(0.5, 0.5);
  c.drawImage(map.image as HTMLCanvasElement, 0, 0);
  c.globalCompositeOperation = "destination-out";
  // a ragged line round the middle: near the edge in some places, beyond it in others
  c.beginPath();
  for (let i = 0; i < 90; i++) {
    const a = (i / 90) * Math.PI * 2;
    const rough = Math.sin(a * 5 + 1) * 0.05 + Math.sin(a * 13) * 0.035 + (i % 2) * 0.02;
    const far = 0.97 + Math.sin(a * 2 + 0.7) * 0.07 + rough;
    // between a circle and the shape of the sheet
    const square = 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));
    const [x, y] = [Math.cos(a), Math.sin(a)].map((k) => k * far * (0.35 + 0.63 * square));
    c.lineTo(DOTS.wide / 2 + (x * DOTS.wide) / 2, DOTS.high / 2 + (y * DOTS.high) / 2);
  }
  c.fill();
  // and one piece in the middle that did not want to come off
  c.globalCompositeOperation = "destination-over";
  c.save();
  c.beginPath();
  for (const [x, y] of [[250, 470], [330, 440], [420, 486], [396, 560], [352, 548], [300, 590], [262, 540]]) c.lineTo(x, y);
  c.clip();
  c.drawImage(map.image as HTMLCanvasElement, 0, 0);
  c.restore();
  const left = new THREE.CanvasTexture(canvas);
  left.colorSpace = THREE.SRGBColorSpace;
  left.anisotropy = 8;
  return left;
}
