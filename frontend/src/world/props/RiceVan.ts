import type * as THREE from "three";
import type { Look } from "../bazaar/Kit";
import { PLATFORM } from "../bazaar/vehicles";
import { CargoVan } from "./CargoVan";
import { type BagPlace, bagPile } from "./riceBags";

const { high, middle, long } = PLATFORM;
/** Six bags lie on it in three layers; the front edge stays free for somebody who sits there. */
const LOAD: BagPlace[] = [0, 1, 2, 3, 4, 5].map((i) => ({
  at: [Math.sin(i * 2.3) * 0.03, high + Math.floor(i / 2) * 0.195, middle - long / 2 + 0.24 + (i % 2) * 0.45],
  turn: Math.PI / 2 + Math.sin(i * 1.7) * 0.05,
  lies: true,
}));

/** Somebody sits in front beside the driver, on the right edge; his legs hang down there. */
export const FRONT_SEAT = { x: -0.42, y: high, z: middle + long / 2 - 0.27 };

/** The flat van with rice that belongs to the village. */
export class RiceVan extends CargoVan {
  private readonly load: THREE.InstancedMesh;

  constructor(surfaces: Record<Look, THREE.Material>, bag: THREE.BufferGeometry, cloth: THREE.Material) {
    super(surfaces, 5);
    this.load = bagPile(bag, cloth, LOAD);
    this.root.add(this.load);
    this.finished();
  }

  /** Heavy bags and people on its edges do not swing. */
  sway(): void {}

  set loaded(on: boolean) {
    this.load.visible = on;
  }
}
