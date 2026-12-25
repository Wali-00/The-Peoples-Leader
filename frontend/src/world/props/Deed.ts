import * as THREE from "three";
import { HeldSheet, flat, foldedPage, picture } from "./HeldSheet";
import { OLD_POSTS, ROAD_EDGE } from "./land";
import { HAND, INK, sheet } from "./paper";

/** Folded twice, as the headman gets it: how long, wide and thick it is. */
const LONG = 0.21;
const WIDE = 0.1;
const THICK = 0.003;
/** Open: a sheet of stamp paper. */
export const DEED = { wide: 0.21, high: 0.297 };
const STAMP = "#e6ead2";
const GREEN = "#3d6b45";
const RED = "#b3261e";

type Pen = CanvasRenderingContext2D;

/** The deed of Rahim's land, as somebody hands it over or reads it. */
export class Deed extends HeldSheet {
  readonly thick = THICK;

  constructor() {
    super(LONG, foldedPage(DEED, drawDeed()));
    const folded = flat([LONG, WIDE], THICK, outside());
    folded.position.set(LONG / 2, THICK / 2, 0);
    folded.castShadow = true;
    this.root.add(folded);
    this.hide();
  }
}

/** What is written on its outside when it is folded. */
function outside(): THREE.CanvasTexture {
  return picture(512, 244, STAMP, (c) => {
    c.strokeStyle = GREEN;
    c.lineWidth = 5;
    c.strokeRect(14, 14, 484, 216);
    c.fillStyle = INK;
    c.textAlign = "center";
    c.font = `700 52px ${HAND}`;
    c.fillText("জমির দলিল", 256, 110);
    c.font = `600 36px ${HAND}`;
    c.fillText("রহিম মিয়া", 256, 172);
  });
}

/** The whole deed: a stamp, the words, and a drawing of the land with its three posts. */
export function drawDeed(): THREE.CanvasTexture {
  return sheet(
    724,
    1024,
    (c) => {
      stamp(c);
      c.fillStyle = INK;
      c.textAlign = "center";
      c.font = `700 56px ${HAND}`;
      c.fillText("জমির দলিল", 362, 262);
      c.textAlign = "left";
      c.font = `600 31px ${HAND}`;
      [
        "দলিল নং ১৪২, সন ১৩৯৪ বাংলা",
        "মৌজা ভালোপুর, দাগ নং ২৪৭",
        "মালিক: রহিম মিয়া, পিতা করিম মিয়া",
        "সীমানা: রাস্তার ধারে তিনটা পাকা খুঁটি",
      ].forEach((line, i) => c.fillText(line, 62, 322 + i * 48));
      c.save();
      c.translate(62, 500);
      drawPlot(c, 600, 390, []);
      c.restore();
      // the thumb of the owner, who cannot write
      c.strokeStyle = "rgba(50,50,110,0.75)";
      c.lineWidth = 2.5;
      for (let r = 5; r < 30; r += 5) {
        c.beginPath();
        c.ellipse(116, 948, r * 0.72, r, 0.15, 0, 7);
        c.stroke();
      }
      c.fillStyle = INK;
      c.font = `600 27px ${HAND}`;
      c.fillText("টিপসই, রহিম মিয়া", 156, 958);
      c.fillText("সাব-রেজিস্ট্রার", 500, 958);
    },
    STAMP,
  );
}

/** The green head of the paper, with rings like on a bank note. No real emblem. */
function stamp(c: Pen): void {
  c.strokeStyle = GREEN;
  c.lineWidth = 6;
  c.strokeRect(24, 24, 676, 976);
  c.lineWidth = 2;
  c.strokeRect(36, 36, 652, 952);
  for (const x of [120, 604])
    for (let r = 12; r < 62; r += 7) {
      c.beginPath();
      c.arc(x, 122, r, 0, 7);
      c.stroke();
    }
  c.fillStyle = GREEN;
  c.textAlign = "center";
  c.font = `700 62px ${HAND}`;
  c.fillText("পঞ্চাশ টাকা", 362, 128);
  c.font = `600 30px ${HAND}`;
  c.fillText("স্ট্যাম্প কাগজ", 362, 176);
}

