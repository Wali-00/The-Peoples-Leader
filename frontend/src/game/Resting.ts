import * as THREE from "three";
import type { Game } from "../engine/Game";
import type { Input } from "../engine/Input";
import type { Player } from "../entities/Player";
import type { RestPlace } from "../world/RestPlace";
import type { BedsideShoes } from "./BedsideShoes";
import type { Screen } from "./ShopVisit";
import type { Townsfolk } from "./Townsfolk";
import { explain, learn } from "./learned";
import { BODY, TOUCH, blink, roomNear, turnRound, walkTo, wayIsFree } from "./onFoot";
import { type Story, untilOr, wait } from "./story";

type Bed = Extract<RestPlace, { kind: "bed" }>;

/** So near to the edge of a bench or a bed he has to be. */
const REACH = 0.95;
/** And so far, if he goes to bed by himself. */
const TIRED = 2.4;
/** Sitting, his soles would be this far below the seat; from there he stands up this far ahead. */
const SIT = 0.46;
const AHEAD = 0.43;
/** On the side of a bed he sits this far from its edge. */
const EDGE = 0.2;
/** Lying, his back is this far above the mattress, his soles this far from the middle of the bed. */
const BACK = 0.115;
const SOLES = 0.8;
/** The ankle over the floor, standing or sitting, and over the mattress. */
const ANKLE = 0.1;
const HEEL = 0.075;
/** A bed for two has two pillows; he takes the one on his side. */
const DOUBLE = 0.65;
/** Seconds: to sit down or get up, and to swing the legs into the bed. */
const SEATING = 0.8;
const SWINGING = 1.5;
/** Somebody who lies for so long closes his eyes. */
const DOZE = 5;
/** Seconds that the picture stays black at most, if something cannot be loaded. */
const LONGEST_NIGHT = 30;
/** After a night he does not fall asleep again at once: the seconds count from here. */
const WAKING = -30;
/** Whoever lies awake for so many seconds is told once more how to get up. */
const FORGOTTEN = 30;

const MOVES = ["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"];
const UP = new THREE.Vector3(0, 1, 0);

/** What happens while he sleeps. */
export interface Night {
  /** The words on the black picture, e.g. that it is morning. */
  card: string;
  /** Time goes by. The picture stays black until it is done. */
  pass(): void | Promise<void>;
}

/** Where his soles are and how he is turned. */
interface Posture {
  at: THREE.Vector3;
  turn: THREE.Quaternion;
}

/** A place on a bench or on the side of a bed. */
interface Spot {
  place: RestPlace;
  sit: Posture;
  /** He stands here before he sits down. */
  before: THREE.Vector3;
  facing: number;
  /** Nothing stands in front of the seat. */
  open: boolean;
}

/**
 * Shanto rests: at a bench, a chair or a bed C lets him sit down, in front of a bed
 * Q lets him lie down. The same keys, or simply walking on, bring him to his feet.
 */
export class Resting {
  /** The camera looks here while he rests; null = he is on his feet. */
  looksAt: THREE.Vector3 | null = null;
  private readonly hero: Player;
  private readonly game: Game;
  private readonly folk: Townsfolk;
  private readonly screen: Screen;
  private readonly places: RestPlace[];
  private readonly shoes: BedsideShoes;
  /** This time he really sleeps in his own bed; null = he only rests. */
  night: Night | null = null;
  /** The bed in which the game begins. */
  private own: Bed | null = null;
  private tired = false;
  private story: Story | null = null;
  private how: "sits" | "lies" | null = null;
  private spot: Spot | null = null;
  /** From one posture to the other, 0 to 1. */
  private move: { from: Posture; to: Posture; share: number } | null = null;
  /** How far he bends forward, how much he lies, how much his eyes are closed. */
  private bow = 0;
  private flat = 0;
  private asleep = 0;
  private lain = 0;
  /** Seconds that he has been awake in his bed. */
  private waits = 0;
  private readonly look = new THREE.Vector3();
  private readonly tmp = new THREE.Vector3();

