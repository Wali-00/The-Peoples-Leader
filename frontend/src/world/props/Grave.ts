import * as THREE from "three";
import { freeMemory } from "../../engine/freeMemory";
import { Kit, type Look } from "../bazaar/Kit";
import { noise } from "../layout";
import { picture } from "./HeldSheet";
import { checks } from "./DriftingGamcha";

const BAMBOO = "#b9a05c";
/** Half the size of the mound, and of the fence round it. The head is at -Z. */
const MOUND = { x: 0.44, z: 1.08, high: 0.36 };
export const FENCE = { x: 0.82, z: 1.5, high: 0.74 };
/** The slats stand so far apart. */
const APART = 0.2;
const GAMCHA = { long: 1.2, wide: 0.42, at: 0.28 };

/** The grave of Raju: fresh earth, a low fence of bamboo and a board with his name. */
export class Grave {
  readonly root = new THREE.Group();
  /** What the river has left of Kalu hangs over the fence. */
  readonly gamcha: THREE.Mesh;

  constructor(surfaces: Record<Look, THREE.Material>) {
    const kit = new Kit();
    const { x, z, high } = FENCE;
    const post = (px: number, pz: number, i: number) => {
      const lean = (noise(i * 3.1, 4) - 0.5) * 0.05;
      const top = high + (noise(i * 1.7, 9) - 0.5) * 0.12;
      kit.bar("shiny", [px, -0.15, pz], [px + lean, top, pz - lean], i % 5 ? 0.013 : 0.021, BAMBOO, 6);
    };
    let i = 0;
    for (let pz = -z; pz <= z + 0.01; pz += APART) for (const s of [-1, 1]) post(s * x, pz, i++);
    for (let px = -x + APART; px < x - 0.05; px += APART) for (const s of [-1, 1]) post(px, s * z, i++);
    for (const y of [0.24, 0.58]) {
      for (const s of [-1, 1]) {
        kit.bar("shiny", [s * (x + 0.02), y, -z - 0.05], [s * (x + 0.02), y, z + 0.05], 0.015, BAMBOO, 6);
        kit.bar("shiny", [-x - 0.05, y + 0.02, s * (z + 0.02)], [x + 0.05, y + 0.02, s * (z + 0.02)], 0.015, BAMBOO, 6);
      }
    }
    // the board with his name stands at his head
    for (const s of [-1, 1]) kit.box("wood", [0.05, 0.95, 0.03], [s * 0.2, 0.42, -MOUND.z - 0.14], "#5d4127");
    kit.box("wood", [0.62, 0.32, 0.025], [0, 0.78, -MOUND.z - 0.115], "#6b4a2c");
    const words = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.28), new THREE.MeshStandardMaterial({ map: board(), roughness: 0.9 }));
    words.position.set(0, 0.78, -MOUND.z - 0.1);
    this.gamcha = hung();
    this.root.add(kit.build(surfaces), mound(), words, this.gamcha);
    this.root.traverse((o) => {
      o.castShadow = o.receiveShadow = true;
    });
    this.root.userData.moves = true;
    this.root.visible = this.gamcha.visible = false;
  }

  dispose(): void {
    freeMemory(this.root);
  }
}

/** A long heap of fresh earth with some clods. */
function mound(): THREE.Mesh {
  const shape = new THREE.PlaneGeometry(MOUND.x * 2.7, MOUND.z * 2.4, 54, 96).rotateX(-Math.PI / 2);
  const { position } = shape.attributes;
  for (let i = 0; i < position.count; i++) {
    const [x, z] = [position.getX(i), position.getZ(i)];
    const far = Math.hypot(x / MOUND.x, Math.sign(z) * Math.max(0, Math.abs(z) - MOUND.z + MOUND.x) / MOUND.x);
    const rough = (noise(x * 9, z * 9) - 0.5) * 0.05 + (noise(x * 31, z * 31) - 0.5) * 0.028;
    const high = MOUND.high * (0.5 + 0.5 * Math.cos(Math.min(1, far / 1.12) * Math.PI)) ** 0.75;
    position.setY(i, far > 1.22 ? -0.05 : high + rough * Math.min(1, (1.22 - far) * 4) - 0.012);
  }
  shape.computeVertexNormals();
  const map = picture(256, 512, "#6a4c31", (c) => {
    const data = c.getImageData(0, 0, 256, 512);
    for (let i = 0; i < data.data.length; i += 4) {
      const [x, y] = [(i / 4) % 256, Math.floor(i / 1024)];
      const v = (noise(x * 0.05, y * 0.05) - 0.5) * 46 + (noise(x * 0.6, y * 0.6) - 0.5) * 50;
      for (let k = 0; k < 3; k++) data.data[i + k] += v * (1 - k * 0.12);
    }
    c.putImageData(data, 0, 0);
  });
  return new THREE.Mesh(shape, new THREE.MeshStandardMaterial({ map, roughness: 1 }));
}

function board(): THREE.CanvasTexture {
  return picture(580, 280, "#d9cba8", (c) => {
    c.fillStyle = "#2a2018";
    c.textAlign = "center";
    c.font = '700 132px "Hind Siliguri", sans-serif';
    c.fillText("রাজু", 290, 150);
    c.font = '600 48px "Hind Siliguri", sans-serif';
    c.fillText("ভালোপুর", 290, 232);
  });
}

/** The gamcha of Kalu, laid over the upper bar at the side of the fence. */
function hung(): THREE.Mesh {
  const { long, wide } = GAMCHA;
  const shape = new THREE.PlaneGeometry(long, wide, 40, 14);
  const { position } = shape.attributes;
  for (let i = 0; i < position.count; i++) {
    const [s, w] = [position.getX(i), position.getY(i)];
    const down = Math.max(0, Math.abs(s) - 0.03);
    const fold = Math.sin(w * 34) * 0.014 * Math.min(1, down * 6);
    position.setXYZ(i, Math.sign(s) * (Math.min(Math.abs(s), 0.03) + down * 0.05) + fold, 0.612 - down + Math.abs(w) * 0.03, w * (1 - down * 0.22));
  }
  shape.computeVertexNormals();
  const cloth = new THREE.Mesh(shape, new THREE.MeshStandardMaterial({ map: checks(), side: THREE.DoubleSide, roughness: 0.85 }));
  cloth.position.set(FENCE.x + 0.02, 0, GAMCHA.at);
  return cloth;
}
