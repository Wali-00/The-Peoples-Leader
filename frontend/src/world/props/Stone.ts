import * as THREE from "three";
import { freeMemory } from "../../engine/freeMemory";

/** Seconds that it is in the air, and how high it flies. */
const FLIES = 0.85;
const HIGH = 1.6;
const RADIUS = 0.045;

/** A stone that somebody throws. It lands on the ground, rolls a little and stays there. */
export class Stone {
  readonly root: THREE.Mesh;
  private readonly from = new THREE.Vector3();
  private readonly to = new THREE.Vector3();
  private time = Infinity;

  constructor() {
    const shape = new THREE.IcosahedronGeometry(RADIUS, 1);
    const p = shape.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const k = 0.85 + 0.3 * Math.abs(Math.sin(p.getX(i) * 91 + p.getY(i) * 57 + p.getZ(i) * 33));
      p.setXYZ(i, p.getX(i) * k * 1.25, p.getY(i) * k * 0.8, p.getZ(i) * k);
    }
    shape.computeVertexNormals();
    this.root = new THREE.Mesh(shape, new THREE.MeshStandardMaterial({ color: "#8b8174", roughness: 0.95 }));
    this.root.castShadow = true;
    this.root.visible = false;
    this.root.userData.moves = true;
  }

  /** It leaves a hand here, and comes down on the ground there. */
  fly(from: THREE.Vector3, to: THREE.Vector3): void {
    this.from.copy(from);
    this.to.copy(to).y += RADIUS * 0.7;
    this.time = 0;
    this.root.visible = true;
  }

  hide(): void {
    this.root.visible = false;
    this.time = Infinity;
  }

  /** Every frame. True in the moment when it hits the ground. */
  update(dt: number): boolean {
    if (this.time === Infinity) return false;
    const before = this.time;
    this.time += dt;
    const { root, from, to } = this;
    const k = this.time / FLIES;
    if (k < 1) {
      root.position.lerpVectors(from, to, k);
      root.position.y += 4 * HIGH * k * (1 - k);
      root.rotation.set(k * 11, k * 7, 0);
      return false;
    }
    // it jumps once more and rolls out
    const rolls = Math.min(1, (this.time - FLIES) / 0.6);
    root.position.copy(to);
    const far = 0.55 * (1 - (1 - rolls) ** 2);
    const way = Math.hypot(to.x - from.x, to.z - from.z) || 1;
    root.position.x += ((to.x - from.x) / way) * far;
    root.position.z += ((to.z - from.z) / way) * far;
    root.position.y += Math.abs(Math.sin(rolls * Math.PI * 1.5)) * 0.12 * (1 - rolls);
    if (rolls === 1) this.time = Infinity;
    return before < FLIES;
  }

  dispose(): void {
    freeMemory(this.root);
  }
}
