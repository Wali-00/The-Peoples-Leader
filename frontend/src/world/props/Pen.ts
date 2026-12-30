import * as THREE from "three";
import { freeMemory } from "../../engine/freeMemory";
import { Kit, type Look } from "../bazaar/Kit";

/** The old fountain pen of the professor. Its middle is the origin, and its tip points along -y. */
export class Pen {
  readonly root = new THREE.Group();

  constructor(surfaces: Record<Look, THREE.Material>) {
    const kit = new Kit();
    kit.bar("shiny", [0, -0.062, 0], [0, 0.012, 0], 0.0058, "#1d2a44", 16);
    kit.bar("shiny", [0, 0.012, 0], [0, 0.072, 0], 0.0068, "#1d2a44", 16);
    kit.bar("metal", [0, 0.009, 0], [0, 0.0135, 0], 0.0072, "#c9a24e", 16);
    kit.bar("metal", [0, 0.07, 0], [0, 0.0745, 0], 0.007, "#c9a24e", 16);
    kit.box("metal", [0.0026, 0.044, 0.0022], [0, 0.048, 0.0078], "#c9a24e");
    kit.bar("metal", [0, -0.076, 0], [0, -0.062, 0], 0.0026, "#c9a24e", 10);
    this.root.add(kit.build(surfaces));
    this.root.traverse((o) => {
      o.castShadow = true;
    });
    this.root.userData.moves = true;
    this.root.visible = false;
  }

  dispose(): void {
    freeMemory(this.root);
  }
}
