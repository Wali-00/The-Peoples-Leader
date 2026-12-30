import * as THREE from "three";
import { freeMemory } from "../../engine/freeMemory";
import type { Character } from "../../entities/Character";
import { axes } from "../../game/missions/body";

const LONG = 1.18;

/** Something long in an old jute cloth; everybody can guess what it is. */
export class WrappedRifle {
  readonly root = new THREE.Group();
  holder: Character | null = null;

  constructor() {
    // thin at the upper end, thick at the lower one, and bound with string
    const line = [[0.03, 0], [0.062, 0.02], [0.066, 0.2], [0.05, 0.36], [0.044, 0.55], [0.03, 0.72], [0.024, 1.1], [0.03, 1.15], [0.008, LONG]];
    const cloth = new THREE.LatheGeometry(line.map(([r, y]) => new THREE.Vector2(r, y)), 18);
    const p = cloth.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const fold = 1 + Math.sin(p.getY(i) * 46 + Math.atan2(p.getZ(i), p.getX(i)) * 2) * 0.07;
      p.setX(i, p.getX(i) * fold * 0.72);
      p.setZ(i, p.getZ(i) * fold);
    }
    cloth.computeVertexNormals();
    const jute = new THREE.MeshStandardMaterial({ color: "#7d6b4a", roughness: 1, side: THREE.DoubleSide });
    const string = new THREE.MeshStandardMaterial({ color: "#3a2c1c", roughness: 1 });
    this.root.add(new THREE.Mesh(cloth, jute));
    for (const [y, r] of [[0.3, 0.055], [0.62, 0.04], [0.98, 0.028]]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.005, 6, 20), string);
      ring.rotation.x = Math.PI / 2;
      ring.scale.x = 0.8;
      ring.position.y = y;
      this.root.add(ring);
    }
    this.root.traverse((o) => {
      o.castShadow = true;
    });
    this.root.visible = false;
  }

  /** After the animations: it stands on the ground beside him, and his hand holds it. */
  finish(): void {
    const { holder, root } = this;
    root.visible = holder !== null;
    if (!holder) return;
    const { ahead, right } = axes(holder.root.rotation.y);
    root.position.copy(holder.root.position).addScaledVector(right, 0.34).addScaledVector(ahead, 0.16);
    root.rotation.set(0, holder.root.rotation.y, 0);
    const wrist = root.position.clone().addScaledVector(ahead, -0.075).addScaledVector(right, 0.02);
    wrist.y += 0.93;
    holder.pose.reach("Right", wrist, right.clone().multiplyScalar(0.7).addScaledVector(ahead, -0.5).setY(-0.5).normalize(), 1);
    holder.pose.aimHand("Right", { fingers: ahead, palm: right.clone().negate() }, 1);
    holder.pose.curlFingers("Right", 0.85, 1);
  }

  dispose(): void {
    freeMemory(this.root);
  }
}