  constructor(
    game: Game,
    hero: Player,
    folk: Townsfolk,
    places: RestPlace[],
    screen: Screen,
    shoes: BedsideShoes,
  ) {
    this.shoes = shoes;
    this.game = game;
    this.hero = hero;
    this.folk = folk;
    this.places = places;
    this.screen = screen;
  }

  get busy(): boolean {
    return this.looksAt !== null;
  }

  /** He lies in a bed. */
  get lies(): boolean {
    return this.how === "lies";
  }

  /** He lies down in the bed beside him, without a key. */
  lieDownNow(): void {
    this.tired = true;
  }

  /** Short help, only once; but whoever stays in his bed has perhaps forgotten the key. */
  hint(): string | null {
    if (this.lies && !this.story) {
      const words = "বিছানা থেকে উঠতে Q চাপো";
      return this.waits > FORGOTTEN ? words : explain("rise", words);
    }
    if (this.busy || !this.nearest("seat")) return null;
    return explain("sit", "এখানে বসতে C চাপো");
  }

  /** The game begins like this: he lies in his bed and slowly opens his eyes. */
  begin(bed: RestPlace): void {
    if (bed.kind !== "bed") return;
    const { hero, game } = this;
    this.own = bed;
    hero.root.position.copy(bed.at).y -= SIT;
    this.spot = this.beside(bed);
    this.enter();
    this.leaveShoes();
    const lying = this.inBed(bed);
    this.move = { from: lying, to: lying, share: 1 };
    this.how = "lies";
    this.flat = this.asleep = 1;
    this.lain = WAKING;
    hero.rest("lie", 0);
    this.watch(1);
    const side = Math.sin(this.spot.facing - bed.turn);
    game.cameraTarget.copy(this.look);
    game.cameraRig.guide(bed.turn + side * 0.95, 0.42, 2.7, 10);
    game.cameraRig.height = hero.eyeHeight;
    game.cameraRig.update(0, game.cameraTarget, true);
  }

  /** Last night he took his shoes off beside the bed. */
  private leaveShoes(): void {
    const { hero } = this;
    const { sit } = this.spot!;
    hero.rest("sit", 0);
    hero.update(0);
    this.move = { from: sit, to: sit, share: 1 };
    this.carry(this.move);
    this.hands();
    hero.root.updateMatrixWorld(true);
    this.shoes.takeOff();
  }

  /** free = he walks about and is not in a shop. */
  update(dt: number, free: boolean): void {
    const { input } = this.game;
    if (!this.busy) {
      if (free && this.hero.steady) this.story = this.wish(input);
      if (this.story) this.enter();
    } else if (!this.story) {
      this.story = this.change(input);
      this.waits += dt;
    } else this.waits = 0;
    if (this.story?.next(dt).done) {
      this.story = null;
      if (this.how === null) this.looksAt = null;
    }
  }

  /** He stands somewhere: does the player want him to sit or to lie down? */
  private wish(input: Input): Story | null {
    const { tired } = this;
    this.tired = false;
    if (tired || input.wasPressed("KeyQ")) {
      const bed = this.nearest("bed", tired ? TIRED : REACH);
      if (bed && !this.taken(bed)) return this.goToBed(bed as Bed);
    }
    if (input.wasPressed("KeyC")) {
      const spot = this.seat();
      if (spot) return this.sitDown(spot);
    }
    return null;
  }

  /** He sits or lies: what next? */
  private change(input: Input): Story | null {
    const { place } = this.spot!;
    const moves = MOVES.some((key) => input.isDown(key));
    if (this.how === "lies") return input.wasPressed("KeyQ") ? this.leaveBed() : null;
    if (input.wasPressed("KeyQ") && place.kind === "bed" && !this.taken(place))
      return this.lieDown(place);
    return moves || input.wasPressed("KeyC") || input.wasPressed("Space")
      ? this.standUp()
      : null;
  }

  private enter(): void {
    this.look.copy(this.hero.root.position);
    this.looksAt = this.look;
  }

  // ---- finding a place ----

