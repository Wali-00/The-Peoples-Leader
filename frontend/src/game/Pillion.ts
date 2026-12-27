import * as THREE from "three";
import type { CollisionWorld } from "../engine/Collision";
import type { Character } from "../entities/Character";
import type { Player } from "../entities/Player";
import type { Side } from "../entities/pose";
import { Bicycle } from "../world/valopur/Bicycle";
import type { Screen } from "./ShopVisit";
import { explain, learn } from "./learned";
import { BODY, blink, wayIsFree } from "./onFoot";
import { turn, walk, wayTo } from "./steer";
import { type Story, wait } from "./story";

/** The people one may ask to come along. */
export interface Hosts {
  /** The nearest one who stands free, within so many metres. */
  willing(at: THREE.Vector3, reach: number): Character | null;
  /** From now on he goes along; whatever he was doing goes on without him. */
  borrow(body: Character): void;
  /** He is back on his own feet, and goes home when nobody looks. */
  giveBack(body: Character): void;
}

/** From here on somebody can be asked, in metres. */
const CALL = 2.6;
/** Beside the seat he stands so far from the middle, and first a bit farther away. */
const BESIDE = 0.44;
const NEARBY = 0.95;
/** Seconds to get on or off. */
const MOUNTING = 1.1;
/** His hips are so far above the cushion; the ankle so far above the foot rest. */
const HIPS = 0.075;
const ANKLE = 0.105;

/** In a lungi, or as a woman, one sits with both legs on one side; the others sit astride. */
const astride = (body: Character): boolean =>
  !["Lungi", "Orna"].some((name) => body.part(name) !== null) && body.name !== "mitu";

/** The seat behind Shanto. F: somebody who stands there comes along, or gets off again. */
export class Pillion {
  private guest: Character | null = null;
  private story: Story | null = null;
  /** The side where he gets on and off: 1 = left. */
  private side: 1 | -1 = 1;
  /** 0 = beside the bicycle, 1 = on the seat; null = he walks. */
  private mounted: number | null = null;
  private near: Character | null = null;
  private time = 0;
  private readonly bike: Bicycle;
  private readonly hosts: Hosts;
  private readonly world: CollisionWorld;
  private readonly screen: Screen;
  private readonly tmp = new THREE.Vector3();

  constructor(bike: Bicycle, hosts: Hosts, world: CollisionWorld, screen: Screen) {
    this.bike = bike;
    this.hosts = hosts;
    this.world = world;
    this.screen = screen;
  }

  /** Somebody gets on or off just now, so the bicycle has to stand still. */
  get moving(): boolean {
    return this.story !== null;
  }

  get taken(): boolean {
    return this.guest !== null;
  }

  /** He sits behind Shanto, or is just getting on. */
  carries(body: Character): boolean {
    return this.guest === body;
  }

  hint(): string | null {
    if (this.story) return null;
    if (this.guest) return explain("guest", "যাত্রীকে নামাতে F চাপো, নিজে নামতে Enter");
    return this.near ? explain("call", "পেছনের সিটে বসাতে F চাপো") : null;
  }

  /** stands = Shanto sits on the bicycle and it does not move. */
  update(dt: number, stands: boolean): void {
    this.time += dt;
    this.near = stands && !this.guest ? this.hosts.willing(this.beside(0), CALL) : null;
    if (this.story?.next(dt).done) this.story = null;
  }

  /** The key was pressed. */
  call(): void {
    if (this.story) return;
    if (this.guest) {
      learn("guest");
      this.story = this.leave();
    } else if (this.near) {
      learn("call");
      this.story = this.come(this.near);
    }
  }

  /** So far to the side of the seat, on the ground. */
  private beside(out: number): THREE.Vector3 {
    const p = this.bike.root.localToWorld(new THREE.Vector3(out, 0, Bicycle.CUSHION.z));
    p.y = this.bike.root.position.y;
    return p;
  }

  private free(p: THREE.Vector3): boolean {
    return this.world.depth(p, BODY - 0.05) < 0.05;
  }

