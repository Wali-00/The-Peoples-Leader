import * as THREE from "three";
import { AudioManager } from "../audio/AudioManager";
import type { Game } from "../engine/Game";
import type { Input } from "../engine/Input";
import type { Player } from "../entities/Player";
import type { Side } from "../entities/pose";
import { Bicycle, WHEELBASE } from "../world/valopur/Bicycle";
import { CycleBath } from "./CycleBath";
import { CycleDrive, type Land } from "./CycleDrive";
import { type Hosts, Pillion } from "./Pillion";
import { explain, learn } from "./learned";
import type { Screen } from "./ShopVisit";
import { BODY, TOUCH, blink, roomNear, turnRound, walkTo, wayIsFree } from "./onFoot";
import { type Story, wait } from "./story";

/** So near to the bicycle he has to be to get on it. */
const REACH = 1.55;
/** Beside the bicycle he stands so far from its middle, and so far before the hind wheel. */
const BESIDE = { side: 0.44, along: 0.3 };
/** His hips are this far above the saddle. */
const HIPS = 0.085;
/** Seconds to get on or off. */
const MOUNTING = 1.25;
/** Standing, the bicycle leans over to the foot on the ground. */
const REST_LEAN = 0.1;
/** The ankle over the sole and over a pedal. */
const ANKLE = 0.095;
/** Going backwards: metres of one step, and which part of it the foot stands on the ground. */
const STEP = { long: 0.34, stands: 0.6 };
/** The pedal of the raised foot waits here: in front and up. */
const READY = 2.35;

/** Gets him on and off. */
const ENTER = ["Enter", "NumpadEnter"];
/** The front wheel so deep in the water: he falls. */
const TOO_DEEP = 0.42;
/** He flies so many seconds, and lands where the water is so deep, if there is such a place. */
const FLIGHT = { seconds: 0.75, deep: 1.5 };
/** From so far away the bicycle in the water can be seen: a hint tells how to get it back. */
const FETCH = 45;

/** What else the ground does. */
export interface CycleLand extends Land {
  /** The river stands on the roads: nobody rides now. */
  readonly flooded: boolean;
  /** Dust behind a wheel. */
  dust(x: number, z: number, strength: number): void;
  /** Rings on the water round a wheel. */
  ripple(x: number, z: number, strength: number): void;
}

/** The people of the village: some ride along, the others are in the way. */
interface Folk extends Hosts {
  /** Moves a point out of people and vehicles. */
  pushOut(at: THREE.Vector3, radius: number): void;
}

/** From farther away the bicycle is not drawn, in metres. */
const SEEN = 90;

/**
 * Shanto's bicycle and he on it. Enter: get on and off. W pedals, S brakes and then pushes
 * back with the feet, A and D steer, Shift goes faster, Space rings the bell. In deep water
 * he falls off; R brings the bicycle back to the bank.
 */
export class Cycling {
  readonly bike: Bicycle;
  /** Who sits behind him. */
  readonly pillion: Pillion;
  /** The camera looks here while he rides. */
  looksAt: THREE.Vector3 | null = null;
  private readonly game: Game;
  private readonly hero: Player;
  private readonly screen: Screen;
  private readonly land: CycleLand;
  /** The middle of the bicycle, for the map and for people who walk round it. */
  readonly middle = new THREE.Vector3();
  private readonly drive: CycleDrive;
  private readonly bath: CycleBath;
  private story: Story | null = null;
  /** How far he is on the bicycle: 0 = beside it, 1 = on the saddle; null = on his own feet. */
  private mounted: number | null = null;
  /** He gets on and off at this side: 1 = left. */
  private side: 1 | -1 = 1;
  /** How much the left foot, and both feet, are on the ground. */
  private down = 1;
  private both = 0;
  /** Metres pushed with the feet, and pedalled since the last start. */
  private walked = 0;
  private pedals = false;
  private leaves = false;
  /** A film begins: it rolls to a stop, and the keys do nothing. */
  private halted = false;
  private blocked = 0;
  /** Seconds in which the screen still tells that it stands on the bank again. */
  private fetched = 0;
  private dusty = 0;
  /** Seconds since the player has moved the camera himself. */
  private looked = 9;
  private readonly look = new THREE.Vector3();
  /** Where he was put with the last picture; people push him away from there. */
  private readonly put = new THREE.Vector3();
  private readonly tmp = new THREE.Vector3();

