import * as THREE from "three";
import { freeMemory } from "../../engine/freeMemory";
import type { Proof } from "../../game/missions/campaign";
import { closedBook } from "./ClosedBook";
import { DEED, drawDeed } from "./Deed";
import { foldedPage } from "./HeldSheet";
import { HAND, INK, sheet } from "./paper";

type Pen = CanvasRenderingContext2D;

/** What Shanto holds up in the bazaar: the deed of Rahim, his form, the photos, and Mitu's book. */
export class ProofThings {
  readonly root = new THREE.Group();
  readonly all: Record<Proof, THREE.Mesh>;

  constructor() {
    this.all = {
      deed: foldedPage(DEED, drawDeed()),
      form: foldedPage(DEED, drawForm()),
      photos: foldedPage({ wide: 0.26, high: 0.3 }, drawPhotos()),
      book: closedBook(),
    };
    for (const thing of Object.values(this.all)) {
      thing.visible = false;
      thing.userData.moves = true;
      this.root.add(thing);
    }
  }

  dispose(): void {
    freeMemory(this.root);
  }
}

/** The copy of his own form. */
function drawForm(): THREE.CanvasTexture {
  return sheet(724, 1024, (c) => {
    c.fillStyle = INK;
    c.textAlign = "center";
    c.font = `700 58px ${HAND}`;
    c.fillText("মনোনয়নপত্র", 362, 120);
    c.font = `600 34px ${HAND}`;
    c.fillText("ইউনিয়ন পরিষদ চেয়ারম্যান", 362, 176);
    c.textAlign = "left";
    ["প্রার্থী: শান্ত", "প্রস্তাবক: রহিম মিয়া", "সমর্থক: জাহানারা বেগম", "জামানত: জমা"].forEach((line, i) => {
      c.fillText(line, 80, 300 + i * 92);
      c.fillRect(80, 318 + i * 92, 560, 3);
    });
    c.strokeStyle = "#8d2b22";
    c.lineWidth = 7;
    c.beginPath();
    c.arc(540, 820, 88, 0, 7);
    c.stroke();
    c.fillStyle = "#8d2b22";
    c.textAlign = "center";
    c.font = `700 42px ${HAND}`;
    c.fillText("গৃহীত", 540, 834);
  });
}

/** Two photos on one sheet: the van before the old house, and the sacks of the relief in it. */
function drawPhotos(): THREE.CanvasTexture {
  return sheet(720, 830, (c) => {
    photo(c, 40, 34, () => {
      c.fillStyle = "#4d5a3e"; // trees behind
      for (let i = 0; i < 9; i++) blob(c, 40 + i * 74, 96 + (i % 3) * 14, 62);
      c.fillStyle = "#7b6549";
      c.fillRect(0, 210, 640, 160);
      c.fillStyle = "#6e5a43"; // the house, with its open door
      c.fillRect(330, 90, 270, 170);
      c.fillStyle = "#8d8f8c";
      c.beginPath();
      c.moveTo(306, 98);
      c.lineTo(360, 36);
      c.lineTo(584, 36);
      c.lineTo(626, 98);
      c.fill();
      c.fillStyle = "#1f1a15";
      c.fillRect(430, 142, 76, 118);
      sacks(c, 90, 206, 3, 2);
      c.fillStyle = "#54391f"; // the van below them
      c.fillRect(74, 246, 222, 16);
      c.strokeStyle = "#1c1c1c";
      c.lineWidth = 7;
      for (const x of [116, 252]) {
        c.beginPath();
        c.arc(x, 286, 34, 0, 7);
        c.stroke();
      }
    });
    photo(c, 40, 424, () => {
      c.fillStyle = "#372c21";
      c.fillRect(0, 0, 640, 370);
      c.fillStyle = "#5a4a37";
      c.fillRect(0, 292, 640, 78);
      sacks(c, 60, 262, 5, 4);
      c.fillStyle = "#c9b98f";
      c.font = `700 40px ${HAND}`;
      c.fillText("ত্রাণের চাল", 246, 178);
    });
  }, "#f4f1ea");
}

function photo(c: Pen, x: number, y: number, paint: () => void): void {
  c.save();
  c.translate(x, y);
  c.beginPath();
  c.rect(0, 0, 640, 370);
  c.clip();
  c.fillStyle = "#a9b7b9";
  c.fillRect(0, 0, 640, 370);
  paint();
  c.restore();
}

function blob(c: Pen, x: number, y: number, radius: number): void {
  c.beginPath();
  c.arc(x, y, radius, 0, 7);
  c.fill();
}

/** Full sacks in rows on each other; x, y = the middle of the first one below. */
function sacks(c: Pen, x: number, y: number, wide: number, high: number): void {
  for (let row = 0; row < high; row++)
    for (let i = 0; i < wide - (row % 2); i++) {
      c.fillStyle = (i + row) % 2 ? "#d9d0b8" : "#c8bd9f";
      c.beginPath();
      c.ellipse(x + 40 + i * 98 * (wide > 3 ? 1 : 0.66) + (row % 2) * 34, y - row * 40, wide > 3 ? 52 : 36, 24, 0, 0, 7);
      c.fill();
    }
}
