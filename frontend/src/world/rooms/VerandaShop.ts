import * as THREE from "three";
import type { CollisionWorld } from "../../engine/Collision";
import { LitRoom, type RoomSpec } from "./LitRoom";

/** The floor lies higher than the street. */
const FLOOR = 0.14;
/** Edges of the concrete base. */
const BASE = { x0: -3.58, x1: 3.64, z0: -5.12, z1: 2.08 };
/** Somebody who steps up does so over this distance; on the ramp over more. */
const STEP = 0.16;
const RAMP = { x0: 0, x1: 1.25, long: 0.48 };

/** Adds a solid box, measured from the shop: x from, x to, z from, z to, top, bottom. */
type AddBox = ReturnType<LitRoom["solid"]>;

/** The files of a shop and the parts of it that no sunbeam reaches. */
export function verandaSpec(file: string, indoors: RegExp): RoomSpec {
  return {
    file,
    low: new THREE.Vector3(-3.14, -0.05, -4.8),
    high: new THREE.Vector3(3.14, 3.14, -0.2),
    tube: new THREE.Vector3(0.55, 2.775, -2.1),
    tubeHalf: new THREE.Vector3(0.6, 0, 0),
    door: new THREE.Vector3(-0.8, 0.9, 2.25),
    gain: 2,
    roof: { x: [3.3, 4], z: [1.7, 2.7] },
    dim: { x: [3.1, 3.4], z: [-1.2, 0.7], more: 1.9 },
    indoors,
    mirrorX: -3.058,
    mirrorSize: [320, 448],
    mirrorSeen: { x: 3.2, z: [-4.8, 0.4] },
  };
}

/**
 * A house of the bazaar with three doorways, a veranda in front and a long counter
 * inside. The clothes shop and the shoe shop are built like this.
 */
export abstract class VerandaShop extends LitRoom {
  /** Where the hero steps to buy something: in front of the counter. */
  static readonly MARK = new THREE.Vector3(0.05, 0, -1.55);
  /** He stands here while he tries things on. */
  static readonly FITTING = new THREE.Vector3(-0.1, 0, -1.95);
  /** The place of the owner, behind the counter. */
  static readonly OWNER = new THREE.Vector3(0.95, 0, -3.68);

  /** Puts the shop into the bazaar, at this point of the main road. */
  standAt(x: number): void {
    this.root.position.set(x, FLOOR, 0);
    this.root.updateMatrixWorld(true);
  }

  /** A point of the shop, in the village. */
  place(point: THREE.Vector3): THREE.Vector3 {
    return this.root.localToWorld(point.clone());
  }

  /** Height of the floor and of the step in front of it; 0 in the street. */
  ground(x: number, z: number): number {
    const p = { x: x - this.root.position.x, z: z - this.root.position.z };
    const onRamp = p.z > 0 && p.x > RAMP.x0 && p.x < RAMP.x1;
    const away = Math.max(
      Math.max(BASE.x0 - p.x, p.x - BASE.x1, BASE.z0 - p.z) / STEP,
      (p.z - BASE.z1) / (onRamp ? RAMP.long : STEP),
    );
    return FLOOR * THREE.MathUtils.clamp(1 - away, 0, 1);
  }

  addWalls(world: CollisionWorld): void {
    const { x, z } = this.root.position;
    const box = this.solid(world);
    // front wall between the three openings, and over them
    for (const [a, b] of [
      [-3.38, -2.75],
      [-1.2, -0.8],
      [0.9, 1.3],
      [2.75, 3.38],
    ])
      box(a, b, -0.22, 0.05, 4);
    box(-3.38, 3.38, -0.22, 0.02, 4, 2.25);
    // door leaves that stand open
    for (const a of [-2.83, -1.12, -0.88, 0.98, 1.22, 2.83])
      box(a - 0.06, a + 0.06, 0.05, 0.5, 2.3);
    box(-3.4, -3.1, -4.97, 0, 4);
    box(3.1, 3.4, -4.97, 0, 4);
    box(-3.4, 3.4, -5, -4.17, 4); // shelves and back wall
    box(-3.4, 3.4, -5, -0.2, 4, 3.1); // ceiling
    box(-3.85, 3.85, -5.4, 0.5, 4.9, 3.78); // roof
    box(-0.97, 3.1, -3.26, -2.5, 0.95); // counter
    box(-1.4, -0.95, -4.2, -3.2, 1); // the way behind the counter
    // the tin over the veranda slopes down to the street
    for (let i = 0; i < 5; i++) {
      const low = 2.72 - (i + 1) * 0.1;
      box(-3.62, 3.75, i * 0.42, (i + 1) * 0.42, low + 0.18, low);
    }
    box(-2.98, -0.98, 1.04, 1.4, 0.48); // bench
    for (const post of [-3.12, -0.98, 1.18, 3.32])
      world.addPost(x + post, z + 1.78, 0.08);
    this.furnish(box);
  }

  /** The things that only this shop has. */
  protected abstract furnish(box: AddBox): void;
}