  constructor(
    game: Game,
    hero: Player,
    bike: Bicycle,
    land: CycleLand,
    folk: Folk,
    screen: Screen,
  ) {
    this.game = game;
    this.hero = hero;
    this.bike = bike;
    this.land = land;
    this.pillion = new Pillion(bike, folk, game.world, screen);
    this.screen = screen;
    this.drive = new CycleDrive(bike, game.world, land, (at, radius) =>
      folk.pushOut(at, radius),
    );
    this.bath = new CycleBath(bike, land, game.world);
  }

  get busy(): boolean {
    return this.mounted !== null || this.story !== null;
  }

  hint(): string | null {
    if (this.fetched > 0) return "সাইকেল পাড়ে চলে এসেছে";
    if (this.bath.wet) {
      if (this.story || this.away() > FETCH) return null;
      return explain("fetch", "সাইকেল পানিতে পড়ে গেছে, পাড়ে আনতে R চাপো") ?? "সাইকেল পানিতে পড়ে গেছে";
    }
    if (this.blocked > 0) return "রাস্তার মাঝখানে নামা যাবে না, একটু পাশে নাও";
    if (this.busy) {
      if (this.story || Math.abs(this.drive.speed) > 0.3) return null;
      return this.pillion.hint() ?? explain("cycle", "W চেপে চালাও, নামতে Enter চাপো");
    }
    if (!this.near()) return null;
    if (this.land.flooded) return "ঝড়ে রাস্তা ডুবে গেছে, সাইকেল চলবে না। হেঁটে যাও";
    return explain("mount", "সাইকেলে উঠতে Enter চাপো");
  }

  /** free = he walks about and does nothing else. */
  update(dt: number, free: boolean): void {
    const { input } = this.game;
    this.blocked = Math.max(0, this.blocked - dt);
    this.fetched = Math.max(0, this.fetched - dt);
    this.bath.update(dt);
    if (!this.busy) {
      if (this.bath.wet) {
        if (free && input.wasPressed("KeyR")) this.fetch();
      } else if (free && !this.land.flooded && this.hero.steady && this.enter(input) && this.near())
        this.story = this.getOn();
    } else if (!this.story) this.ride(dt, input);
    this.pillion.update(dt, this.busy && !this.story && this.drive.speed === 0);
    if (this.story?.next(dt).done) this.story = null;
    if (!this.busy) this.looksAt = null;
    this.hum();
  }

  private enter(input: Input): boolean {
    return ENTER.some((key) => input.wasPressed(key));
  }

  /** Metres from him to the bicycle. */
  private away(): number {
    const { x, z } = this.hero.root.position;
    return Math.hypot(this.middle.x - x, this.middle.z - z);
  }

  private near(): boolean {
    return Math.abs(this.middle.y - this.hero.root.position.y) < 0.6 && this.away() < REACH;
  }

  // ---- getting on and off ----

  /** Where he stands beside the bicycle. */
  private beside(side: 1 | -1): THREE.Vector3 {
    const p = this.bike.root.localToWorld(
      new THREE.Vector3(side * BESIDE.side, 0, BESIDE.along),
    );
    p.y = this.hero.ground(p.x, p.z);
    return p;
  }

  /** There is room to stand on this side. */
  private room(p: THREE.Vector3): boolean {
    const level = Math.abs(p.y - this.bike.root.position.y) < 0.2;
    return level && this.land.depth(p.x, p.z) < 0.3 && this.game.world.depth(p, BODY - 0.04) < TOUCH;
  }

