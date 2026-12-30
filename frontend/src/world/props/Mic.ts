import * as THREE from "three";
import { freeMemory } from "../../engine/freeMemory";
import { Kit, type Look } from "../bazaar/Kit";

/** A microphone on its handle. A hand holds it at its origin, and one speaks into its upper end (+Y). */
export class Mic {
  readonly root = new THREE.Group();

  constructor(surfaces: Record<Look, THREE.Material>) {
    const kit = new Kit();
    kit.add("shiny", new THREE.CylinderGeometry(0.016, 0.012, 0.15, 14), { at: [0, 0, 0], color: "#25282c" });
    kit.add("metal", new THREE.CylinderGeometry(0.021, 0.017, 0.02, 14), { at: [0, 0.082, 0], color: "#9da2a6" });
    kit.add("metal", new THREE.SphereGeometry(0.024, 16, 12), { at: [0, 0.105, 0], color: "#6f7478" });
    this.root.add(kit.build(surfaces));
    this.root.visible = false;
    this.root.userData.moves = true;
    this.root.traverse((o) => {
      o.castShadow = true;
    });
  }

  dispose(): void {
    freeMemory(this.root);
  }
}