  /** The nearest bench or bed within his reach. */
  private nearest(kind: "seat" | "bed" | null = null, reach = REACH): RestPlace | null {
    let best: RestPlace | null = null;
    let least = reach;
    for (const place of this.places) {
      if (kind && place.kind !== kind) continue;
      const { x, y, z } = this.hero.root.position;
      const { at } = place;
      const up = at.y - y;
      if (up < 0.25 || up > 0.8 || Math.abs(at.x - x) + Math.abs(at.z - z) > 4) continue;
      const [side, ahead] = this.from(place);
      const [w, l] = place.kind === "bed" ? [place.wide, place.long] : [place.half, 0.15];
      const far = Math.hypot(
        Math.max(0, Math.abs(side) - w),
        Math.max(0, Math.abs(ahead) - l),
      );
      if (far >= least) continue;
      least = far;
      best = place;
    }
    return best;
  }

  /** Where he stands, as the bench sees it: metres to its side, metres in front. */
  private from({ at, turn: t }: RestPlace): [side: number, ahead: number] {
    const dx = this.hero.root.position.x - at.x;
    const dz = this.hero.root.position.z - at.z;
    return [dx * Math.cos(t) - dz * Math.sin(t), dx * Math.sin(t) + dz * Math.cos(t)];
  }

  private taken({ at, kind }: RestPlace): boolean {
    return this.folk.occupied(at, kind === "bed" ? 1.05 : 0.45);
  }

  /** A free place to sit near him. */
  private seat(): Spot | null {
    const place = this.nearest();
    if (!place) return null;
    if (place.kind === "bed") return this.taken(place) ? null : this.beside(place);
    const [side, ahead] = this.from(place);
    const facing = place.turn + (!place.back && ahead < 0 ? Math.PI : 0);
    const most = Math.max(0, place.half - 0.24);
    const want = THREE.MathUtils.clamp(side, -most, most);
    // the others who sit there keep their places
    for (let off = 0; off <= most * 2; off += 0.12)
      for (const along of [want + off, want - off]) {
        if (Math.abs(along) > most + 1e-3) continue;
        const at = place.at.clone();
        at.x += Math.cos(place.turn) * along;
        at.z -= Math.sin(place.turn) * along;
        if (!this.folk.occupied(at, 0.52)) return this.spotAt(place, at, facing);
      }
    return null;
  }

  /** On the side of the bed where he is, or else on the side with some room. */
  private beside(bed: Bed): Spot {
    const [side, ahead] = this.from(bed);
    const along = THREE.MathUtils.clamp(ahead, -0.15, bed.long - 0.45);
    const spots = [side < 0 ? -1 : 1, side < 0 ? 1 : -1].map((s) => {
      const facing = bed.turn + (s * Math.PI) / 2;
      const at = bed.at.clone();
      at.x += Math.sin(facing) * (bed.wide - EDGE) + Math.sin(bed.turn) * along;
      at.z += Math.cos(facing) * (bed.wide - EDGE) + Math.cos(bed.turn) * along;
      return this.spotAt(bed, at, facing);
    });
    return spots.find(({ open }) => open) ?? spots[0];
  }

  /** at = on the seat, right under him. */
  private spotAt(place: RestPlace, at: THREE.Vector3, facing: number): Spot {
    const sit = { at, turn: new THREE.Quaternion().setFromAxisAngle(UP, facing) };
    at.y -= SIT;
    const wanted = at.clone();
    wanted.x += Math.sin(facing) * AHEAD;
    wanted.z += Math.cos(facing) * AHEAD;
    const before = wanted.clone();
    this.game.world.resolve(before, BODY);
    before.y = this.hero.ground(before.x, before.z);
    // between a chair and its table he cannot stand: there he would be in both of them
    const open =
      Math.hypot(before.x - wanted.x, before.z - wanted.z) < 0.22 &&
      Math.abs(before.y - at.y) < 0.3 &&
      this.game.world.depth(before, BODY) < TOUCH;
    return { place, sit, before, facing, open };
  }

  private inBed(bed: Bed): Posture {
    const at = bed.at.clone();
    if (bed.wide > DOUBLE) {
      const { facing } = this.spot!;
      at.x += Math.sin(facing) * bed.wide * 0.45;
      at.z += Math.cos(facing) * bed.wide * 0.45;
    }
    at.x += Math.sin(bed.turn) * SOLES;
    at.z += Math.cos(bed.turn) * SOLES;
    at.y += BACK;
    const back = new THREE.Euler(-Math.PI / 2, bed.turn, 0, "YXZ");
    return { at, turn: new THREE.Quaternion().setFromEuler(back) };
  }