  private *getOn(): Story {
    const { hero, bike, game } = this;
    learn("mount");
    const { world } = game;
    this.looksAt = this.look.copy(hero.root.position);
    const { y: facing } = bike.root.rotation;
    // the side where he stands, or else the other one
    const local = bike.root.worldToLocal(this.tmp.copy(hero.root.position));
    const sides: (1 | -1)[] = local.x >= 0 ? [1, -1] : [-1, 1];
    bike.ridden = true;
    const side = sides.find((s) => {
      const p = this.beside(s);
      return this.room(p) && wayIsFree(world, hero.root.position, p);
    });
    this.side = side ?? 1;
    // round the wheel to the other side nobody has to watch him walk
    if (side === undefined || side !== sides[0]) {
      yield* blink(this.screen, () => this.sit());
      return;
    }
    yield* walkTo(hero, this.beside(side), facing);
    yield* turnRound(hero, facing);
    this.start();
    hero.rest("sit", MOUNTING * 0.8);
    for (let t = 0; t < MOUNTING; t += yield) this.mounted = t / MOUNTING;
    this.mounted = 1;
  }

  private start(): void {
    this.mounted = 0;
    this.drive.speed = this.drive.turned = this.drive.lean = 0;
    this.down = 1;
    this.both = 0;
    this.leaves = false;
    this.bike.turnCrank(READY);
    this.put.copy(this.hero.root.position);
  }

  private sit(): void {
    this.start();
    this.hero.rest("sit", 0);
    this.mounted = 1;
    this.bike.park(0);
  }

  private *getOff(): Story {
    const { hero, bike } = this;
    this.leaves = false;
    yield* this.pillion.leave();
    yield* wait(0.1);
    const side = ([1, -1] as const).find((s) => this.room(this.beside(s)));
    if (side === undefined) {
      const at = this.beside(1);
      const { root } = hero;
      yield* blink(this.screen, () => {
        root.position.copy(roomNear(hero, this.game.world, at, bike.root.position) ?? at);
        this.onFeet();
      });
      return;
    }
    this.side = side;
    hero.rest(null, MOUNTING * 0.8);
    for (let t = 0; t < MOUNTING; t += yield) this.mounted = 1 - t / MOUNTING;
    hero.root.position.copy(this.beside(side));
    this.onFeet();
  }

  /** A film begins here: he brakes. Behind the black picture alight() goes on. */
  halt(): void {
    this.halted = true;
  }

  /** Behind a black picture: he and his guest stand on the ground at once. */
  alight(): void {
    this.halted = this.leaves = false;
    if (this.mounted === null) return;
    const { drive, hero } = this;
    this.story = null;
    drive.speed = drive.turned = drive.lean = 0;
    this.pillion.alight();
    const side = ([1, -1] as const).find((s) => this.room(this.beside(s))) ?? 1;
    hero.root.position.copy(this.beside(side));
    this.onFeet();
    this.looksAt = null;
  }

  /** The mission puts it here, on its stand: the place of the hind wheel, and the way it looks. */
  parkAt(x: number, z: number, turned: number): void {
    const { bike, bath, middle } = this;
    this.alight();
    bath.wet = false;
    bike.root.position.set(x, this.land.ground(x, z, 0.5), z);
    bike.root.rotation.set(0, turned, 0);
    bike.steer(0);
    bike.park(1);
    bike.root.updateMatrixWorld(true);
    bike.root.localToWorld(middle.set(0, 0, WHEELBASE / 2));
    bath.remember();
  }

  private onFeet(): void {
    const { hero, bike } = this;
    this.mounted = null;
    bike.park(1);
    bike.root.rotation.z = 0;
    hero.root.rotation.set(0, bike.root.rotation.y, 0, "XYZ");
    hero.wake();
    bike.ridden = false;
    learn("cycle");
  }

