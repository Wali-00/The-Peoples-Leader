import * as THREE from "three";
import type { CollisionWorld } from "../../engine/Collision";
import { freeMemory } from "../../engine/freeMemory";
import { Kit, type Look } from "../bazaar/Kit";
import { Hull, build } from "../valopur/Boats";
import { Lantern } from "./Lantern";

/** Metres from one end to the other. */
export const LENGTH = 6;
/** The boards one sits on are so high above the water line, and the feet stand here. */
const THWART = 0.4;
const FLOOR = 0.055;
/** Along the boat, bow = +z: the bench of the one who rows, and the other benches. */
const BENCHES = [-1.95, -0.35, 0.78, 1.72];
/** Half the width of the hull there. */
const half = (z: number) => LENGTH * 0.105 * (1 - Math.min(1, Math.abs(z) / (LENGTH / 2)) ** 2.6);
/** It lies so much higher in the water than the painted line, and lower with every guest. */
const LIFT = 0.085;
const HEAVY = 0.018;
/** The lantern hangs from a pole at the bow. */
const LAMP = new THREE.Vector3(0.1, 1.32, 2.34);
/** From the hand at its end to the tip of the blade. */
export const PADDLE = 1.72;

/** Somebody's place on a bench, as the boat sees it. */
export type Seat = [x: number, z: number];
export const HELM: Seat = [0, BENCHES[0]];
/** First those in the middle; the last place is for one too many. */
export const PLACES: Seat[] = [
  [0.29, BENCHES[2]],
  [-0.29, BENCHES[2]],
  [0, BENCHES[3]],
  [0, BENCHES[1]],
];

/** The boat of the old boatman, which Shanto rows through the flood, with a paddle and a lantern. */
export class RescueBoat {
  readonly root = new THREE.Group();
  readonly paddle: THREE.Group;
  readonly lantern: Lantern;
  /** While he rows it, it must not push itself away. */
  solid = true;
  /** People in it besides Shanto. */
  guests = 0;
  /** 0 = whole, 1 = full of water and going down. */
  sinks = 0;
  private readonly slope = { pitch: 0, roll: 0 };
  private time = 0;

  constructor(surfaces: Record<Look, THREE.Material>) {
    const kit = build(LENGTH, false, null);
    for (const z of BENCHES) {
      kit.box("wood", [half(z) * 2 - 0.02, 0.035, 0.27], [0, THWART - 0.018, z], "#a57f55");
      for (const s of [-1, 1]) kit.box("wood", [0.05, THWART - 0.08, 0.2], [s * half(z) * 0.62, THWART / 2 + 0.01, z], "#6f5236");
    }
    // the pole of the lantern
    const { x, y, z } = LAMP;
    kit.bar("shiny", [0, 0.1, z - 0.22], [0, y + 0.1, z - 0.04], 0.021, "#a8874a");
    kit.bar("shiny", [0, y + 0.06, z - 0.08], [x, y + 0.015, z], 0.013, "#a8874a");
    this.root.add(kit.build(surfaces));
    this.paddle = paddle(surfaces);
    this.lantern = new Lantern(surfaces);
    this.lantern.root.visible = true;
    this.lantern.root.position.copy(LAMP);
    this.root.add(this.paddle, this.lantern.root);
    this.root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh) mesh.castShadow = mesh.receiveShadow = true;
    });
    this.root.rotation.order = "YXZ";
    this.root.visible = false;
    this.root.userData.moves = true;
  }

  addWalls(world: CollisionWorld): void {
    const hull = new Hull(this.root, LENGTH, false);
    world.addObstacle({
      place: this.root,
      // one looks over it
      boxes: [],
      pushOut: (position, radius) => {
        if (this.solid) hull.pushOut(position, radius);
      },
    });
  }

  put(x: number, z: number, turned: number): void {
    this.root.position.set(x, this.root.position.y, z);
    this.root.rotation.y = turned;
    this.sinks = 0;
  }

  /** It lies on the waves. water = height of the surface; bottom = height of the land. */
  float(dt: number, water: (x: number, z: number) => number, bottom: (x: number, z: number) => number): void {
    this.time += dt;
    const { root, slope } = this;
    const { x, z } = root.position;
    const [sin, cos] = [Math.sin(root.rotation.y), Math.cos(root.rotation.y)];
    const at = (across: number, along: number) => water(x + cos * across + sin * along, z - sin * across + cos * along);
    const [bow, stern, left, right] = [at(0, 2), at(0, -2), at(0.6, 0), at(-0.6, 0)];
    const level = (bow + stern + left + right) / 4 + LIFT - this.guests * HEAVY;
    root.position.y = Math.max(level, bottom(x, z) + 0.24) - this.sinks * 0.75;
    const k = dt > 0 ? 1 - Math.exp(-4 * dt) : 1;
    slope.pitch += (Math.atan2(stern - bow, 4) - slope.pitch) * k;
    slope.roll += (Math.atan2(left - right, 1.2) * 0.6 + Math.sin(this.time * 1.7) * 0.018 - slope.roll) * k;
    root.rotation.x = slope.pitch + this.sinks * 0.16;
    root.rotation.z = slope.roll + this.sinks * 0.3;
    this.lantern.root.rotation.z = -root.rotation.z + Math.sin(this.time * 2.3) * 0.12;
    this.lantern.root.rotation.x = -root.rotation.x + Math.sin(this.time * 1.9 + 1) * 0.1;
    root.updateMatrixWorld(true);
  }

  /** The flame of the lantern, in the world. */
  flame(out: THREE.Vector3): THREE.Vector3 {
    return this.root.localToWorld(out.copy(LAMP).setY(LAMP.y - 0.26));
  }

  /** Where the hips of somebody belong who sits there. */
  hips([x, z]: Seat, above: number): THREE.Vector3 {
    return this.root.localToWorld(new THREE.Vector3(x, THWART + above, z));
  }

  /** The floor between the benches. */
  floor(x: number, z: number, above: number): THREE.Vector3 {
    return this.root.localToWorld(new THREE.Vector3(x, FLOOR + above, z));
  }

  dispose(): void {
    this.lantern.dispose();
    freeMemory(this.root);
  }
}

/** বৈঠা: its origin is the round end for the upper hand, the blade hangs down along -y. */
function paddle(surfaces: Record<Look, THREE.Material>): THREE.Group {
  const kit = new Kit();
  const wood = "#b08a5a";
  const blade = 0.62;
  kit.add("wood", new THREE.SphereGeometry(0.026, 12, 8), { color: wood });
  kit.bar("wood", [0, 0, 0], [0, -(PADDLE - blade + 0.06), 0], 0.017, wood);
  // a leaf of wood, flat and pointed
  const leaf = new THREE.SphereGeometry(1, 18, 14);
  kit.add("wood", leaf, { at: [0, -PADDLE + blade / 2, 0], size: [0.085, blade / 2, 0.012], color: wood });
  const group = kit.build(surfaces);
  const holder = new THREE.Group();
  holder.add(group);
  return holder;
}