  // ---- what he does ----

  private *sitDown(spot: Spot): Story {
    this.spot = spot;
    const { hero, screen } = this;
    const { world } = this.game;
    const start = hero.root.position.clone();
    if (!spot.open || !wayIsFree(world, start, spot.before)) {
      // a desk or a wall is in the way: nobody has to watch him climb over it
      if (!spot.open) spot.before = roomNear(hero, world, spot.sit.at, start) ?? start;
      yield* blink(screen, () => {
        hero.rest("sit", 0);
        this.move = { from: spot.sit, to: spot.sit, share: 1 };
      });
    } else {
      yield* walkTo(hero, spot.before, spot.facing);
      yield* turnRound(hero, spot.facing);
      hero.rest("sit", SEATING);
      yield* this.shift({ at: spot.before, turn: spot.sit.turn }, spot.sit, SEATING, 0.45);
    }
    this.how = "sits";
    learn("sit");
  }

  private *standUp(): Story {
    const { sit, before, open } = this.spot!;
    const { hero } = this;
    this.how = null;
    if (!open)
      return yield* blink(this.screen, () => {
        hero.root.position.copy(before);
        this.onFeet();
      });
    hero.rest(null, SEATING * 0.85);
    yield* this.shift(sit, { at: before, turn: sit.turn }, SEATING * 0.85, 0.5);
    this.onFeet();
  }

  private *goToBed(bed: Bed): Story {
    yield* this.sitDown(this.beside(bed));
    yield* wait(0.25);
    yield* this.lieDown(bed);
  }

  private *lieDown(bed: Bed): Story {
    this.how = null;
    this.shoes.takeOff();
    this.hero.rest("lie", SWINGING * 0.8);
    yield* this.shift(this.spot!.sit, this.inBed(bed), SWINGING, 0);
    this.how = "lies";
    this.lain = 0;
    if (this.night && bed === this.own) yield* this.sleep(this.night);
  }

  /** The picture turns black, and the next one is another time of the day. */
  private *sleep(night: Night): Story {
    const { screen } = this;
    screen.set({ part: "busy", hint: null });
    this.lain = DOZE;
    yield* wait(2);
    screen.set({ black: true });
    yield* wait(0.9);
    screen.set({ card: night.card });
    yield; // the words are on the screen before the work begins
    yield;
    let passed = false;
    void Promise.resolve(night.pass()).finally(() => {
      passed = true;
    });
    yield* wait(2.2);
    yield* untilOr(() => passed, LONGEST_NIGHT);
    screen.set({ card: null });
    yield* wait(0.35);
    this.lain = WAKING;
    screen.set({ black: false, part: "walk" });
  }

  private *leaveBed(): Story {
    learn("rise");
    this.how = null;
    yield* wait(this.asleep > 0.5 ? 0.5 : 0);
    this.hero.rest("sit", SWINGING * 0.75);
    yield* this.shift(this.move!.to, this.spot!.sit, SWINGING, 0);
    this.shoes.putOn();
    yield* wait(0.3);
    yield* this.standUp();
  }

  /** His body goes over from one posture to the other. bow = how far he bends forward on the way. */
  private *shift(from: Posture, to: Posture, seconds: number, bow: number): Story {
    this.move = { from, to, share: 0 };
    const lies = (p: Posture) => Math.abs(this.tmp.copy(UP).applyQuaternion(p.turn).y) < 0.5;
    const [a, b] = [lies(from) ? 1 : 0, lies(to) ? 1 : 0];
    for (let t = 0; t < seconds; t += yield) {
      const k = t / seconds;
      this.move.share = a === b ? k : THREE.MathUtils.smootherstep(k, 0, 1);
      this.flat = THREE.MathUtils.lerp(a, b, this.move.share);
      this.bow = Math.sin(k * Math.PI) * bow;
    }
    this.move.share = 1;
    this.flat = b;
    this.bow = 0;
  }

