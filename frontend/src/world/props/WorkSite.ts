import * as THREE from "three";
import { type Obstacle, away } from "../../engine/Collision";
import { freeMemory } from "../../engine/freeMemory";
import { Kit, type Look } from "../bazaar/Kit";
import { seededRandom } from "../layout";
import { picture } from "./HeldSheet";

/** What is built here. */
type Work = "bridge" | "road";

/** The board on its two posts. */
const BOARD = { wide: 1.9, high: 1.12, middle: 1.5, apart: 0.82 };
/** Beside it lie bricks and sand, as it sees them. */
const BRICKS = { x: -2.05, z: -0.25, layers: 6 };
const SAND = { x: 2.15, z: -0.35, radius: 1.05, high: 0.58 };
/** Something solid: a circle on the ground, as the board sees it. */
const SOLID: [x: number, z: number, radius: number][] = [
  [-0.8, 0, 0.16],
  [-0.4, 0, 0.16],
  [0, 0, 0.16],
  [0.4, 0, 0.16],
  [0.8, 0, 0.16],
  [BRICKS.x - 0.35, BRICKS.z, 0.52],
  [BRICKS.x + 0.35, BRICKS.z, 0.52],
  [SAND.x, SAND.z, 0.85],
];
const WORDS: Record<Work, string> = { bridge: "কাজ: নদীর উপর নতুন সেতু", road: "কাজ: উত্তর পাড়ার পাকা রাস্তা" };

/** The place where the first work of the new chairman begins: a board, bricks and sand. */
export class WorkSite implements Obstacle {
  readonly root = new THREE.Group();
  readonly place = this.root;
  readonly boxes: THREE.Box3[] = [];
  private readonly signs = new Map<Work, THREE.Mesh>();
  private readonly tmp = new THREE.Vector3();

  constructor(surfaces: Record<Look, THREE.Material>) {
    const kit = new Kit();
    this.bricks(kit);
    this.sand(kit);
    for (const s of [-1, 1]) kit.bar("shiny", [s * BOARD.apart, -0.3, -0.05], [s * BOARD.apart, 2.2, -0.05], 0.035, "#b9a05c");
    this.root.add(kit.build(surfaces));
    this.root.traverse((o) => {
      o.castShadow = o.receiveShadow = true;
    });
    this.root.userData.moves = true;
    this.root.visible = false;
  }

  /** Paints the board; the letters have to be loaded first. */
  async paint(): Promise<void> {
    await document.fonts.load('700 40px "Hind Siliguri"', "ক১");
    const shape = new THREE.BoxGeometry(BOARD.wide, BOARD.high, 0.03);
    const wood = new THREE.MeshStandardMaterial({ color: "#6f5232", roughness: 0.85 });
    for (const work of ["bridge", "road"] as const) {
      const map = picture(1024, 604, "#1d5a3d", (c) => {
        c.strokeStyle = "#f0e2b4";
        c.lineWidth = 12;
        c.strokeRect(20, 20, 984, 564);
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.fillStyle = "#ffd65a";
        c.font = '700 104px "Hind Siliguri", sans-serif';
        c.fillText("নির্মাণ কাজ চলছে", 512, 130);
        c.fillStyle = "#fff";
        c.font = '600 62px "Hind Siliguri", sans-serif';
        c.fillText(WORDS[work], 512, 278);
        c.font = '600 52px "Hind Siliguri", sans-serif';
        c.fillText("ভালোপুর ইউনিয়ন পরিষদ", 512, 396);
        c.fillText("চেয়ারম্যান: শান্ত", 512, 492);
      });
      const front = new THREE.MeshStandardMaterial({ map, roughness: 0.6 });
      const sign = new THREE.Mesh(shape, [wood, wood, wood, wood, front, wood]);
      sign.position.set(0, BOARD.middle, 0);
      sign.castShadow = sign.receiveShadow = true;
      sign.visible = false;
      this.signs.set(work, sign);
      this.root.add(sign);
    }
  }

  /** The board looks to this side. */
  stand(work: Work, [x, z, turned]: readonly [number, number, number], y: number): void {
    this.root.position.set(x, y, z);
    this.root.rotation.y = turned;
    this.root.visible = true;
    this.root.updateMatrixWorld(true);
    for (const [of, sign] of this.signs) sign.visible = of === work;
  }

  hide(): void {
    this.root.visible = false;
  }

  pushOut(position: THREE.Vector3, radius: number): void {
    const { root, tmp } = this;
    if (!root.visible || position.distanceToSquared(root.position) > 25) return;
    for (const [x, z, wide] of SOLID) {
      root.localToWorld(tmp.set(x, 0, z));
      away(position, tmp.x, tmp.z, wide + radius);
    }
  }

  dispose(): void {
    freeMemory(this.root);
  }

  // ---- what lies there ----

  /** Red bricks in layers, each one across the one below; the upper layers are not full any more. */
  private bricks(kit: Kit): void {
    const r = seededRandom(23);
    const [long, high, wide] = [0.24, 0.07, 0.115];
    for (let layer = 0; layer < BRICKS.layers; layer++) {
      const turned = layer % 2 === 1;
      const [along, across] = turned ? [wide, long] : [long, wide];
      const [nx, nz] = [Math.floor(1.44 / along), Math.floor(0.72 / across)];
      for (let i = 0; i < nx; i++)
        for (let k = 0; k < nz; k++) {
          if (layer >= BRICKS.layers - 2 && i / nx > 0.55 + r() * 0.15) continue;
          const color = new THREE.Color("#7d4634").multiplyScalar(0.75 + r() * 0.45);
          const at: [number, number, number] = [
            BRICKS.x + (i - (nx - 1) / 2) * along,
            (layer + 0.5) * high,
            BRICKS.z + (k - (nz - 1) / 2) * across,
          ];
          kit.box("paint", [along - 0.008, high - 0.004, across - 0.008], at, color, [0, (r() - 0.5) * 0.03, 0]);
        }
    }
  }

  /** A heap of river sand, not quite round. */
  private sand(kit: Kit): void {
    const { x, z, radius, high } = SAND;
    const rings = 12;
    const parts = 40;
    const heap = new THREE.PlaneGeometry(1, 1, parts, rings);
    const p = heap.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const a = (p.getX(i) + 0.5) * Math.PI * 2;
      const far = 0.5 - p.getY(i);
      const edge = 1 + 0.09 * Math.sin(a * 2 + 1) + 0.06 * Math.sin(a * 5) + 0.03 * Math.sin(a * 9 + 2);
      const lump = 0.03 * Math.sin(a * 7 + far * 9) * far * (1 - far) * 4;
      p.setXYZ(i, -Math.cos(a) * far * radius * edge, high * (Math.cos(far * Math.PI) * 0.5 + 0.5) + lump - 0.01, Math.sin(a) * far * radius * edge);
    }
    heap.computeVertexNormals();
    kit.add("paint", heap, { at: [x, 0, z], color: "#cdb588" });
  }
}
