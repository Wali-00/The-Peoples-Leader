import * as THREE from "three";
import { HeldSheet, HeldThing, flat, foldedPage, picture } from "./HeldSheet";
import { HAND, INK } from "./paper";

const PAPER = "#efe4c8";
/** Metres between two notes that lie on each other. */
const NOTE = 0.0008;
/** The envelope: how long, wide and thick it is. */
const LONG = 0.2;
const WIDE = 0.105;
const THICK = 0.003;
/** Mitu's page. */
export const PAGE = { wide: 0.15, high: 0.21 };

/** Mitu's letter to the headman, and the money she gives to Shanto with it. */
export class LetterAndMoney extends HeldSheet {
  private readonly notes = new THREE.Group();
  private readonly envelope: THREE.Mesh;

  static async write(): Promise<LetterAndMoney> {
    await document.fonts.load('700 40px "Hind Siliguri"', "ক১");
    return new LetterAndMoney();
  }

  private constructor() {
    super(LONG, foldedPage(PAGE, page()));
    this.envelope = flat([LONG, WIDE], THICK, envelope());
    this.envelope.position.set(LONG / 2, THICK / 2, 0);
    fanOut(this.notes, 5, LONG / 2, THICK);
    this.root.add(this.envelope, this.notes);
    for (const part of [this.envelope, ...this.notes.children]) part.castShadow = true;
    this.hide();
  }

  /** What there is to be seen of it. */
  show(part: "both" | "letter" | "page"): void {
    if (part === "page") return this.unfold();
    this.fold();
    this.notes.visible = part === "both";
  }

  /** How high the thumb lies over the lower side of the letter. */
  get thick(): number {
    return this.notes.visible ? THICK + 5 * NOTE : THICK;
  }
}

/** Notes that lie on each other, but not quite straight. */
function fanOut(notes: THREE.Group, count: number, middle: number, from: number): void {
  const money = note();
  const half = (count - 1) / 2;
  for (let i = 0; i < count; i++) {
    const one = flat([0.145, 0.062], NOTE * 0.8, money);
    one.position.set(middle + (i - half) * 0.004, from + (i + 0.5) * NOTE, (i - half) * 0.006);
    one.rotation.y = (i - half) * 0.07;
    notes.add(one);
  }
}

/** The money that a shopkeeper has earned in a week. */
export class Money extends HeldThing {
  static async print(): Promise<Money> {
    await document.fonts.load('700 40px "Hind Siliguri"', "ক১");
    return new Money();
  }

  private constructor() {
    super(0.15);
    fanOut(this.root, 6, 0.075, 0);
    for (const one of this.root.children) one.castShadow = true;
    this.hide();
  }

  show(): void {
    this.root.visible = true;
  }

  get thick(): number {
    return 6 * NOTE;
  }
}

function envelope(): THREE.CanvasTexture {
  return picture(512, 268, PAPER, (c) => {
    c.strokeStyle = "rgba(120,90,40,0.45)";
    c.lineWidth = 4;
    c.strokeRect(6, 6, 500, 256);
    c.beginPath();
    c.moveTo(6, 6);
    c.lineTo(256, 96);
    c.lineTo(506, 6);
    c.stroke();
    c.fillStyle = INK;
    c.textAlign = "center";
    c.font = `700 46px ${HAND}`;
    c.fillText("মাতব্বর চাচা", 256, 178);
  });
}

/** A note of the game, not a real one. */
function note(): THREE.CanvasTexture {
  return picture(512, 219, "#a9c79c", (c) => {
    c.strokeStyle = "#3d6b45";
    c.lineWidth = 10;
    c.strokeRect(12, 12, 488, 195);
    c.lineWidth = 3;
    for (let r = 26; r < 80; r += 9) {
      c.beginPath();
      c.arc(140, 110, r, 0, 7);
      c.stroke();
    }
    c.fillStyle = "#26492e";
    c.textAlign = "center";
    c.font = `700 92px ${HAND}`;
    c.fillText("২০০", 350, 128);
    c.font = `600 38px ${HAND}`;
    c.fillText("টাকা", 350, 178);
  });
}

function page(): THREE.CanvasTexture {
  return picture(512, 717, "#f4ecd8", (c) => {
    c.fillStyle = INK;
    c.font = `600 34px ${HAND}`;
    [
      "শ্রদ্ধেয় চাচা,",
      "শান্ত নির্দোষ ছিল, আপনি জানেন।",
      "স্যার গ্রামের জন্য একটা",
      "পরিকল্পনা করে দিয়েছেন।",
      "শান্ত সেই কাজ শুরু করতে চায়।",
      "আপনি পাশে থাকলে মানুষ",
      "সাহস পাবে।",
      "",
      "আপনার স্নেহের,",
      "মিতু",
    ].forEach((line, i) => c.fillText(line, 38, 84 + i * 62));
  });
}
