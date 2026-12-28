import * as THREE from "three";
import { freeMemory } from "../../engine/freeMemory";
import { Kit, type Look } from "../bazaar/Kit";

/** Pliers with red handles. The origin is where the hand holds them; the jaws point along +z. */
export class Pliers {
  readonly root = new THREE.Group();

  constructor(surfaces: Record<Look, THREE.Material>) {
    const kit = new Kit();
    for (const s of [-1, 1]) {
      kit.tube("paint", [[s * 0.022, 0, -0.06], [s * 0.026, 0, -0.01], [s * 0.012, 0, 0.04], [s * 0.003, 0, 0.06]], 0.0065, "#a8201a", 8, 18);
      kit.box("metal", [0.012, 0.012, 0.05], [s * 0.0075, 0, 0.09], "#74787c", [0, s * -0.06, 0]);
    }
    kit.bar("metal", [0, -0.009, 0.064], [0, 0.009, 0.064], 0.011, "#5d6266", 12);
    this.root.add(kit.build(surfaces));
    this.root.userData.moves = true;
    this.root.visible = false;
  }

  dispose(): void {
    freeMemory(this.root);
  }
}
