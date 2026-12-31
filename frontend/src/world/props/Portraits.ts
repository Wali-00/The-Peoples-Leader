import * as THREE from "three";
import { freeMemory } from "../../engine/freeMemory";
import { Kit, type Look } from "../bazaar/Kit";
import { picture } from "./HeldSheet";

const WORDS = '"Hind Siliguri", sans-serif';
const SHEET = { wide: 0.5, high: 0.7 };
const FRAME = { wide: 0.4, high: 0.5, edge: 0.035 };

/** The two pictures of the last film: the sheet that asks for Mitu, and the photo of Raju in its frame. */
export class Portraits {
  readonly missing: THREE.Mesh;
  /** Its origin is the middle of its lower edge; it looks to +Z and leans back a little. */
  readonly raju = new THREE.Group();

  static async load(surfaces: Record<Look, THREE.Material>): Promise<Portraits> {
    const faces = ["mitu", "raju"].map((name) => {
      const face = new Image();
      face.src = `${import.meta.env.BASE_URL}images/ending/${name}.webp`;
      return face;
    });
    await Promise.all([...faces.map((face) => face.decode()), document.fonts.load(`700 60px ${WORDS}`, "নিখোঁজ")]);
    return new Portraits(surfaces, faces[0], faces[1]);
  }

  private constructor(surfaces: Record<Look, THREE.Material>, mitu: HTMLImageElement, raju: HTMLImageElement) {
    const sheet = picture(600, 840, "#efe9da", (c) => {
      c.textAlign = "center";
      c.fillStyle = "#9c1712";
      c.font = `700 128px ${WORDS}`;
      c.fillText("নিখোঁজ", 300, 142);
      c.drawImage(mitu, 200, 90, 640, 640, 100, 186, 400, 400);
      c.strokeStyle = "#1d1a17";
      c.lineWidth = 5;
      c.strokeRect(100, 186, 400, 400);
      c.fillStyle = "#1d1a17";
      c.font = `700 92px ${WORDS}`;
      c.fillText("মিতু", 300, 684);
      c.font = `600 38px ${WORDS}`;
      c.fillText("খোঁজ পেলে শান্তকে জানান", 300, 750);
      c.fillText("ভালোপুর", 300, 804);
    });
    this.missing = new THREE.Mesh(
      new THREE.PlaneGeometry(SHEET.wide, SHEET.high),
      new THREE.MeshStandardMaterial({ map: sheet, roughness: 0.95 }),
    );
    this.missing.receiveShadow = true;

    const kit = new Kit();
    const { wide, high, edge } = FRAME;
    for (const s of [-1, 1]) {
      kit.box("wood", [edge, high, 0.025], [s * (wide / 2 - edge / 2), high / 2, 0], "#3c2413");
      kit.box("wood", [wide, edge, 0.025], [0, high / 2 + s * (high / 2 - edge / 2), 0], "#3c2413");
    }
    kit.box("wood", [wide - 0.02, high - 0.02, 0.008], [0, high / 2, -0.01], "#3c2413");
    const photo = picture(512, 666, "#000000", (c) => c.drawImage(raju, 250, 165, 420, 546, 0, 0, 512, 666));
    const print = new THREE.Mesh(
      new THREE.PlaneGeometry(wide - edge * 1.6, high - edge * 1.6),
      new THREE.MeshStandardMaterial({ map: photo, roughness: 0.35 }),
    );
    print.position.set(0, high / 2, 0.002);
    this.raju.add(kit.build(surfaces), print);
    this.raju.traverse((o) => {
      o.castShadow = true;
    });
    for (const one of [this.missing, this.raju]) {
      one.userData.moves = true;
      one.visible = false;
    }
  }

  dispose(): void {
    freeMemory(this.missing);
    freeMemory(this.raju);
  }
}
