import * as THREE from "three";
import { freeMemory } from "../../engine/freeMemory";
import type { Obstacle } from "../../engine/Collision";
import { drawDeed } from "./Deed";
import { picture } from "./HeldSheet";
import { HAND, INK, type Paper, layBack, layPaper, sheet } from "./paper";

/** The trunk outside: how wide, high and deep it is, in metres, and how thick the tin. */
const WIDE = 0.74;
const HIGH = 0.29;
const DEEP = 0.46;
const TIN = 0.008;
const LID = 0.06;
/** The clothes at its bottom are so high. */
const CLOTH = 0.12;

type Pen = CanvasRenderingContext2D;

/**
 * Rahim's old tin trunk with its lid open, full of papers that he cannot read. Its open
 * side looks along +Z; the origin is the middle of its bottom.
 */
export class TinTrunk implements Obstacle {
  readonly root = new THREE.Group();
  /** The camera looks past it. */
  readonly place = this.root;
  readonly boxes: THREE.Box3[] = [];
  /** From the bottom of the trunk to the top. */
  readonly papers: Paper[] = [];
  readonly deed: Paper;

  static async fill(): Promise<TinTrunk> {
    await Promise.all(
      [600, 700].map((bold) => document.fonts.load(`${bold} 40px "Hind Siliguri"`, "ক১")),
    );
    return new TinTrunk();
  }

  private constructor() {
    this.build();
    this.deed = this.lay("জমির দলিল", [0.21, 0.297], 0.003, drawDeed(), [0.02, 0.0], 0.12);
    this.lay("পুরোনো ঋণের কাগজ", [0.2, 0.28], 0.002, loan(), [-0.17, 0.01], -0.16);
    this.lay("বিদ্যুৎ বিল", [0.15, 0.21], 0.001, bill(), [0.2, 0.03], 0.3);
    this.lay("বিয়ের কার্ড", [0.135, 0.19], 0.003, wedding(), [-0.03, 0.05], -0.32);
    this.lay("রেশন কার্ড", [0.17, 0.115], 0.002, ration(), [0.15, -0.09], 0.14);
    this.lay("নাতনির স্কুলের খাতা", [0.165, 0.21], 0.012, copybook(), [-0.14, -0.04], 0.38);
    this.lay("পুরোনো খবরের কাগজ", [0.29, 0.21], 0.004, newspaper(), [0.06, 0.0], -0.1);
    this.root.userData.moves = true;
    this.root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh) mesh.castShadow = mesh.receiveShadow = true;
    });
  }

  /** Each paper lies on the ones before it. */
  private lay(
    name: string,
    size: [number, number],
    thick: number,
    front: THREE.Texture,
    at: [number, number],
    turn: number,
  ): Paper {
    const under = CLOTH + 0.004 + this.papers.length * 0.009;
    const paper = layPaper(this.root, name, size, thick, front, at, turn, under);
    this.papers.push(paper);
    return paper;
  }

  private build(): void {
    const tin = new THREE.MeshStandardMaterial({ map: paintedTin(), roughness: 0.55, metalness: 0.35 });
    const bare = new THREE.MeshStandardMaterial({ color: "#7d8184", roughness: 0.5, metalness: 0.6 });
    const add = (
      size: [number, number, number],
      at: [number, number, number],
      material: THREE.Material = tin,
      to: THREE.Object3D = this.root,
    ) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
      mesh.position.set(...at);
      to.add(mesh);
      return mesh;
    };
    add([WIDE, TIN, DEEP], [0, TIN / 2, 0]);
    for (const s of [-1, 1]) {
      add([WIDE, HIGH, TIN], [0, HIGH / 2, (s * (DEEP - TIN)) / 2]);
      add([TIN, HIGH, DEEP], [(s * (WIDE - TIN)) / 2, HIGH / 2, 0]);
      // handles, and a rim of bare tin on every edge
      add([0.012, 0.012, 0.13], [s * (WIDE / 2 + 0.018), HIGH * 0.62, 0], bare);
      add([0.014, 0.014, DEEP + 0.006], [(s * (WIDE - TIN)) / 2, HIGH, 0], bare);
      add([WIDE + 0.006, 0.014, 0.014], [0, HIGH, (s * (DEEP - TIN)) / 2], bare);
      for (const z of [-1, 1])
        add([0.03, HIGH, 0.03], [(s * (WIDE - 0.022)) / 2, HIGH / 2, (z * (DEEP - 0.022)) / 2], bare);
    }
    add([0.075, 0.06, 0.012], [0, HIGH - 0.045, DEEP / 2 + 0.004], bare); // the lock
    // the lid leans back on its hinges
    const lid = new THREE.Group();
    lid.position.set(0, HIGH, -DEEP / 2);
    lid.rotation.x = -1.92;
    add([WIDE + 0.01, TIN, DEEP + 0.01], [0, LID, DEEP / 2], tin, lid);
    for (const s of [-1, 1]) {
      add([WIDE + 0.01, LID, TIN], [0, LID / 2, DEEP / 2 + (s * DEEP) / 2], tin, lid);
      add([TIN, LID, DEEP], [(s * WIDE) / 2, LID / 2, DEEP / 2], tin, lid);
    }
    this.root.add(lid);
    this.root.add(foldedCloth(WIDE - 0.05, CLOTH, DEEP - 0.05));
  }

  /** Every paper is in the trunk again. */
  reset(): void {
    this.papers.forEach(layBack);
  }

  /** Somebody has put them back, but the deed is in his pocket. */
  tidy(): void {
    this.reset();
    this.deed.mesh.visible = false;
  }

  /** Nobody walks through it. */
  pushOut(position: THREE.Vector3, radius: number): void {
    const at = this.root.worldToLocal(position.clone());
    if (at.y < -0.2 || at.y > 0.6) return;
    const [x, z] = [at.x, at.z];
    const dx = x - THREE.MathUtils.clamp(x, -WIDE / 2, WIDE / 2);
    const dz = z - THREE.MathUtils.clamp(z, -DEEP / 2, DEEP / 2);
    const far = Math.hypot(dx, dz);
    if (far >= radius || far < 1e-4) return;
    at.x += (dx / far) * (radius - far);
    at.z += (dz / far) * (radius - far);
    this.root.localToWorld(at);
    position.x = at.x;
    position.z = at.z;
  }

  dispose(): void {
    freeMemory(this.root);
  }
}

