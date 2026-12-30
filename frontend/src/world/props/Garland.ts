import * as THREE from "three";
import { freeMemory } from "../../engine/freeMemory";
import type { Character } from "../../entities/Character";
import { axes } from "../../game/missions/body";

const FLOWERS = 58;
/** So far it hangs down on his chest. */
const HANGS = 0.44;

/** A garland of marigolds that somebody wears round his neck. */
export class Garland {
  readonly root: THREE.InstancedMesh;
  private readonly at = new THREE.Object3D();

  constructor() {
    // every flower is a ball with many small petals
    const flower = new THREE.IcosahedronGeometry(0.024, 3);
    const p = flower.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const ruffle = Math.sin(v.x * 420) * Math.sin(v.y * 460) * Math.sin(v.z * 440);
      v.multiplyScalar(1 + ruffle * 0.2);
      p.setXYZ(i, v.x, v.y * 0.82, v.z);
    }
    flower.computeVertexNormals();
    this.root = new THREE.InstancedMesh(flower, new THREE.MeshStandardMaterial({ roughness: 0.85 }), FLOWERS);
    const [orange, yellow] = [new THREE.Color("#e8780c"), new THREE.Color("#f0b412")];
    for (let i = 0; i < FLOWERS; i++) this.root.setColorAt(i, i % 7 === 3 ? yellow : orange);
    this.root.castShadow = true;
    this.root.frustumCulled = false;
    this.root.visible = false;
    this.root.userData.moves = true;
  }

  /** After the animations: it lies on his shoulders and his chest. */
  wear(who: Character): void {
    const { at, root } = this;
    root.visible = true;
    const { ahead, right } = axes(who.root.rotation.y);
    const neck = who.pose.worldPosition("Neck", new THREE.Vector3());
    for (let i = 0; i < FLOWERS; i++) {
      const turn = (i / FLOWERS) * Math.PI * 2;
      // 0 = behind his neck, PI = the lowest point on his chest
      const front = (1 - Math.cos(turn)) / 2;
      const low = Math.max(0, front - 0.3) / 0.7;
      const side = Math.sin(turn) * (0.098 + 0.03 * Math.sin(front * Math.PI));
      const out = -0.075 + 0.2 * Math.min(1, front * 1.7) + 0.028 * low;
      at.position.copy(neck).addScaledVector(right, side).addScaledVector(ahead, out);
      at.position.y += 0.045 - HANGS * low ** 1.25 - 0.02 * front;
      at.rotation.set(i * 1.3, i * 2.1, i * 0.7);
      at.updateMatrix();
      root.setMatrixAt(i, at.matrix);
    }
    root.instanceMatrix.needsUpdate = true;
  }

  hide(): void {
    this.root.visible = false;
  }

  dispose(): void {
    freeMemory(this.root);
  }
}
