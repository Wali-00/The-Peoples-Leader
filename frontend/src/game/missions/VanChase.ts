import * as THREE from "three";
import { AudioManager } from "../../audio/AudioManager";
import type { Character } from "../../entities/Character";
import type { Side } from "../../entities/pose";
import { Tricycle } from "../../world/bazaar/vehicles";
import { FRONT_SEAT, type RiceVan } from "../../world/props/RiceVan";
import { smoothLine } from "../../world/valopur/plan";
import { CHASE } from "../chase";
import { loudness } from "../steer";
import { eyesOf } from "./body";

/** From the Union Parishad to the old house at the river. */
const WAY = smoothLine(
  [[19.4, -31], [20.2, -44], [21, -60], [21.6, -73], [24.6, -77.2], [34, -75.5], [48, -75], [56, -78], [60, -79.5], [63.6, -80.1]],
  1.5,
);
/** Metres per second, and how quickly the driver gets there. */
const PACE = 2.75;
const QUICK = 1.1;
/** At these parts of the way they stop and look round, for so many seconds. */
const STOPS = [0.3, 0.66];
const LOOKS = 3.2;
/** Before he looks round, Kalu says nothing, but the van gets slower for so many metres. */
const SLOWER = 5;
/** Seconds too near until he is seen, and too far until they are gone. */
const PATIENCE = { near: 1.1, far: 4.5 };
/** A body sits so far below the point where it is put. */
const LAP = 0.5;
/** Kalu looks to the side of the road; when he looks round, his whole body turns so much more. */
const SIDEWAYS = -Math.PI / 2;
const TURNS = 0.42;

/** How it has ended for Shanto. */
export type Caught = "seen" | "lost";

/**
 * The van with the stolen rice drives through the village, and Shanto follows it, on foot or on
 * his bicycle. Kalu sits in front beside the driver and looks round at two places.
 */
export class VanChase {
  /** He drives now. */
  runs = false;
  /** Kalu looks round just now. */
  watches = false;
  /** In a film Kalu looks at this. */
  sees: Character | null = null;
  private readonly van: RiceVan;
  private readonly driver: Character;
  private readonly guard: Character;
  private readonly ground: (x: number, z: number) => number;
  private readonly lengths: number[] = [0];
  private driven = 0;
  private speed = 0;
  private stopped = 0;
  private stops = 0;
  private near = 0;
  private far = 0;
  /** How much Kalu has turned round, 0..1. */
  private turned = 0;
  /** Whoever sits on the van does not feel the ground below it: how he felt it before. */
  private readonly afoot = new Map<Character, Pick<Character, "ground" | "level">>();
  private readonly tmp = new THREE.Vector3();

  constructor(van: RiceVan, driver: Character, guard: Character, ground: (x: number, z: number) => number) {
    this.van = van;
    this.driver = driver;
    this.guard = guard;
    this.ground = ground;
    for (let i = 1; i < WAY.length; i++)
      this.lengths.push(this.lengths[i - 1] + Math.hypot(WAY[i][0] - WAY[i - 1][0], WAY[i][1] - WAY[i - 1][1]));
  }

  private get long(): number {
    return this.lengths[this.lengths.length - 1];
  }

  /** The van stands at the beginning of its way, and both sit on it. */
  ready(): void {
    this.runs = this.watches = false;
    this.sees = null;
    this.driven = this.speed = this.stopped = this.stops = this.near = this.far = this.turned = 0;
    this.van.root.visible = this.van.loaded = true;
    for (const who of [this.driver, this.guard]) {
      if (!this.afoot.has(who)) this.afoot.set(who, { ground: who.ground, level: who.level });
      who.ground = who.level = () => 0;
      who.play("sit", 0);
      who.setAnimationSpeed(1);
    }
    this.move(0);
  }

  /** It has come to the old house; they still sit on it. */
  arrive(): void {
    this.ready();
    this.driven = this.long;
    this.move(0);
  }

  /** It stops: he is seen, or has lost them. */
  halt(): void {
    this.runs = false;
    this.speed = 0;
  }

  /** Its bags lie in front of the old house now. */
  unload(): void {
    this.van.loaded = false;
  }

  /** It has gone away; behind a black picture. */
  leave(): void {
    this.alight();
    this.van.root.visible = false;
    this.van.stand(0, -50, -300, 0);
  }

  /** They get off; behind a black picture. */
  alight(...people: Character[]): void {
    this.runs = this.watches = false;
    this.sees = null;
    for (const who of people.length ? people : [this.driver, this.guard]) {
      const before = this.afoot.get(who);
      if (!before) continue;
      who.ground = before.ground;
      who.level = before.level;
      who.play("idle", 0);
      this.afoot.delete(who);
    }
    AudioManager.get().playNearby("van.mp3", 0);
  }

  /** Metres from Shanto to the van. */
  gap(hero: THREE.Vector3): number {
    return this.tmp.subVectors(hero, this.van.root.position).setY(0).length();
  }