  private *come(guest: Character): Story {
    this.hosts.borrow(guest);
    this.guest = guest;
    const { position } = guest.root;
    const { x } = this.bike.root.worldToLocal(this.tmp.copy(position));
    this.side = x >= 0 ? 1 : -1;
    const far = this.beside(this.side * NEARBY);
    const close = this.beside(this.side * BESIDE);
    if (!this.free(far) || !this.free(close) || !wayIsFree(this.world, position, far)) {
      yield* blink(this.screen, () => this.sit(guest));
      return;
    }
    yield* this.go(guest, far, 0.25);
    yield* this.go(guest, close, 0.06);
    yield* this.face(guest, this.facing(guest), 0.05);
    this.settleOn(guest, MOUNTING * 0.7);
    for (let t = 0; t < MOUNTING; t += yield) this.mounted = t / MOUNTING;
    this.mounted = 1;
  }

  private settleOn(guest: Character, seconds: number): void {
    guest.going = 0;
    guest.lying = true;
    guest.play("sit", seconds);
    guest.setAnimationSpeed(0.6);
  }

  private sit(guest: Character): void {
    this.settleOn(guest, 0);
    this.mounted = 1;
  }

  /** He gets off, takes a step away and stays there. */
  *leave(): Story {
    const { guest } = this;
    if (!guest) return;
    const side = ([this.side, -this.side] as (1 | -1)[]).find((s) =>
      this.free(this.beside(s * BESIDE)),
    );
    if (side === undefined) {
      yield* blink(this.screen, () => this.onFeet(guest, this.beside(this.side * BESIDE)));
    } else {
      this.side = side;
      guest.play("idle", MOUNTING * 0.8);
      guest.setAnimationSpeed(1);
      for (let t = 0; t < MOUNTING; t += yield) this.mounted = 1 - t / MOUNTING;
      this.onFeet(guest, this.beside(side * BESIDE));
      const away = this.beside(side * NEARBY);
      if (this.free(away)) yield* this.go(guest, away, 0.1);
      const { position } = guest.root;
      yield* this.face(guest, wayTo(position, this.bike.root.position), 0.7);
    }
    this.guest = null;
    this.hosts.giveBack(guest);
    yield* wait(0.1);
  }

  /** Behind a black picture: he stands beside the bicycle at once. */
  alight(): void {
    const { guest } = this;
    if (!guest) return;
    this.story = null;
    guest.play("idle", 0);
    guest.setAnimationSpeed(1);
    this.onFeet(guest, this.beside(this.side * NEARBY));
    this.guest = null;
    this.hosts.giveBack(guest);
  }

  /** Where he sits. */
  get place(): THREE.Vector3 {
    return this.beside(0);
  }

  /** The bicycle rolls into deep water: he jumps off to the bank in time. */
  jumpOff(bank: THREE.Vector3 | null): void {
    const { guest } = this;
    if (!guest) return;
    this.mounted = null;
    this.story = this.jump(guest, bank ?? this.beside(this.side * NEARBY));
  }

  private *jump(guest: Character, to: THREE.Vector3): Story {
    const { root } = guest;
    const from = root.position.clone();
    const { y } = root.rotation;
    root.rotation.set(0, y, 0, "XYZ");
    guest.play("idle", 0.35);
    guest.setAnimationSpeed(1);
    const seconds = Math.max(0.55, from.distanceTo(to) / 4.5);
    for (let t = 0; t < seconds; t += yield) {
      const k = t / seconds;
      root.position.lerpVectors(from, to, k);
      root.position.y += Math.sin(k * Math.PI) * 0.35;
    }
    this.onFeet(guest, to);
    // he looks where Shanto has gone
    for (let t = 0; t < 2.5; ) {
      const dt = yield;
      t += dt;
      turn(guest, wayTo(root.position, this.bike.root.position), dt, 6);
      guest.going = 0;
      guest.stride(0, dt);
    }
    this.guest = null;
    this.hosts.giveBack(guest);
  }

