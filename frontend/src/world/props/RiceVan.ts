import * as THREE from "three";
import type { Obstacle } from "../../engine/Collision";
import type { Look } from "../bazaar/Kit";
import { FlatVan, PLATFORM } from "../bazaar/vehicles";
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

/** The flat van with rice that belongs to the village. It drives towards its +Z. */
export class RiceVan implements Obstacle {
  readonly body: FlatVan;
  readonly place: THREE.Object3D;
  readonly boxes: THREE.Box3[] = [];
  private readonly load: THREE.InstancedMesh;
  private readonly tmp = new THREE.Vector3();

  constructor(surfaces: Record<Look, THREE.Material>, bag: THREE.BufferGeometry, cloth: THREE.Material) {
    this.body = new FlatVan(surfaces, 5);
    this.load = bagPile(bag, cloth, LOAD);
    this.root.add(this.load);
    this.root.traverse((o) => {
      o.castShadow = true;
    });
    this.root.userData.moves = true;
    this.root.visible = false;
    this.place = this.root;
  }

  get root(): THREE.Group {
    return this.body.root;
  }

  set loaded(on: boolean) {
    this.load.visible = on;
  }

  /** It stands there. */
  stand(x: number, y: number, z: number, turned: number): void {
    this.root.position.set(x, y, z);
    this.root.rotation.set(0, turned, 0);
    this.root.updateMatrixWorld(true);
  }

  pushOut(position: THREE.Vector3, radius: number): void {
    const { root, tmp } = this;
    if (!root.visible || Math.abs(position.x - root.position.x) > 4 || Math.abs(position.z - root.position.z) > 4) return;
    const p = root.worldToLocal(tmp.copy(position));
    const x = 0.62 + radius - Math.abs(p.x);
    const z = p.z > 0 ? 1.9 + radius - p.z : 1.36 + radius + p.z;
    if (x <= 0 || z <= 0) return;
    if (x < z) p.x += (p.x < 0 ? -1 : 1) * x;
    else p.z += (p.z < 0 ? -1 : 1) * z;
    root.localToWorld(p);
    position.x = p.x;
    position.z = p.z;
  }
}