  /** It stands where a film or a visit goes on: it is moved to the nearest place outside. */
  standAside(at: THREE.Vector3, room: number): void {
    const { bike, bath, middle } = this;
    if (this.busy || bath.wet || middle.distanceTo(at) > room) return;
    const { position, rotation } = bike.root;
    const { x, z } = position;
    const own = bike.ridden;
    bike.ridden = true; // it is not in its own way
    for (let far = 0.5; far < room * 2 + 3; far += 0.5)
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const [px, pz] = [x + Math.sin(a) * far, z + Math.cos(a) * far];
        if (!this.mayPark(px, pz, at, room)) continue;
        position.set(px, this.land.ground(px, pz, position.y), pz);
        bike.root.updateMatrixWorld(true);
        bike.root.localToWorld(middle.set(0, 0, WHEELBASE / 2));
        bath.remember();
        bike.ridden = own;
        rotation.z = 0;
        return;
      }
    bike.ridden = own;
  }

  /** With its hind wheel here it stands free on flat, dry ground, away from that point. */
  private mayPark(x: number, z: number, at: THREE.Vector3, room: number): boolean {
    const { land, game, bike } = this;
    const { y: turned } = bike.root.rotation;
    const height = land.ground(x, z, bike.root.position.y);
    return [0, WHEELBASE / 2, WHEELBASE].every((along) => {
      const [px, pz] = [x + Math.sin(turned) * along, z + Math.cos(turned) * along];
      const y = land.ground(px, pz, height);
      return (
        Math.hypot(px - at.x, pz - at.z) > room &&
        Math.abs(y - height) < 0.12 &&
        land.depth(px, pz) === 0 &&
        !land.onRoad(pz) &&
        !land.closed(px, pz) &&
        game.world.depth(this.tmp.set(px, y, pz), BODY + 0.1) < TOUCH
      );
    });
  }

  // ---- into the water ----

  /** The bicycle stops in the water and he does not: he flies over the handlebar. */
  private *fallIn(): Story {
    const { hero, bike, drive } = this;
    const { root } = hero;
    this.leaves = false;
    this.mounted = null;
    this.bath.fall(Math.max(1.2, drive.speed), drive.lean);
    drive.speed = 0;
    this.pillion.jumpOff(this.bath.dryNear(this.pillion.place));
    const facing = bike.root.rotation.y;
    const from = root.position.clone();
    const to = this.landing(facing);
    root.rotation.set(0, facing, 0, "XYZ");
    hero.play("swim", FLIGHT.seconds * 0.7);
    hero.setAnimationSpeed(0.8);
    const { x, z } = this.middle;
    this.land.ripple(x, z, 0.8);
    AudioManager.get().playEffect("splash.mp3", 0.45);
    for (let t = 0; t < FLIGHT.seconds; t += yield) {
      const k = t / FLIGHT.seconds;
      root.position.lerpVectors(from, to, k);
      root.position.y += Math.sin(k * Math.PI) * 0.55;
    }
    root.position.copy(to);
    hero.tumble();
    learn("cycle");
  }

  /** Ahead of him, or a little to the side: where the water is deep enough to swim. */
  private landing(facing: number): THREE.Vector3 {
    const { land } = this;
    const { x, z } = this.hero.root.position;
    let best = new THREE.Vector3();
    let deepest = -1;
    for (let far = 2.4; far < 5.5; far += 0.3)
      for (const off of [0, 0.3, -0.3, 0.6, -0.6]) {
        const [px, pz] = [x + Math.sin(facing + off) * far, z + Math.cos(facing + off) * far];
        const depth = land.depth(px, pz);
        const free = this.game.world.depth(this.tmp.set(px, land.surface, pz), BODY) < TOUCH;
        if (!free || depth <= deepest) continue;
        deepest = Math.min(depth, FLIGHT.deep);
        best = new THREE.Vector3(px, Math.max(land.surface - depth, land.surface - 1.3), pz);
        if (depth >= FLIGHT.deep) return best;
      }
    return best;
  }

  /** Back on the bank, close to where it rolled in. */
  private fetch(): void {
    const { x, z } = this.middle;
    this.land.ripple(x, z, 0.6);
    this.bath.fetch();
    this.bike.ridden = false;
    this.fetched = 3;
    learn("fetch");
  }

  // ---- riding ----

  private ride(dt: number, input: Input): void {
    const { hero, drive, bike } = this;
    // somebody has pushed him aside
    const { position } = bike.root;
    position.x += hero.root.position.x - this.put.x;
    position.z += hero.root.position.z - this.put.z;
    const down = (...keys: string[]) => keys.some((key) => input.isDown(key));
    const ahead = down("KeyW", "ArrowUp") && !this.halted;
    const back = down("KeyS", "ArrowDown") && !this.halted;
    const turn = Number(down("KeyA", "ArrowLeft")) - Number(down("KeyD", "ArrowRight"));
    const quick = down("ShiftLeft", "ShiftRight");
    if (input.wasPressed("Space")) AudioManager.get().playEffect("bell.mp3", 0.7);
    if (input.wasPressed("KeyF") && drive.speed === 0 && !this.halted) {
      if (this.pillion.taken && this.onRoad()) this.blocked = 2.6;
      else this.pillion.call();
    }
    if (this.enter(input) && !this.halted) this.leaves = true;
    else if (ahead || back) this.leaves = false;
    const held = this.leaves || this.halted || this.pillion.moving;
    const before = position.clone();
    const { crank } = bike;
    const turned = drive.update(dt, {
      ahead: ahead && !held,
      back: back && !held,
      turn,
      quick,
    });
    if (held) drive.brake(dt);
    const metres = before.distanceTo(position) * Math.sign(drive.speed);
    this.pedals = ahead && !held && drive.speed > 0;
    if (this.pedals) bike.pedal(metres);
    else this.freewheel(dt, crank);
    if (drive.speed < 0) this.push(-metres);
    this.legs(dt, ahead && !held, back && !held);
    this.camera(dt, turned, input);
    this.raiseDust(metres);
    this.bath.remember();
    if (drive.wet > TOO_DEEP) {
      this.story = this.fallIn();
      return;
    }
    if (!this.leaves || Math.abs(drive.speed) > 0.05) return;
    if (this.onRoad()) {
      this.leaves = false;
      this.blocked = 2.6;
    } else this.story = this.getOff();
  }

  private onRoad(): boolean {
    const tip = this.bike.root.localToWorld(this.tmp.set(0, 0, WHEELBASE));
    return this.land.onRoad(this.bike.root.position.z) || this.land.onRoad(tip.z);
  }

  /** While it rolls by itself the pedals stay level; standing, one waits to be pushed down. */
  private freewheel(dt: number, crank: number): void {
    const rolls = this.drive.speed > 0.6;
    const want = rolls ? Math.round(crank / Math.PI) * Math.PI : READY;
    const off = Math.atan2(Math.sin(want - crank), Math.cos(want - crank));
    this.bike.turnCrank(crank + off * (1 - Math.exp(-(rolls ? 5 : 6) * dt)));
  }

  /** The feet push it backwards, one after the other. */
  private push(metres: number): void {
    const before = this.walked;
    this.walked += metres / (STEP.long / STEP.stands);
    // each foot is heard when it comes down
    if (Math.floor(before * 2) === Math.floor(this.walked * 2)) return;
    AudioManager.get().playEffect("step.mp3", 0.14);
  }

  private legs(dt: number, ahead: boolean, back: boolean): void {
    const { speed } = this.drive;
    const stands = !ahead && speed < 0.7;
    this.down = THREE.MathUtils.damp(this.down, stands ? 1 : 0, stands ? 7 : 5, dt);
    const pushes = speed < -0.02 || (back && speed < 0.1);
    this.both = THREE.MathUtils.damp(this.both, pushes ? 1 : 0, 6, dt);
    if (!pushes && this.both < 0.02) this.walked = 0;
  }

  /** The camera goes round with the bicycle, and after a while looks ahead again. */
  private camera(dt: number, turned: number, input: Input): void {
    const { cameraRig } = this.game;
    const { x, y } = input.mouseDelta();
    this.looked = Math.abs(x) + Math.abs(y) > 0 ? 0 : this.looked + dt;
    cameraRig.yaw += turned;
    const { speed } = this.drive;
    if (this.looked < 1.6 || speed < 1) return;
    const off = this.bike.root.rotation.y + Math.PI - cameraRig.yaw;
    const calm = Math.min(1, (this.looked - 1.6) / 1.5) * 1.3;
    cameraRig.yaw += Math.atan2(Math.sin(off), Math.cos(off)) * (1 - Math.exp(-calm * dt));
  }

  private raiseDust(metres: number): void {
    this.dusty += Math.abs(metres);
    if (this.dusty < 0.9) return;
    this.dusty = 0;
    const { speed, wet } = this.drive;
    const { x, z } = this.bike.root.position;
    if (wet > 0) {
      const tip = this.bike.root.localToWorld(this.tmp.set(0, 0, WHEELBASE));
      this.land.ripple(tip.x, tip.z, 0.4);
      AudioManager.get().playEffect("wade.mp3", 0.35);
    } else if (speed > 1.5) this.land.dust(x, z, Math.min(1.1, speed * 0.17));
  }

  /** Tyres and chain are heard, louder when it goes fast. */
  private hum(): void {
    const v = Math.abs(this.drive.speed);
    const loud = this.mounted === 1 && v > 0.4 ? Math.min(1, v / 5.5) * 0.32 : 0;
    AudioManager.get().playNearby("cycle.mp3", loud);
  }

  // ---- after the animation: where body, hands and feet belong ----

  finish(dt: number): void {
    const { mounted, bike, drive } = this;
    if (mounted !== null) {
      const on = THREE.MathUtils.smoothstep(mounted, 0.7, 1);
      bike.park(1 - on);
      const rest = REST_LEAN * this.down * (1 - this.both * 0.7);
      bike.root.rotation.z = -(drive.lean + rest * this.side * on);
      bike.root.updateMatrixWorld(true);
      this.seat(mounted);
      this.hands(mounted);
      if (mounted < 1) this.swing(mounted);
      else for (const side of ["Left", "Right"] as const) this.foot(side);
      this.put.copy(this.hero.root.position);
      const middle = bike.root.localToWorld(this.tmp.set(0, 0, 0.35));
      middle.y = bike.root.position.y;
      const k = mounted < 1 ? 1 - Math.exp(-8 * dt) : 1;
      this.look.lerp(middle, k);
      this.looksAt = this.look;
    } else if (this.looksAt) {
      const { position } = this.hero.root;
      if (this.bath.wet) this.look.lerp(position, 1 - Math.exp(-6 * dt));
      else this.look.copy(position);
    }
    this.pillion.finish(this.hero);
    bike.root.localToWorld(this.middle.set(0, 0, WHEELBASE / 2));
    bike.root.visible = this.middle.distanceTo(this.game.camera.position) < SEEN;
  }

  /** From standing beside it to sitting on the saddle. The hips go the way, the rest hangs on them. */
  private seat(mounted: number): void {
    const { hero, bike, drive } = this;
    const { root, pose } = hero;
    const k = THREE.MathUtils.smootherstep(mounted, 0.18, 0.85);
    const { x: pitch, y: yaw, z: roll } = bike.root.rotation;
    root.rotation.set(pitch * k, yaw, roll * k * 0.75, "YXZ");
    root.updateMatrixWorld(true);
    const hips = pose.worldPosition("Hips").sub(root.position);
    const { SADDLE } = Bicycle;
    // sitting he bobs a little with the pedals
    const bob = this.pedals ? Math.sin(bike.crank * 2) * 0.006 : 0;
    const saddle = bike.root.localToWorld(
      new THREE.Vector3(Math.sin(bike.crank) * 0.008, SADDLE.y + HIPS + bob, SADDLE.z - 0.03),
    );
    const beside = this.beside(this.side);
    beside.y += hips.y;
    const at = beside.lerp(saddle, k);
    at.y += Math.sin(mounted * Math.PI) * 0.03;
    // the hips of the standing and of the sitting body are not the same height
    if (k === 0) at.y = this.beside(this.side).y + hips.y;
    root.position.copy(at).sub(hips);
    root.updateMatrixWorld(true);
    const effort = this.pedals ? 0.05 : 0;
    const bend = Math.sin(Math.min(1, mounted * 1.05) * Math.PI) * 0.42;
    pose.bow((0.13 + effort + Math.abs(drive.speed) * 0.012) * k + bend * (mounted < 1 ? 1 : 0));
    pose.nod((0.05 - bend * 0.5) * k);
    if (mounted === 1) pose.turnHead(THREE.MathUtils.clamp(drive.turned, -0.6, 0.6) * 0.6);
  }

  /** A direction as the bicycle sees it, in the world. */
  private way(x: number, y: number, z: number): THREE.Vector3 {
    return new THREE.Vector3(x, y, z).normalize().transformDirection(this.bike.root.matrixWorld);
  }

  private hands(mounted: number): void {
    const { pose } = this.hero;
    const holds = THREE.MathUtils.smoothstep(mounted, 0, 0.25);
    for (const side of ["Left", "Right"] as const) {
      const s = side === "Left" ? 1 : -1;
      const grip = this.bike.gripAt(side);
      const wrist = grip.addScaledVector(this.way(s * 0.1, 0.32, -1), 0.078);
      pose.reach(side, wrist, this.way(s * 0.8, -0.65, -0.35), holds);
      pose.aimHand(side, { fingers: this.way(-s * 0.12, -0.3, 1), palm: this.way(-s * 0.15, -1, -0.25) }, holds);
      pose.curlFingers(side, 0.72, holds);
    }
  }

  /** The foot of the standing leg stays, the other leg swings over the seat behind. */
  private swing(mounted: number): void {
    const { pose } = this.hero;
    const s = this.side;
    const [stays, swings]: Side[] = s === 1 ? ["Left", "Right"] : ["Right", "Left"];
    const knee = this.way(s * 0.35, 0.3, 1);
    const ground = this.groundFoot(stays, 0);
    pose.step(stays, ground, knee, 1);
    pose.aimFoot(stays, this.way(s * 0.12, -0.42, 1), 1);
    const at = (x: number, y: number, z: number) => this.bike.root.localToWorld(new THREE.Vector3(x * s, y, z));
    const path = new THREE.CatmullRomCurve3([
      at(0.36, ANKLE, 0.16),
      at(0.38, 0.42, -0.22),
      at(0.16, 1.06, -0.42),
      at(-0.22, 0.94, -0.3),
      at(-0.32, 0.5, 0.12),
      this.pedalFoot(swings),
    ]);
    const k = THREE.MathUtils.smoothstep(mounted, 0.12, 1);
    pose.step(swings, path.getPoint(k), this.way(-s * 0.5, 0.2, 1), 1);
    pose.aimFoot(swings, this.way(0, -0.42 - Math.sin(k * Math.PI) * 0.4, 1), 1);
  }

  private pedalFoot(side: Side): THREE.Vector3 {
    const pedal = this.bike.pedalAt(side);
    return pedal.addScaledVector(this.way(0, 1, 0), ANKLE + 0.012).addScaledVector(this.way(0, 0, 1), -0.1);
  }

  /** On the ground beside the bicycle. share = how much he pushes it backwards. */
  private groundFoot(side: Side, share: number): THREE.Vector3 {
    const s = side === "Left" ? 1 : -1;
    const { root } = this.bike;
    let along = 0.36;
    let lift = 0;
    if (share > 0) {
      const phase = (this.walked + (side === "Left" ? 0 : 0.5)) % 1;
      const { stands, long } = STEP;
      const half = long / 2;
      const swings = (phase - stands) / (1 - stands);
      // on the ground it stays behind the bicycle that rolls back, so it seems to go ahead
      const to =
        phase < stands
          ? -half + (long * phase) / stands
          : half - long * THREE.MathUtils.smoothstep(swings, 0, 1);
      lift = phase < stands ? 0 : Math.sin(swings * Math.PI) * 0.07;
      along = THREE.MathUtils.lerp(along, 0.36 + to, share);
    }
    const p = root.localToWorld(new THREE.Vector3(s * 0.27, 0, along));
    p.y = this.hero.ground(p.x, p.z) + ANKLE + 0.012 + lift * share;
    return p;
  }

  /** On a pedal, on the ground, or on the way between them. */
  private foot(side: Side): void {
    const { pose } = this.hero;
    const s = side === "Left" ? 1 : -1;
    const stands = s === this.side ? Math.max(this.down, this.both) : this.both;
    const k = THREE.MathUtils.smoothstep(stands, 0.05, 0.95);
    const pedal = this.pedalFoot(side);
    const target = pedal.clone().lerp(this.groundFoot(side, this.both), k);
    // round the pedal, not through it
    target.addScaledVector(this.way(s, 0.2, 0), Math.sin(k * Math.PI) * 0.09);
    pose.step(side, target, this.way(s * (0.12 + k * 0.25), 0.35, 1), 1);
    const push = Math.cos(this.bike.crank + (side === "Left" ? 0 : Math.PI)) * 0.12 * (1 - k);
    pose.aimFoot(side, this.way(s * 0.1, -0.42 - push - this.both * 0.12, 1), 1);
  }

  dispose(): void {
    AudioManager.get().playNearby("cycle.mp3", 0);
  }
}
