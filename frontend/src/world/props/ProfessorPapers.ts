import * as THREE from "three";
import { LANDMARKS } from "../valopur/places";
import { onMap } from "../valopur/mapPicture";
import { HAND, INK, type Paper, layBack, layPaper, sheet } from "./paper";

/**
 * The plans of the professor on Shanto's table: a list of things to do, a map of the
 * village with his marks, and his diary. Measured from the middle of the table top.
 */
export class ProfessorPapers {
  readonly root = new THREE.Group();
  readonly papers: Paper[];

  /** village = the map of the village. */
  static async write(village: HTMLCanvasElement): Promise<ProfessorPapers> {
    await Promise.all(
      [600, 700].map((bold) => document.fonts.load(`${bold} 40px "Hind Siliguri"`, "ক১")),
    );
    return new ProfessorPapers(village);
  }

  private constructor(village: HTMLCanvasElement) {
    this.papers = [
      layPaper(this.root, "কাজের তালিকা", [0.21, 0.297], 0.005, plan(), [-0.03, 0.05], 0.07),
      layPaper(this.root, "গ্রামের নকশা", [0.3, 0.21], 0.002, marked(village), [-0.34, 0.18], 0.12),
      layPaper(this.root, "স্যারের ডায়েরি", [0.135, 0.19], 0.019, diary(), [0.27, 0.175], -0.28),
    ];
    this.root.userData.moves = true;
  }

  /** All of them lie on the table again. */
  reset(): void {
    for (const paper of this.papers) layBack(paper);
  }
}

/** What has to be done for the village. */
function plan(): THREE.CanvasTexture {
  return sheet(724, 1024, (c) => {
    c.strokeStyle = "rgba(60,90,160,0.22)";
    c.lineWidth = 2;
    for (let y = 190; y < 1000; y += 62) {
      c.beginPath();
      c.moveTo(40, y);
      c.lineTo(684, y);
      c.stroke();
    }
    c.strokeStyle = "rgba(190,50,40,0.4)";
    c.beginPath();
    c.moveTo(92, 30);
    c.lineTo(92, 1000);
    c.stroke();
    c.fillStyle = INK;
    c.font = `700 54px ${HAND}`;
    c.textAlign = "center";
    c.fillText("ভালোপুরের জন্য পরিকল্পনা", 380, 108);
    c.textAlign = "left";
    c.font = `600 38px ${HAND}`;
    [
      "১. আগে মানুষের কথা শোনো",
      "২. জমির দলিল মিলিয়ে দেখো",
      "৩. ত্রাণের হিসাব সবার সামনে",
      "৪. স্কুলের ছাদ ঠিক করো",
      "৫. বাজারে চাঁদা বন্ধ",
      "৬. নদীর বাঁধ, বর্ষার আগে",
      "৭. ভয় দেখালে একা থেকো না",
    ].forEach((line, i) => c.fillText(line, 112, 242 + i * 93));
    c.strokeStyle = "#b3261e";
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(112, 256);
    c.lineTo(560, 252);
    c.stroke();
    c.font = `600 36px ${HAND}`;
    c.fillText("জাকির", 540, 962);
  });
}

/** Landmarks that need help, with the words the professor wrote beside them. */
const RINGS: Record<string, { word: string; aside: [x: number, y: number] }> = {
  school: { word: "স্কুল", aside: [60, -44] },
  parishad: { word: "পরিষদ", aside: [-150, 78] },
  ghat: { word: "বাঁধ", aside: [66, -40] },
};

/** The map of the village, with red rings round the places that need help. */
function marked(village: HTMLCanvasElement): THREE.CanvasTexture {
  return sheet(1024, 717, (c) => {
    const [x, y, wide, high] = [40, 40, 944, 637];
    const share = Math.min(village.width / wide, village.height / high);
    const [w, h] = [wide * share, high * share];
    c.globalAlpha = 0.72;
    c.filter = "sepia(0.75) saturate(0.7)";
    const [left, top] = [(village.width - w) / 2, (village.height - h) / 2];
    c.drawImage(village, left, top, w, h, x, y, wide, high);
    c.filter = "none";
    c.globalAlpha = 1;
    c.strokeStyle = "#5a4220";
    c.lineWidth = 4;
    c.strokeRect(x, y, wide, high);
    c.strokeStyle = c.fillStyle = "#b3261e";
    c.lineWidth = 7;
    c.font = `700 40px ${HAND}`;
    for (const { id, door, label = door } of LANDMARKS) {
      const ring = RINGS[id];
      if (!ring) continue;
      const [px, py] = onMap(...label);
      const cx = x + (px - left) / share;
      const cy = y + (py - top) / share;
      c.beginPath();
      c.ellipse(cx, cy, 62, 46, -0.15, 0.2, 6.6);
      c.stroke();
      c.fillText(ring.word, cx + ring.aside[0], cy + ring.aside[1]);
    }
  });
}

function diary(): THREE.CanvasTexture {
  return sheet(
    512,
    720,
    (c) => {
      c.fillStyle = "#3a1d12";
      c.fillRect(0, 0, 58, 720);
      c.strokeStyle = c.fillStyle = "#d9b667";
      c.lineWidth = 5;
      c.strokeRect(92, 40, 384, 640);
      c.textAlign = "center";
      c.font = `700 84px ${HAND}`;
      c.fillText("ডায়েরি", 284, 300);
      c.font = `600 42px ${HAND}`;
      c.fillText("অধ্যাপক জাকির", 284, 400);
    },
    "#6b3420",
  );
}
