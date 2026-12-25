import * as THREE from "three";
import { Character } from "../entities/Character";
import { Face, Murmur } from "../entities/Face";
import type { CharacterId } from "../engine/AssetLoader";
import { VerandaShop } from "../world/rooms/VerandaShop";
import { Gestures } from "./Gestures";

/** Who a shopkeeper is. */
export interface Owner {
  model: CharacterId;
  name: string;
  height: number;
}

/** He sells clothes in "আশা বস্ত্রালয়". */
export const HASEM: Owner = { model: "hasem", name: "হাসেম চাচা", height: 1.68 };
/** He sells shoes in "জয়নাল সু স্টোর". */
export const JOYNAL: Owner = { model: "joynal", name: "জয়নাল ভাই", height: 1.71 };

/** The owner of a shop. He stands behind his counter. */
export class Shopkeeper {
  readonly body: Character;
  private serving = false;
  private readonly face: Face;
  private readonly murmur = new Murmur();
  private readonly gestures: Gestures;
  /** He praises his goods for a while, then he waits what the customer says. */
  private time = 0;

  constructor(owner: Owner, shop: VerandaShop) {
    this.body = new Character({
      ...owner,
      position: shop.place(VerandaShop.OWNER),
    });
    this.face = new Face(this.body);
    this.gestures = new Gestures(this.body);
  }

  /** Talks to a customer, or waits for the next one. */
  serve(on: boolean): void {
    this.serving = on;
    this.time = 0;
    this.face.feel(on ? "happy" : "calm");
  }

  /** After the animation: he looks at who comes in. customer = the head of the hero. */
  finish(dt: number, customer: THREE.Vector3, eye: THREE.Vector3): void {
    const { root, pose } = this.body;
    // from far away nobody sees him in his shop
    const near = eye.distanceTo(root.position) < 16;
    root.visible = near;
    this.body.resting = !near;
    if (!near) return;
    this.time += dt;
    const voice = this.serving && this.time % 9 < 5.5 ? this.murmur.next(dt) : null;
    this.gestures.update(dt, voice?.open ?? null, this.face.mood);
    this.face.update(dt, voice);
    const close = customer.distanceTo(root.position) < 5;
    if (!close && !this.serving) return;
    root.updateMatrixWorld(true);
    pose.lookAt(customer, root.rotation.y, 0.8);
  }
}