  private onFeet(guest: Character, at: THREE.Vector3): void {
    const { y } = guest.root.rotation;
    this.mounted = null;
    guest.lying = false;
    guest.root.position.copy(at);
    guest.root.position.y = guest.ground(at.x, at.z);
    guest.root.rotation.set(0, y, 0, "XYZ");
  }

  private *go(guest: Character, to: THREE.Vector3, near: number): Story {
    const { position } = guest.root;
    for (let t = 0; t < 4; ) {
      const dt = yield;
      t += dt;
      const left = Math.hypot(to.x - position.x, to.z - position.z);
      if (left < near) return;
      turn(guest, wayTo(position, to), dt, 7);
      walk(guest, Math.min(1.35, 0.35 + left * 1.6), dt, true);
      const go = Math.min(1, (guest.going * dt) / left);
      position.x += (to.x - position.x) * go;
      position.z += (to.z - position.z) * go;
      position.y = THREE.MathUtils.damp(position.y, guest.ground(position.x, position.z), 12, dt);
    }
  }

  /** The way he looks when he sits there. */
  private facing(guest: Character): number {
    const { y } = this.bike.root.rotation;
    return astride(guest) ? y : y + (this.side * Math.PI) / 2;
  }

  /** He turns round with small steps, nearly as far as that. */
  private *face(guest: Character, to: number, near: number): Story {
    for (let t = 0; t < 1.4; ) {
      const dt = yield;
      t += dt;
      const { y } = guest.root.rotation;
      const off = Math.abs(Math.atan2(Math.sin(to - y), Math.cos(to - y)));
      if (off < near) return;
      turn(guest, to, dt, 6);
      guest.going = 0;
      guest.stride(Math.min(0.5, off * 0.5), dt);
    }
  }

  // ---- after the animation ----

  finish(rider: Player): void {
    const { guest, mounted, bike } = this;
    if (!guest || mounted === null) return;
    const k = THREE.MathUtils.smootherstep(mounted, 0.15, 0.85);
    const across = astride(guest);
    const { root, pose } = guest;
    const { x: pitch, z: roll } = bike.root.rotation;
    root.rotation.set(0, this.facing(guest), 0, "YXZ");
    if (across) root.rotation.set(pitch * k, root.rotation.y, roll * 0.8 * k);
    root.updateMatrixWorld(true);
    const hips = pose.worldPosition("Hips").sub(root.position);
    const { CUSHION } = Bicycle;
    const seat = bike.root.localToWorld(
      new THREE.Vector3(across ? 0 : this.side * 0.03, CUSHION.y + HIPS, CUSHION.z - 0.02),
    );
    const at = this.beside(this.side * BESIDE);
    at.y = guest.ground(at.x, at.z) + hips.y;
    at.lerp(seat, k);
    at.y += Math.sin(mounted * Math.PI) * 0.05;
    root.position.copy(at).sub(hips);
    root.updateMatrixWorld(true);
    const bend = Math.sin(mounted * Math.PI) * (mounted < 1 ? 0.35 : 0);
    pose.bow(bend + 0.04 * k);
    if (across) this.legs(guest, mounted);
    else {
      this.kneesTogether(guest, k);
      pose.nod(0.15 * k);
    }
    this.hands(guest, rider, k, across);
    // he looks about on the way
    if (mounted === 1)
      pose.turnHead(Math.sin(this.time * 0.37) * 0.35 - (across ? 0 : this.side * 0.35));
  }

  private way(x: number, y: number, z: number): THREE.Vector3 {
    return new THREE.Vector3(x, y, z).normalize().transformDirection(this.bike.root.matrixWorld);
  }

