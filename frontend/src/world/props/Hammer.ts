import * as THREE from "three";
import { freeMemory } from "../../engine/freeMemory";
import { Kit, type Look } from "../bazaar/Kit";

/** From the hand to the iron head, in metres. */
export const HANDLE = 0.23;

/** A carpenter's hammer. The origin is in the hand, the handle points along +z, it strikes towards -y. */
export class Hammer {
  readonly root = new THREE.Group();

  constructor(surfaces: Record<Look, THREE.Material>) {
    const kit = new Kit();
    kit.bar("wood", [0, 0, -0.06], [0, 0, HANDLE], 0.0125, "#a9814f", 12);
    kit.bar("metal", [0, -0.05, HANDLE], [0, 0.022, HANDLE], 0.0135, "#565b61", 16);
    kit.bar("metal", [0, -0.062, HANDLE], [0, -0.048, HANDLE], 0.0165, "#7b8087", 16);
    kit.box("metal", [0.02, 0.05, 0.013], [0, 0.043, HANDLE], "#565b61");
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
/** So deep below the hand the face of the hammer is when the handle lies level. */
export const FACE = 0.062;
