import * as THREE from "three";
import { freeMemory } from "../../engine/freeMemory";
import { Kit, type Look } from "../bazaar/Kit";
import { picture } from "./HeldSheet";

const WIDE = 0.62;
const HIGH = 0.4;
/** The stick from its lower end to the board, and the hand on it: metres over the lower end. */
const STICK = 1.05;
const HAND = 0.2;
const DOTS = { wide: 620, high: 400 };
const INKS = ["#a81f16", "#14563c", "#1d3a6e"];

/** A placard of card on a bamboo stick, with words on both sides. Its origin is where a hand holds it. */
export class Placard {
  readonly root = new THREE.Group();
  private readonly paper: THREE.MeshStandardMaterial;
  private readonly ink: string;

  /** i = which one it is: they are painted in different colours. */
  constructor(surfaces: Record<Look, THREE.Material>, i: number) {
    this.ink = INKS[i % INKS.length];
    const kit = new Kit();
    kit.bar("shiny", [0, -HAND, 0], [0, STICK - HAND + HIGH * 0.9, 0], 0.013, "#b8985a", 8);
    this.paper = new THREE.MeshStandardMaterial({ roughness: 0.92 });
    const board = new THREE.Mesh(new THREE.BoxGeometry(WIDE, HIGH, 0.008), this.paper);
    board.position.set(0, STICK - HAND + HIGH / 2, 0.018);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(WIDE, HIGH), this.paper);
    back.position.set(0, STICK - HAND + HIGH / 2, -0.016);
    back.rotation.y = Math.PI;
    board.castShadow = board.receiveShadow = back.receiveShadow = true;
    this.root.add(kit.build(surfaces), board, back);
    this.root.visible = false;
    this.root.userData.moves = true;
  }

  /** These words stand on it now. */
  async write(text: string): Promise<void> {
    await document.fonts.load('700 96px "Hind Siliguri"', text);
    this.paper.map?.dispose();
    this.paper.map = picture(DOTS.wide, DOTS.high, "#ebe2cb", (c) => {
      c.strokeStyle = c.fillStyle = this.ink;
      c.lineWidth = 12;
      c.strokeRect(18, 18, DOTS.wide - 36, DOTS.high - 36);
      c.textAlign = "center";
      c.textBaseline = "middle";
      const rows = twoRows(text);
      let size = 124;
      do {
        size -= 4;
        c.font = `700 ${size}px "Hind Siliguri", sans-serif`;
      } while (Math.max(...rows.map((row) => c.measureText(row).width)) > DOTS.wide - 90);
      const step = Math.min(size * 1.25, 140);
      rows.forEach((row, i) => c.fillText(row, DOTS.wide / 2, DOTS.high / 2 + 8 + (i - (rows.length - 1) / 2) * step));
    });
    this.paper.needsUpdate = true;
  }

  dispose(): void {
    this.paper.map?.dispose();
    freeMemory(this.root);
  }
}

/** The words in two rows that are about equally long. */
function twoRows(text: string): string[] {
  const words = text.split(" ");
  let best = [text];
  let least = text.length;
  for (let i = 1; i < words.length; i++) {
    const rows = [words.slice(0, i).join(" "), words.slice(i).join(" ")];
    const most = Math.max(...rows.map((row) => row.length));
    if (most < least) [best, least] = [rows, most];
  }
  return best;
}