  /** Every frame while it drives. Gives back what has ended it, "there" = he has followed them to the end. */
  update(dt: number, hero: THREE.Vector3): Caught | "there" | null {
    if (!this.runs) return null;
    const gap = this.gap(hero);
    this.drive(dt);
    this.near = gap < (this.watches ? CHASE.wary : CHASE.near) ? this.near + dt : Math.max(0, this.near - dt * 0.6);
    this.far = gap > CHASE.far ? this.far + dt : Math.max(0, this.far - dt);
    if (this.near > PATIENCE.near) return "seen";
    if (this.far > PATIENCE.far) return "lost";
    return this.driven >= this.long - 0.05 ? "there" : null;
  }

  private drive(dt: number): void {
    const stop = STOPS[this.stops] === undefined ? this.long : STOPS[this.stops] * this.long;
    const left = stop - this.driven;
    if (this.stopped > 0) {
      this.stopped -= dt;
      this.watches = this.stopped > 0;
      if (!this.watches) this.stops++;
      return this.move(0);
    }
    const wanted = Math.min(PACE, 0.25 + (left / SLOWER) * PACE);
    this.speed = THREE.MathUtils.damp(this.speed, wanted, QUICK, dt);
    const metres = Math.min(this.speed * dt, left);
    this.driven += metres;
    if (left - metres < 0.02 && this.stops < STOPS.length) {
      this.stopped = LOOKS;
      this.speed = 0;
    }
    this.move(metres);
  }

  /** A point of the way, so many metres from its beginning. */
  private at(metres: number, out: THREE.Vector3): THREE.Vector3 {
    const { lengths } = this;
    let i = 1;
    while (i < WAY.length - 1 && lengths[i] < metres) i++;
    const k = (metres - lengths[i - 1]) / (lengths[i] - lengths[i - 1]);
    const [a, b] = [WAY[i - 1], WAY[i]];
    const [x, z] = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
    return out.set(x, this.ground(x, z), z);
  }

  private move(metres: number): void {
    const { van } = this;
    // the front wheel leads, the axle behind follows
    const front = this.at(this.driven + 1.5, new THREE.Vector3());
    const rear = this.at(this.driven - 0.4, new THREE.Vector3());
    const middle = this.at(this.driven, new THREE.Vector3());
    van.stand(middle.x, middle.y, middle.z, Math.atan2(front.x - rear.x, front.z - rear.z));
    if (metres > 0) van.body.roll(this.driven);
    this.seat(this.driver, 0, Tricycle.SADDLE.y, Tricycle.SADDLE.z - 0.02, 0);
    this.seatGuard();
  }

  private seatGuard(): void {
    const { x, y, z } = FRONT_SEAT;
    this.seat(this.guard, x, y, z, SIDEWAYS - this.turned * TURNS);
  }

  private seat(who: Character, x: number, y: number, z: number, turned: number): void {
    this.van.root.localToWorld(who.root.position.set(x, y - LAP, z));
    who.root.rotation.y = this.van.root.rotation.y + turned;
  }

  /** After the animations: hands and feet of the driver, and the head of Kalu. */
  finish(dt: number, hero: THREE.Vector3, ear: THREE.Vector3): void {
    const { driver, guard, van } = this;
    const { root } = van;
    const loud = this.runs ? loudness(ear, root.position, 26) * Math.min(1, this.speed / 2) * 0.5 : 0;
    AudioManager.get().playNearby("van.mp3", loud);
    if (!root.visible || dt === 0) return;
    if (driver.root.visible && this.afoot.has(driver)) this.pedals(driver);
    if (!guard.root.visible || !this.afoot.has(guard)) return;
    this.turned = THREE.MathUtils.damp(this.turned, this.watches ? 1 : 0, 6, dt);
    this.seatGuard();
    guard.root.updateMatrixWorld(true);
    // he watches the road before them, and looks back only when they stop
    const road = root.localToWorld(new THREE.Vector3(-5, 1.1, 4));
    const face = this.sees ? eyesOf(this.sees) : this.watches ? hero.clone().setY(hero.y + 1.5) : road;
    guard.pose.lookAt(face, guard.root.rotation.y, this.watches ? 0.95 : 0.8);
  }

  private pedals(driver: Character): void {
    const { root } = this.van;
    driver.root.updateMatrixWorld(true);
    const forward = new THREE.Vector3(0, 0.35, 1).applyQuaternion(root.quaternion);
    for (const side of ["Left", "Right"] as Side[]) {
      const s = side === "Left" ? 1 : -1;
      const pedal = root.localToWorld(this.van.body.pedal(side, new THREE.Vector3()));
      pedal.y += 0.1;
      pedal.addScaledVector(forward, -0.1);
      driver.pose.step(side, pedal, forward, 1);
      const grip = root.localToWorld(new THREE.Vector3(Tricycle.GRIPS.x * s, Tricycle.GRIPS.y, Tricycle.GRIPS.z));
      grip.y += 0.05;
      grip.addScaledVector(forward, -0.07);
      driver.pose.reach(side, grip, new THREE.Vector3(s * 0.8, -0.6, -0.2).applyQuaternion(root.quaternion), 1);
      driver.pose.curlFingers(side, 0.6);
    }
  }
}
