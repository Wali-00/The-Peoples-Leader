import * as THREE from "three";
import { freeMemory } from "../../engine/freeMemory";
import { Kit, type Look } from "../bazaar/Kit";

/** An old phone with buttons, as everybody has in the village. Its screen looks along +z. */
export class Phone {
  readonly root = new THREE.Group();

  constructor(surfaces: Record<Look, THREE.Material>) {
    const kit = new Kit();
    kit.box("paint", [0.046, 0.108, 0.014], [0, 0, 0], "#23262b");
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(0.036, 0.032), new THREE.MeshBasicMaterial({ color: "#a8d6e8" }));
    glow.position.set(0, 0.025, 0.0075);
    this.root.add(kit.build(surfaces), glow);
    this.root.visible = false;
  }

  dispose(): void {
    freeMemory(this.root);
  }
}
