import * as THREE from "three";
import type { Obstacle } from "../../engine/Collision";
import type { Look } from "../bazaar/Kit";
import { FlatVan } from "../bazaar/vehicles";

/** A flat van of the village that carries something. It drives towards its +Z. */
export abstract class CargoVan implements Obstacle {
  readonly body: FlatVan;
  readonly place: THREE.Object3D;
  readonly boxes: THREE.Box3[] = [];
  /** Nobody walks through it; false while somebody drives it, who is not in his own way. */
  solid = true;
  private readonly tmp = new THREE.Vector3();

  protected constructor(surfaces: Record<Look, THREE.Material>, seed: number) {
    this.body = new FlatVan(surfaces, seed);
    this.place = this.root;
  }

  /** Everything is on it now. */
  protected finished(): void {
    this.root.traverse((o) => {
      o.castShadow = true;
    });
    this.root.userData.moves = true;
    this.root.visible = false;
  }

  get root(): THREE.Group {
    return this.body.root;
  }

  /** It stands there. */
  stand(x: number, y: number, z: number, turned: number): void {
    this.root.position.set(x, y, z);
    this.root.rotation.set(0, turned, 0);
    this.root.updateMatrixWorld(true);
  }

  pushOut(position: THREE.Vector3, radius: number): void {
    const { root, tmp } = this;
    if (!this.solid || !root.visible) return;
    if (Math.abs(position.x - root.position.x) > 4 || Math.abs(position.z - root.position.z) > 4) return;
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