/** A lungi and a shawl at the bottom, soft and a little uneven. */
function foldedCloth(wide: number, high: number, deep: number): THREE.Mesh {
  const shape = new THREE.BoxGeometry(wide, high, deep, 24, 4, 16);
  const at = shape.attributes.position;
  for (let i = 0; i < at.count; i++) {
    const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
    if (y <= 0) continue;
    const rim = Math.min(1, (1 - Math.abs(x) / (wide / 2)) * 5) * Math.min(1, (1 - Math.abs(z) / (deep / 2)) * 4);
    at.setY(i, y - 0.008 - (1 - rim) * 0.02 + Math.sin(x * 17 + z * 9) * 0.004);
  }
  shape.computeVertexNormals();
  const map = picture(256, 256, "#7a2f2a", (c) => {
    c.fillStyle = "rgba(235,220,190,0.55)";
    for (let i = 0; i < 256; i += 32) {
      c.fillRect(i, 0, 6, 256);
      c.fillRect(0, i, 256, 6);
      c.fillRect(i + 14, 0, 2, 256);
      c.fillRect(0, i + 14, 256, 2);
    }
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 2);
  const cloth = new THREE.Mesh(shape, new THREE.MeshStandardMaterial({ map, roughness: 0.95 }));
  cloth.position.y = high / 2 + TIN;
  return cloth;
}

/** Green paint, scratched, with rust where it has come off. */
export function paintedTin(): THREE.CanvasTexture {
  return picture(512, 256, "#2f6a5a", (c) => {
    c.strokeStyle = "#d9b04a";
    c.lineWidth = 6;
    c.strokeRect(26, 26, 460, 204);
    c.strokeStyle = "#a8382c";
    c.lineWidth = 3;
    c.strokeRect(40, 40, 432, 176);
    // the same scratches every time
    let seed = 7;
    const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 260; i++) {
      const rust = r() < 0.45;
      c.fillStyle = rust ? `rgba(112,62,30,${0.25 + r() * 0.5})` : `rgba(190,200,190,${0.1 + r() * 0.25})`;
      const size = r() ** 3 * 13 + 1;
      c.beginPath();
      c.ellipse(r() * 512, r() * 256, size * (0.6 + r()), size * 0.5, r() * 3, 0, 7);
      c.fill();
    }
    const dirt = c.createLinearGradient(0, 0, 0, 256);
    dirt.addColorStop(0.6, "rgba(70,45,20,0)");
    dirt.addColorStop(1, "rgba(70,45,20,0.55)");
    c.fillStyle = dirt;
    c.fillRect(0, 0, 512, 256);
  });
}

// ---- the papers ----

const write = (c: Pen, size: number, bold = 600) => (c.font = `${bold} ${size}px ${HAND}`);

/** Lines of small print that nobody reads. */
function print(c: Pen, x: number, y: number, wide: number, lines: number, step: number): void {
  c.save();
  c.globalAlpha = 0.45;
  for (let i = 0; i < lines; i++)
    c.fillRect(x, y + i * step, wide * (i % 4 === 3 ? 0.6 : 0.94 + (i % 3) * 0.03), step * 0.28);
  c.restore();
}

