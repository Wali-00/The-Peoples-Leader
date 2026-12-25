import * as THREE from "three";
import type { CollisionWorld } from "../../engine/Collision";
import { LitRoom, type RoomSpec } from "../rooms/LitRoom";

/** The room, seen from inside: the front wall stands at z = 0, the street is at +z. */
const LOW = new THREE.Vector3(-2.4, 0, -5.35);
const HIGH = new THREE.Vector3(2.4, 3, -0.12);

const SPEC: RoomSpec = {
  file: "salon",
  low: new THREE.Vector3(-2.44, -1, -5.4),
  high: new THREE.Vector3(2.44, 3.6, -0.1),
  tube: new THREE.Vector3(-0.95, 2.76, -2.95),
  tubeHalf: new THREE.Vector3(0, 0, 0.6),
  door: new THREE.Vector3(-1.9, -0.3, 2.1),
  gain: 2,
  roof: { x: [2.7, 3.6], z: [1.6, 3] },
  dim: { x: [2.4, 2.8], z: [-1.3, 0.7], more: 1.9 },
  indoors: /lamp|fan|glass/,
  mirrorX: LOW.x + 0.031,
  mirrorSize: [960, 540],
  mirrorSeen: { x: 4, z: [-7, 5] },
};

/** The barber's shop "ভালো মানুষের হেয়ার কাটিং", outside and inside. */
export class Salon extends LitRoom {
  static async load(): Promise<Salon> {
    return new Salon(SPEC, await LitRoom.fetch(SPEC.file));
  }

  protected override special(
    name: string,
    material: THREE.MeshStandardMaterial,
  ): void {
    if (name === "tin") material.defines = { ...material.defines, TIN: "" };
    if (name === "wall") material.color.setRGB(1.75, 1.34, 1.32); // faded mint
  }

  /** Where the hero steps to be served: the open floor beside the chairs. */
  static readonly MARK = new THREE.Vector3(0.45, 0, -2.75);
  /** The big chair in front of the large mirror; who sits in it looks along -X. */
  static readonly CHAIR = new THREE.Vector3(-1.4, 0, -3.42);

  /** Walls and heavy things stop people. */
  addWalls(world: CollisionWorld): void {
    const { x, z } = this.root.position;
    const box = this.solid(world);
    box(-2.6, -1.9, -0.12, 0.05); // front wall, beside the open door
    box(-0.3, 2.6, -0.12, 0.05);
    box(-2.6, LOW.x, LOW.z, 0);
    box(HIGH.x, 2.6, LOW.z, 0);
    box(-2.6, 2.6, -5.6, LOW.z);
    box(LOW.x, -1.95, -4.4, -0.5, 0.9); // counter
    for (const chair of [-1.62, Salon.CHAIR.z])
      box(LOW.x, -0.99, chair - 0.33, chair + 0.33, 1.4);
    box(-1.9, -0.3, -0.12, 0.05, 3, 2.1); // over the door
    box(-2.6, 2.6, -5.6, 0, 3.4, 2.75); // roof
    box(1.95, HIGH.x, -3.9, -1.2, 0.6); // bench
    // the tin over the veranda slopes down to the street
    for (let i = 0; i < 5; i++) {
      const low = 2.76 - (i + 1) * 0.104;
      box(-2.75, 3.2, i * 0.41, (i + 1) * 0.41, low + 0.16, low);
    }
    box(0.75, 2.5, 0.73, 1.11, 0.5); // bench outside
    box(2.98, 3.06, 0.08, 1.85, 1); // bamboo fence
    for (const post of [-2.38, 0.42, 2.88])
      world.addPost(x + post, z + 1.87, 0.06);
  }
}