/** This part of the village is on the drawing, in metres. */
const SHOWN = { x0: 2, x1: 42, z0: -134.5, z1: -109.5 };

/** Rahim's land from above, north is up. found = these old posts are found already. */
function drawPlot(c: Pen, wide: number, high: number, found: readonly number[]): void {
  const { x0, x1, z0, z1 } = SHOWN;
  const at = (x: number, z: number): [number, number] => [
    ((x - x0) / (x1 - x0)) * wide,
    ((z - z0) / (z1 - z0)) * high,
  ];
  const box = (ax: number, az: number, bx: number, bz: number): [number, number, number, number] => {
    const [px, py] = at(ax, az);
    const [qx, qy] = at(bx, bz);
    return [px, py, qx - px, qy - py];
  };
  const k = wide / 600;
  const words = (text: string, x: number, z: number, size: number) => {
    c.font = `600 ${size * k}px ${HAND}`;
    c.fillText(text, ...at(x, z));
  };
  c.save();
  c.textAlign = "center";
  c.lineWidth = 3 * k;
  c.strokeStyle = c.fillStyle = INK;
  c.strokeRect(0, 0, wide, high);
  // the road, and the house on its other side
  const road = box(ROAD_EDGE, z0, 27.5, z1);
  c.fillStyle = "rgba(150,110,50,0.28)";
  c.fillRect(...road);
  c.fillStyle = INK;
  c.strokeRect(...road);
  c.save();
  c.translate(...at(25.6, -122));
  c.rotate(-Math.PI / 2);
  c.font = `600 ${27 * k}px ${HAND}`;
  c.fillText("কাঁচা রাস্তা", 0, 0);
  c.restore();
  c.strokeRect(...box(34.6, -128.4, 40.6, -121.6));
  words("রহিমের", 37.6, -125.4, 25);
  words("ঘর", 37.6, -123.6, 25);
  // the land itself, with its rice
  const [first, , last] = OLD_POSTS;
  c.beginPath();
  c.moveTo(...at(3, first[1]));
  c.lineTo(...at(...first));
  c.lineTo(...at(...last));
  c.lineTo(...at(3, last[1]));
  c.closePath();
  c.fillStyle = "rgba(70,120,60,0.18)";
  c.fill();
  c.stroke();
  c.fillStyle = INK;
  words("ধান ক্ষেত", 9.5, -123, 28);
  words("দাগ ২৪৭", 9.5, -120.6, 24);
  words("উত্তর ↑", 7, z0 + 2.4, 22);
  // the posts
  OLD_POSTS.forEach((post, i) => {
    const [x, y] = at(...post);
    const done = found.includes(i);
    c.strokeStyle = c.fillStyle = done ? "#1f7a34" : RED;
    c.lineWidth = 6 * k;
    const r = 10 * k;
    c.beginPath();
    if (done) {
      c.moveTo(x - r, y);
      c.lineTo(x - r * 0.2, y + r * 0.8);
      c.lineTo(x + r * 1.2, y - r);
    } else {
      c.moveTo(x - r, y - r);
      c.lineTo(x + r, y + r);
      c.moveTo(x + r, y - r);
      c.lineTo(x - r, y + r);
    }
    c.stroke();
    c.textAlign = "right";
    words("খুঁটি", post[0] - 0.8, post[1] + (i === 0 ? 1.9 : i === 2 ? -0.7 : 0.5), 24);
    c.textAlign = "center";
  });
  c.restore();
}

/** The drawing of the deed alone, for the corner of the screen; as the address of a picture. */
export function plotPicture(found: readonly number[]): string {
  const canvas = document.createElement("canvas");
  canvas.width = 640;
  canvas.height = 420;
  const c = canvas.getContext("2d")!;
  c.fillStyle = STAMP;
  c.fillRect(0, 0, 640, 420);
  c.translate(20, 15);
  drawPlot(c, 600, 390, found);
  return canvas.toDataURL("image/png");
}