function bill(): THREE.CanvasTexture {
  return sheet(
    512,
    717,
    (c) => {
      c.fillStyle = "#1e4f86";
      c.fillRect(0, 0, 512, 104);
      c.fillStyle = "#fff";
      c.textAlign = "center";
      write(c, 54, 700);
      c.fillText("বিদ্যুৎ বিল", 256, 72);
      c.fillStyle = "#222";
      c.textAlign = "left";
      write(c, 30);
      ["গ্রাহক: রহিম মিয়া", "মাস: কার্তিক", "ব্যবহার: ৩২ ইউনিট", "মোট: ১৮৫ টাকা"].forEach((line, i) =>
        c.fillText(line, 40, 170 + i * 56),
      );
      c.strokeStyle = "#1e4f86";
      c.lineWidth = 3;
      for (let y = 410; y < 640; y += 44) c.strokeRect(40, y, 432, 44);
      c.save();
      c.translate(350, 560);
      c.rotate(-0.25);
      c.strokeStyle = c.fillStyle = "#b3261e";
      c.lineWidth = 6;
      c.strokeRect(-110, -42, 220, 74);
      c.textAlign = "center";
      write(c, 42, 700);
      c.fillText("পরিশোধিত", 0, 12);
      c.restore();
    },
    "#eef2f4",
  );
}

function loan(): THREE.CanvasTexture {
  return sheet(640, 896, (c) => {
    c.fillStyle = "#222";
    c.textAlign = "center";
    write(c, 50, 700);
    c.fillText("সমিতির ঋণের কাগজ", 320, 100);
    c.textAlign = "left";
    write(c, 33);
    ["নাম: রহিম মিয়া", "ঋণ: ৫,০০০ টাকা", "কিস্তি: প্রতি মাসে ৪৫০ টাকা"].forEach((line, i) =>
      c.fillText(line, 56, 190 + i * 58),
    );
    print(c, 56, 380, 528, 9, 38);
    c.fillStyle = INK;
    write(c, 36);
    c.fillText("সব টাকা শোধ হয়েছে", 56, 800);
  });
}

function wedding(): THREE.CanvasTexture {
  return sheet(
    512,
    720,
    (c) => {
      c.strokeStyle = c.fillStyle = "#e7c465";
      c.lineWidth = 6;
      c.strokeRect(30, 30, 452, 660);
      c.lineWidth = 2;
      c.strokeRect(44, 44, 424, 632);
      c.textAlign = "center";
      write(c, 74, 700);
      c.fillText("শুভ বিবাহ", 256, 230);
      write(c, 40);
      c.fillText("কনে: সালমা", 256, 350);
      c.fillText("বর: কামাল", 256, 410);
      write(c, 32);
      c.fillText("রহিম মিয়ার বাড়ি", 256, 540);
      c.fillText("ভালোপুর", 256, 586);
    },
    "#8c1f2c",
  );
}

function ration(): THREE.CanvasTexture {
  return sheet(
    640,
    433,
    (c) => {
      c.fillStyle = "#5b3b14";
      c.textAlign = "center";
      write(c, 56, 700);
      c.fillText("রেশন কার্ড", 320, 84);
      c.textAlign = "left";
      write(c, 34);
      c.fillText("রহিম মিয়া · ৩ জন", 40, 150);
      c.strokeStyle = "#5b3b14";
      c.lineWidth = 2;
      for (let x = 0; x < 6; x++)
        for (let y = 0; y < 3; y++) {
          c.strokeRect(40 + x * 94, 184 + y * 70, 94, 70);
          if (x + y * 6 < 11) c.fillText("✓", 72 + x * 94, 232 + y * 70);
        }
    },
    "#e6c98e",
  );
}

function copybook(): THREE.CanvasTexture {
  return sheet(
    512,
    652,
    (c) => {
      c.fillStyle = "#f4ecd8";
      c.fillRect(86, 190, 340, 210);
      c.strokeStyle = c.fillStyle = "#23304f";
      c.lineWidth = 4;
      c.strokeRect(86, 190, 340, 210);
      c.textAlign = "center";
      write(c, 50, 700);
      c.fillText("বাংলা খাতা", 256, 256);
      write(c, 32);
      c.fillText("নাম: টুনি", 256, 314);
      c.fillText("তৃতীয় শ্রেণি", 256, 360);
    },
    "#5c93b8",
  );
}

function newspaper(): THREE.CanvasTexture {
  return sheet(
    1024,
    742,
    (c) => {
      c.fillStyle = "#1c1a17";
      c.textAlign = "center";
      write(c, 88, 700);
      c.fillText("গ্রামের খবর", 512, 104);
      c.fillRect(40, 130, 944, 5);
      write(c, 54, 700);
      c.fillText("এবার ধানের ফলন ভালো", 512, 204);
      for (let i = 0; i < 4; i++) print(c, 40 + i * 240, 250, 216, 17, 27);
    },
    "#ddd5bf",
  );
}
