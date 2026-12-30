import * as THREE from "three";
import { Kit, type Look } from "../bazaar/Kit";
import { picture } from "../props/HeldSheet";
import { BAMBOO_BRIDGE } from "./plan";

const CONCRETE = "#ffffff";
const WHITE = "#d9d5c9";
/** Its floor is as high as the one of the old bridge. */
const FLOOR = 0.12;
const RAIL = 1.02;
/** Posts of the railing stand so far from each other. */
const POSTS = 1.65;

/** The new bridge of concrete, in the place of the old one of bamboo. */
export class ConcreteBridge {
  readonly root = new THREE.Group();
  private readonly surfaces: Record<Look, THREE.Material>;

  constructor(surfaces: Record<Look, THREE.Material>) {
    this.surfaces = surfaces;
    this.root.userData.moves = true;
    this.root.visible = false;
  }

  /** Builds it; the letters have to be loaded first. */
  async paint(): Promise<void> {
    await document.fonts.load('700 40px "Hind Siliguri"', "ক১");
    const kit = new Kit();
    this.deck(kit);
    this.railing(kit);
    this.root.add(kit.build(this.surfaces), ...this.plates());
    this.root.traverse((o) => {
      o.castShadow = o.receiveShadow = true;
    });
  }

  /** The slab, two beams under it, and three pairs of pillars in the river. */
  private deck(kit: Kit): void {
    const [x0, z0, x1, z1] = BAMBOO_BRIDGE;
    const [mx, mz] = [(x0 + x1) / 2, (z0 + z1) / 2];
    const [long, wide] = [x1 - x0 + 0.5, z1 - z0 + 0.42];
    kit.box("concrete", [long, 0.2, wide], [mx, FLOOR - 0.1, mz], CONCRETE);
    for (const s of [-1, 1]) {
      kit.box("concrete", [long - 0.6, 0.34, 0.24], [mx, FLOOR - 0.36, mz + s * 0.45], "#f4efe4");
      // a low edge, so that no wheel gets out
      kit.box("paint", [long, 0.1, 0.12], [mx, FLOOR + 0.04, mz + s * (wide / 2 - 0.06)], WHITE);
    }
    for (const part of [0.2, 0.5, 0.8]) {
      const x = x0 + (x1 - x0) * part;
      kit.box("concrete", [0.42, 0.26, wide + 0.1], [x, FLOOR - 0.62, mz], "#f4efe4");
      for (const s of [-1, 1]) kit.bar("concrete", [x, -4, mz + s * 0.5], [x, FLOOR - 0.6, mz + s * 0.5], 0.17, "#e6e0d2", 14);
    }
  }

  /** Posts with two bars on both sides, and a thicker post at each end. */
  private railing(kit: Kit): void {
    const [x0, z0, x1, z1] = BAMBOO_BRIDGE;
    const count = Math.round((x1 - x0) / POSTS);
    for (const [z, s] of [[z0 - 0.09, -1], [z1 + 0.09, 1]] as const) {
      for (let i = 0; i <= count; i++) {
        const x = x0 + ((x1 - x0) * i) / count;
        const end = i === 0 || i === count;
        const thick = end ? 0.24 : 0.12;
        const high = end ? RAIL + 0.2 : RAIL;
        kit.box("paint", [thick, high, thick], [x, FLOOR + high / 2, z + (end ? s * 0.05 : 0)], WHITE);
        if (end) kit.box("paint", [0.32, 0.07, 0.32], [x, FLOOR + high + 0.035, z + s * 0.05], "#b8452f");
      }
      for (const h of [0.52, RAIL - 0.05])
        kit.box("paint", [x1 - x0, 0.09, 0.08], [(x0 + x1) / 2, FLOOR + h, z], h > 0.6 ? "#b8452f" : WHITE);
    }
    // the name plate stands on legs of its own
    for (const [x, z] of [[x0 - 0.12, z1 + 0.5], [x1 + 0.12, z0 - 0.5]])
      for (const s of [-1, 1]) kit.bar("paint", [x, -0.4, z + s * 0.24], [x, FLOOR + 0.7, z + s * 0.24], 0.022, "#5d564b");
  }

  /** A plate with its name on a post at each end, for those who come from there. */
  private plates(): THREE.Mesh[] {
    const [x0, z0, x1, z1] = BAMBOO_BRIDGE;
    const map = picture(512, 360, "#f3efe2", (c) => {
      c.strokeStyle = "#7a2b1c";
      c.lineWidth = 14;
      c.strokeRect(14, 14, 484, 332);
      c.fillStyle = "#7a2b1c";
      c.textAlign = "center";
      c.font = '700 84px "Hind Siliguri", sans-serif';
      c.fillText("ভালোপুর সেতু", 256, 160);
      c.font = '600 46px "Hind Siliguri", sans-serif';
      c.fillText("ভালোপুর ইউনিয়ন পরিষদ", 256, 262);
    });
    const front = new THREE.MeshStandardMaterial({ map, roughness: 0.7 });
    const side = new THREE.MeshStandardMaterial({ color: "#d8d2c2", roughness: 0.85 });
    const shape = new THREE.BoxGeometry(0.62, 0.44, 0.05);
    return ([[x0 - 0.12, z1 + 0.5, -1], [x1 + 0.12, z0 - 0.5, 1]] as const).map(([x, z, s]) => {
      const plate = new THREE.Mesh(shape, [side, side, side, side, front, side]);
      plate.position.set(x, FLOOR + 0.86, z);
      plate.rotation.y = (s * Math.PI) / 2;
      return plate;
    });
  }
}
