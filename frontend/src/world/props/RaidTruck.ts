import * as THREE from "three";
import { freeMemory } from "../../engine/freeMemory";
import type { Look } from "../bazaar/Kit";
import { PoliceTruck } from "../bazaar/vehicles";
import type { Point } from "../valopur/plan";

/** Metres per second in a second. */
const BRAKES = 3.4;

/** The pickup of the police comes to the old house by day: without the lamps that light a street at night. */
export class RaidTruck {
  readonly root: THREE.Group;
  private readonly truck: PoliceTruck;
  private readonly ground: (x: number, z: number) => number;
  private readonly goal = new THREE.Vector3();
  private readonly way = new THREE.Vector3();
  /** Metres that are still before it. */
  private left = 0;
  private driven = 0;
  private time = 0;

  static async load(surfaces: Record<Look, THREE.Material>, ground: (x: number, z: number) => number): Promise<RaidTruck> {
    return new RaidTruck(await PoliceTruck.load(surfaces), ground);
  }

  private constructor(truck: PoliceTruck, ground: (x: number, z: number) => number) {
    this.truck = truck;
    this.root = truck.root;
    this.ground = ground;
    this.root.rotation.order = "YXZ";
    // each lamp more would make every picture of the village slower
    for (const one of [...this.root.children]) if (one instanceof THREE.Light) this.root.remove(one);
    this.root.userData.moves = true;
    this.root.visible = false;
  }

  /** It comes this way and stops at the end of it. */
  come(from: Point, to: Point): void {
    this.root.visible = true;
    this.goal.set(to[0], 0, to[1]);
    this.way.set(to[0] - from[0], 0, to[1] - from[1]);
    this.left = this.way.length();
    this.way.normalize();
    this.root.rotation.y = Math.atan2(this.way.x, this.way.z);
    this.update(0);
  }

  get stands(): boolean {
    return this.left < 0.02;
  }

  update(dt: number): void {
    if (!this.root.visible) return;
    this.time += dt;
    const goes = Math.min(this.left, Math.min(8, Math.sqrt(2 * BRAKES * this.left)) * dt);
    this.left -= goes;
    this.driven += goes;
    const { position } = this.root;
    position.copy(this.goal).addScaledVector(this.way, -this.left);
    const height = (ahead: number) => this.ground(position.x + this.way.x * ahead, position.z + this.way.z * ahead);
    const [front, back] = [height(1.5), height(-1.5)];
    position.y = (front + back) / 2 - 0.03;
    this.root.rotation.x = -Math.atan2(front - back, 3);
    this.truck.update(this.time, this.driven);
  }

  dispose(): void {
    freeMemory(this.root);
  }
}