  /** Astride: one leg swings over the cushion, both feet come onto the rests. */
  private legs({ pose, ground }: Character, mounted: number): void {
    const at = (x: number, y: number, z: number) =>
      this.bike.root.localToWorld(new THREE.Vector3(x, y, z));
    const s = this.side;
    const rest = (n: number) => {
      const p = at(n * 0.15, 0.345 + ANKLE, -0.05);
      return p;
    };
    const stood = at(s * 0.4, 0, -0.06);
    stood.y = ground(stood.x, stood.z) + ANKLE;
    const [first, second]: Side[] = s === 1 ? ["Left", "Right"] : ["Right", "Left"];
    const over = new THREE.CatmullRomCurve3([
      at(s * 0.36, ANKLE, -0.18),
      at(s * 0.36, 0.55, -0.4),
      at(s * 0.08, 1.12, -0.42),
      at(-s * 0.26, 0.9, -0.3),
      rest(-s),
    ]);
    const swing = THREE.MathUtils.smoothstep(mounted, 0.1, 0.9);
    const lift = THREE.MathUtils.smoothstep(mounted, 0.65, 1);
    pose.step(first, stood.lerp(rest(s), lift), this.way(s * 0.75, 0.25, 1), 1);
    pose.step(second, over.getPoint(swing), this.way(-s * 0.75, 0.25, 1), 1);
    for (const side of [first, second]) {
      const out = side === "Left" ? 1 : -1;
      pose.aimFoot(side, this.way(out * 0.25, -0.38, 1), 1);
    }
  }

  /** Sideways the legs hang down close to each other. */
  private kneesTogether({ pose }: Character, k: number): void {
    const out = this.way(this.side, 0, 0);
    const middle = pose.worldPosition("Hips");
    const ahead = this.way(0, 0, 1);
    for (const side of ["Left", "Right"] as const) {
      const foot = pose.worldPosition(`${side}Foot`);
      const off = this.tmp.subVectors(foot, middle).dot(ahead);
      foot.addScaledVector(ahead, Math.sign(off) * 0.075 - off);
      pose.step(side, foot, out.clone().addScaledVector(ahead, off * 0.1).setY(0.2), k);
      pose.aimFoot(side, out.clone().setY(-0.45), k * 0.8);
    }
  }

  /** Astride he holds the rider at the waist; sideways one hand is on the bow behind. */
  private hands({ pose }: Character, rider: Player, k: number, across: boolean): void {
    const holds = THREE.MathUtils.smoothstep(k, 0.5, 1);
    if (holds === 0) return;
    const waist = (n: number) =>
      rider.pose.worldPosition("Hips").add(this.way(n, 0, 0).multiplyScalar(0.185)).add(this.way(0, 1, -0.55).multiplyScalar(0.1));
    if (across) {
      for (const side of ["Left", "Right"] as const) {
        const s = side === "Left" ? 1 : -1;
        pose.reach(side, waist(s), this.way(s, -0.6, -0.4), holds);
        pose.aimHand(side, { fingers: this.way(-s * 0.25, -0.1, 1), palm: this.way(-s, -0.1, -0.1) }, holds);
        pose.curlFingers(side, 0.25, holds);
      }
      return;
    }
    const s = this.side;
    // of somebody who looks to the left the right hand is in front
    const [front, back]: Side[] = s === 1 ? ["Right", "Left"] : ["Left", "Right"];
    pose.reach(front, waist(s), this.way(s * 0.6, -0.8, -0.2), holds);
    pose.aimHand(front, { fingers: this.way(-s * 0.35, 0, 1), palm: this.way(-s, -0.1, -0.2) }, holds);
    pose.curlFingers(front, 0.3, holds);
    const bow = this.bike.root.localToWorld(new THREE.Vector3(s * 0.09, 0.885, -0.33));
    const wrist = bow.addScaledVector(this.way(s * 0.6, 0.8, 0.1), 0.07);
    pose.reach(back, wrist, this.way(s * 0.7, 0.1, -0.8), holds);
    pose.aimHand(back, { fingers: this.way(-s * 0.7, -0.75, -0.2), palm: this.way(-s * 0.5, -0.8, 0.2) }, holds);
    pose.curlFingers(back, 0.55, holds);
  }
}