  private onFeet(): void {
    const { hero } = this;
    this.move = null;
    this.how = null;
    hero.root.rotation.set(0, this.spot!.facing, 0);
    hero.wake();
  }

  // ---- after the animation ----

  finish(dt: number): void {
    if (!this.busy) return;
    if (this.move) {
      this.carry(this.move);
      this.hands();
    }
    this.eyes(dt);
    this.watch(1 - Math.exp(-5 * dt));
  }

  /** Puts his body where it belongs. The hips go the straight way, the rest turns round them. */
  private carry({ from, to, share }: NonNullable<Resting["move"]>): void {
    const { root, pose } = this.hero;
    root.updateMatrixWorld(true);
    const hips = root.worldToLocal(pose.worldPosition("Hips"));
    const a = hips.clone().applyQuaternion(from.turn).add(from.at);
    const b = hips.clone().applyQuaternion(to.turn).add(to.at);
    root.quaternion.slerpQuaternions(from.turn, to.turn, share);
    root.position.lerpVectors(a, b, share).sub(hips.applyQuaternion(root.quaternion));
    root.updateMatrixWorld(true);
    if (this.bow > 0) pose.bow(this.bow);
  }

  /** The feet stay on the floor or on the mattress; lying, one hand rests on the belly and one beside him. */
  private hands(): void {
    const { hero, flat, spot } = this;
    const { root, pose } = hero;
    if (!spot) return;
    if (flat === 0) {
      for (const side of ["Left", "Right"] as const) {
        const ankle = pose.worldPosition(`${side}Foot`, this.tmp);
        pose.lift(side, spot.before.y + ANKLE - ankle.y);
      }
      return;
    }
    const top = spot.sit.at.y + SIT;
    if (spot.place.kind === "bed")
      for (const side of ["Left", "Right"] as const) {
        const ankle = pose.worldPosition(`${side}Foot`, this.tmp);
        const { at, wide } = spot.place;
        const t = spot.place.turn;
        const off = (ankle.x - at.x) * Math.cos(t) - (ankle.z - at.z) * Math.sin(t);
        const low = top + HEEL - ankle.y;
        if (Math.abs(off) < wide + 0.08 && (low > 0 || flat === 1))
          pose.lift(side, low * flat);
      }
    const point = (x: number, y: number, z: number) => root.localToWorld(new THREE.Vector3(x, y, z));
    const way = (x: number, y: number, z: number) =>
      new THREE.Vector3(x, y, z).normalize().applyQuaternion(root.quaternion);
    pose.nod(0.3 * flat); // the head lies on the pillow
    pose.reach("Left", point(0.09, 1.07, 0.185), way(1, -0.35, 0.05), flat);
    pose.aimHand("Left", { fingers: way(-1, -0.25, -0.12), palm: way(-0.1, 0, -1) }, flat);
    // the other arm lies on the mattress, clear of his trousers
    pose.reach("Right", point(-0.35, 0.86, -0.065), way(-1, 0, -0.3), flat);
    pose.aimHand("Right", { fingers: way(-0.08, -1, -0.05), palm: way(0, 0, -1) }, flat);
  }

  private eyes(dt: number): void {
    const lies = this.how === "lies";
    this.lain = lies ? this.lain + dt : 0;
    // at first he wakes up; later on he falls asleep
    const waking = lies && this.lain < WAKING + 4;
    const want = waking || (lies && this.lain > DOZE) ? 1 : 0;
    this.asleep = THREE.MathUtils.damp(this.asleep, want, 2.2, dt);
    if (this.asleep > 0.02) this.hero.setFace("blink", this.asleep);
  }

  /** The camera looks at his chest, sitting or lying. */
  private watch(share: number): void {
    const { spot, hero, tmp, flat } = this;
    tmp.copy(hero.root.position);
    if (spot && this.move) tmp.y = spot.before.y;
    if (spot?.place.kind === "bed" && flat > 0) {
      const { at, turn: t } = spot.place;
      const chest = new THREE.Vector3(at.x - Math.sin(t) * 0.25, at.y - 0.4, at.z - Math.cos(t) * 0.25);
      tmp.lerp(chest, flat);
    }
    this.look.lerp(tmp, share);
  }
}
