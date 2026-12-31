import * as THREE from "three";
import { freeMemory } from "../../engine/freeMemory";
import { noise } from "../layout";
import { Kit, type Look } from "../bazaar/Kit";

/** The wooden cot: its length, half the way between its two poles, and how far the poles reach beyond it. */
export const BIER = { long: 2.06, half: 0.36, poles: 0.62, thick: 0.03 };
const WOOD = "#6d4a2a";
/** The cloth lies over an arch, so that one only sees the cloth. */
const CLOTH = { long: 1.98, high: 0.31, hangs: 0.13, color: "#23563a" };

/** Four men carry a dead friend on their shoulders. The origin is the middle, at the height of the poles; it goes to +Z. */
export class Bier {
  readonly root = new THREE.Group();

  constructor(surfaces: Record<Look, THREE.Material>) {
    const kit = new Kit();
    const { long, half, poles, thick } = BIER;
    for (const s of [-1, 1]) {
      const end = long / 2 + poles;
      kit.bar("wood", [s * half, 0, -end], [s * half, 0, end], thick, WOOD);
      for (const z of [-long / 2, long / 2]) kit.box("wood", [0.05, 0.42, 0.05], [s * (half - 0.03), -0.13, z], WOOD);
    }
    for (let z = -long / 2; z <= long / 2 + 0.01; z += long / 7) kit.box("wood", [half * 2, 0.03, 0.06], [0, -0.01, z], WOOD);
    const cloth = new THREE.Mesh(arch(), new THREE.MeshStandardMaterial({ color: CLOTH.color, roughness: 0.92, side: THREE.DoubleSide }));
    this.root.add(kit.build(surfaces), cloth);
    this.root.traverse((o) => {
      o.castShadow = o.receiveShadow = true;
    });
    this.root.userData.moves = true;
    this.root.visible = false;
  }

  dispose(): void {
    freeMemory(this.root);
  }
}

/** Cotton over an arch: it falls down at both sides and at both ends, with some folds. */
function arch(): THREE.BufferGeometry {
  const [across, along] = [44, 72];
  const shape = new THREE.PlaneGeometry(1, 1, across, along);
  const { position } = shape.attributes;
  for (let i = 0; i < position.count; i++) {
    const [u, v] = [position.getX(i) * 2, position.getY(i) * 2];
    // the outer part of the cloth hangs down over the edge
    const side = Math.min(1, Math.abs(u) / 0.78);
    const end = Math.min(1, Math.abs(v) / 0.9);
    const over = Math.max(0, (Math.abs(u) - 0.78) / 0.22, (Math.abs(v) - 0.9) / 0.1);
    const high = CLOTH.high * Math.sqrt(Math.max(0, 1 - side ** 2.4)) * Math.sqrt(Math.max(0, 1 - end ** 7));
    const fold = Math.sin(v * 21 + noise(v * 3, 2) * 5) * 0.008 + (noise(u * 4 + 9, v * 7) - 0.5) * 0.022;
    const hem = over * (0.012 * Math.sin(v * 34 + u * 26) + 0.01);
    position.setXYZ(
      i,
      Math.sign(u) * (side * (BIER.half + 0.035) + hem) + fold * 0.4,
      0.045 + high + fold * (1 - over) - over * CLOTH.hangs,
      Math.sign(v) * (end * CLOTH.long * 0.5 + (Math.abs(v) > 0.9 ? hem : 0)),
    );
  }
  shape.computeVertexNormals();
  return shape;
}
