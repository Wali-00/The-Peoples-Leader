import * as THREE from "three";
import { freeMemory } from "../../engine/freeMemory";
import { picture } from "./HeldSheet";

/** Metres. */
const SIZE = { wide: 0.62, high: 0.88 };
/** On the wall at the south end of the school, a little askew. */
export const POSTER = new THREE.Vector3(-25.4, 1.72, -42.93);
const WORDS = '"Hind Siliguri", sans-serif';

/** A poster with a lie about Shanto: somebody has pasted it on the wall of the school. */
export class FalsePoster {
  readonly root = new THREE.Group();

  static async print(): Promise<FalsePoster> {
    const face = new Image();
    face.src = "/textures/valopur/shanto-poster.webp";
    await Promise.all([face.decode(), document.fonts.load(`700 60px ${WORDS}`, "চোর")]);
    return new FalsePoster(face);
  }

  private constructor(face: HTMLImageElement) {
    const map = paint(face);
    const paper = new THREE.PlaneGeometry(SIZE.wide, SIZE.high, 10, 14);
    const { position, uv } = paper.attributes;
    // the lower corner has come off the wall
    for (let i = 0; i < position.count; i++) {
      const [u, v] = [uv.getX(i), uv.getY(i)];
      const loose = Math.max(0, u - v * 1.4 - 0.55);
      position.setZ(i, 0.004 + Math.sin(u * 9 + v * 5) * 0.0015 + loose ** 1.5 * 0.35);
    }
    paper.computeVertexNormals();
    const sheet = new THREE.Mesh(paper, new THREE.MeshStandardMaterial({ map, roughness: 0.95, side: THREE.DoubleSide }));
    sheet.castShadow = sheet.receiveShadow = true;
    this.root.add(sheet);
    this.root.position.copy(POSTER);
    this.root.rotation.z = 0.035;
    this.root.visible = false;
  }

  dispose(): void {
    freeMemory(this.root);
  }
}

/** Cheap print: his picture, and big letters over and under it. */
function paint(face: HTMLImageElement): THREE.Texture {
  return picture(744, 1056, "#e8dfc4", (c) => {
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
    // rain has run down the paper, and there are stains
    for (let i = 0; i < 26; i++) {
      const x = (i * 293) % 744;
      const y = (i * 181) % 900;
      const run = c.createLinearGradient(0, y, 0, y + 170);
      run.addColorStop(0, "rgba(120, 98, 62, 0.16)");
      run.addColorStop(1, "rgba(120, 98, 62, 0)");
      c.fillStyle = run;
      c.fillRect(x, y, 5 + (i % 5) * 7, 170);
    }
  });
}
