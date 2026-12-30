import * as THREE from "three";
import { AudioManager } from "../../audio/AudioManager";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import type { RiceVan } from "../../world/props/RiceVan";
import type { Point } from "../../world/valopur/plan";
import type { Cycling } from "../Cycling";
import type { Nailing, Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { explain } from "../learned";
import { walk } from "../steer";
import { type Story, until, wait } from "../story";
import { TalkScene } from "./TalkScene";
import { PUSHES } from "./choice";
import { SAYS } from "./choiceLines";

/** The van stands in the mud and wants to go south to the bazaar; so deep its wheels are in it. */
export const STUCK = { x: 22.2, z: -93.2, deep: 0.13 };
/** One good push moves it so far, in so many seconds. */
const MOVES = { metres: 0.55, seconds: 0.75 };
/** Rahim beside the front wheel, Kalu behind the van, and where Shanto comes from. */
export const RAHIM: Point = [23.35, -91.1];
export const KALU: Point = [21.1, -94.2];
const HERO: { from: Point; at: Point } = { from: [22.3, -87.4], at: [22.6, -89.6] };
/** Those who push, as the van sees them; and Rahim, who pulls at the handlebar. */
const PUSHERS = { apart: 0.31, z: -1.86, edge: -1.31, high: 0.93 };
const PULLER = { x: 0.62, z: 0.98, grip: { x: 0.3, high: 1.06, z: 1.06 } };
/** Seconds the needle needs from one side to the other, and half the width of the green part. */
const NEEDLE = 1.35;
const GREEN = 0.12;
/** The moment of a step in which the legs are far apart. */
const STRIDE = 0.22;

/** Mission ত, third step: the van with the rice of Rahim is stuck in the mud, and three push it out. */
export class MudScene extends TalkScene {
  readonly name = "mud";
  override readonly ridesIn = true;
  private readonly cycling: Cycling;
  private readonly rahim: Character;
  private readonly kalu: Character;
  private readonly van: RiceVan;
  private readonly needle = { at: 0 };
  /** They have their hands at the van. */
  private pushes = false;
  /** How much they put into it, 0..1, and how far the van has come. */
  private strain = 0;
  private gone = 0;
  private good = 0;
  private bad = 0;

  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    mark: THREE.Vector3,
    letter: string,
    folk: Townsfolk,
    cycling: Cycling,
    rahim: Character,
    kalu: Character,
    van: RiceVan,
  ) {
    super(game, hero, screen, mark, letter, folk, [
      { body: rahim, seated: false },
      { body: kalu, seated: false },
    ]);
    this.cycling = cycling;
    this.rahim = rahim;
    this.kalu = kalu;
    this.van = van;
    this.stage.at.set(STUCK.x, 0, STUCK.z + 1);
    this.stage.room = 6;
    this.axis.set(-1, 0, 0);
  }

  hint(at: THREE.Vector3): string | null {
    const near = this.tmp.subVectors(at, this.marker.root.position).length() < 12;
    return near && this.marker.shown ? "ভ্যানের সামনে লাল চিহ্নের কাছে যাও" : null;
  }

  protected override halt(): void {
    if (this.cycling.busy) this.cycling.halt();
    else super.halt();
  }

  protected override settle(): void {
    if (this.cycling.busy) this.cycling.parkAt(19.6, -85.4, 0.2);
  }

  /** The van so far on its way; the mud is less deep there. */
  putVan(gone: number, rocks = 0): void {
    const { van, hero } = this;
    const part = Math.min(1, gone / (PUSHES * MOVES.metres));
    const z = STUCK.z + gone;
    van.stand(STUCK.x, hero.ground(STUCK.x, z) - STUCK.deep * (1 - part), z, 0);
    van.root.rotation.x = -0.035 * (1 - part) + rocks;
    van.body.roll(gone);
    van.root.updateMatrixWorld(true);
  }

  // ---- the story ----

  protected *visit(): Story {
    yield* this.open();
    yield* this.asks();
    yield* this.shove();
    yield* this.laughs();
    yield* this.close([21.3, -87.6], 0);
  }

  private *asks(): Story {
    const { hero, rahim, kalu, film, screen } = this;
    this.gone = this.good = this.bad = this.strain = 0;
    this.putVan(0);
    this.put(rahim, RAHIM, 0);
    this.put(kalu, KALU, 0.3);
    this.put(hero, HERO.from, Math.PI);
    this.face(rahim, hero);
    this.look(kalu, hero);
    this.look(hero, rahim);
    this.feel("worried", rahim, kalu);
    this.feel("calm", hero);
    film.shoot([18.6, 1.9, -88.2], [18.8, 1.85, -88.4], [22.8, 0.95, -92], 48, 5);
    this.send(hero, HERO.at, 1.6);
    yield* wait(0.3);
    screen.set({ black: false });
    yield* until(() => !this.walks(hero));
    this.face(hero, rahim);
    yield* this.tell(rahim, hero, SAYS.van, "worried");
    screen.set({ black: true });
    yield* wait(0.5);
  }

  /** The player pushes when the needle is in the green part. */
  private *shove(): Story {
    const { hero, rahim, kalu, film, screen } = this;
    const all = [hero, kalu, rahim];
    for (const who of all) {
      this.lies(who);
      this.look(who, null);
      who.play("walk", 0, false, true);
      who.setAnimationTime(STRIDE + (who === kalu ? 0.5 : 0));
      who.setAnimationSpeed(0);
    }
    this.feel("angry", hero, kalu);
    this.pushes = true;
    film.shoot([18.7, 1.75, -96.4], [18.9, 1.7, -96.1], [22.5, 0.75, -93.2], 47, 14, 1.2);
    yield* wait(0.25);
    screen.set({ black: false, film: false, part: "walk" });
    while (this.good < PUSHES) {
      const green = { at: 0.28 + Math.random() * 0.44, half: GREEN };
      const off = yield* this.aim(green);
      const hits = off <= green.half;
      if (hits) this.good++;
      else this.bad++;
      this.tellMeter(green);
      yield* hits ? this.moves() : this.slips();
    }
    screen.set({ nailing: null, hint: null, film: true, part: "busy" });
  }

  /** The needle runs until he presses the key. Gives back how far it was from the green middle. */
  private *aim(green: Nailing["green"]): Generator<void, number, number> {
    const { game, screen, needle } = this;
    this.tellMeter(green);
    const start = Math.random() < 0.5 ? 0 : 1;
    for (let t = 0; ; ) {
      const way = (start + t / NEEDLE) % 2;
      needle.at = way > 1 ? 2 - way : way;
      this.strain = THREE.MathUtils.damp(this.strain, 0.3 + Math.sin(t * 4) * 0.05, 5, 0.016);
      if (t > 0.6 || screen.view.hint === null)
        screen.set({ hint: explain("shove", "কাঁটা সবুজ ঘরে এলে F অথবা Space চেপে ঠেলা দাও") });
      t += yield;
      if (t > 0.15 && (game.input.wasPressed("KeyF") || game.input.wasPressed("Space"))) break;
    }
    screen.set({ hint: null });
    return Math.abs(needle.at - green.at);
  }

  private tellMeter(green: Nailing["green"]): void {
    const { needle, good, bad } = this;
    this.screen.set({ nailing: { part: "push", needle, green, sheets: 0, nails: good, bent: bad } });
  }

  /** The van goes on a little, and they go with it. */
  private *moves(): Story {
    const { hero, kalu, rahim } = this;
    const from = this.gone;
    AudioManager.get().playEffect("wade.mp3", 0.7);
    for (let t = 0; t < MOVES.seconds; ) {
      const dt = yield;
      t += dt;
      const k = Math.min(1, t / MOVES.seconds);
      this.strain = 1 - Math.max(0, k - 0.7) * 2;
      this.gone = from + MOVES.metres * (k * k * (3 - 2 * k));
      this.putVan(this.gone, Math.sin(k * Math.PI) * 0.03);
      for (const who of [hero, kalu, rahim]) walk(who, 0.75, dt, true);
    }
    for (const who of [hero, kalu, rahim]) {
      who.going = 0;
      who.play("walk", 0.15);
      who.setAnimationSpeed(0);
    }
    yield* wait(0.2);
  }

  /** It only rocks, and rolls back. */
  private *slips(): Story {
    AudioManager.get().playEffect("wade.mp3", 0.35);
    this.screen.set({ hint: "চাকা পিছলে গেল! একসাথে ঠেলতে হবে" });
    for (let t = 0; t < 0.9; t += yield) {
      const k = Math.sin(Math.min(1, t / 0.9) * Math.PI);
      this.strain = 0.35 + k * 0.5;
      this.putVan(this.gone + k * 0.12, k * 0.02);
    }
    this.putVan(this.gone);
  }

  /** The van stands on firm ground, and they laugh. */
  private *laughs(): Story {
    const { hero, rahim, kalu, film, screen } = this;
    yield* wait(0.4);
    screen.set({ black: true });
    yield* wait(0.5);
    this.pushes = false;
    for (const who of [hero, rahim, kalu]) {
      this.stands(who);
      who.setAnimationSpeed(1);
      who.play("idle", 0);
    }
    this.gone = PUSHES * MOVES.metres + 1.2;
    this.putVan(this.gone);
    this.put(hero, [20.35, -90.6], 0);
    this.put(kalu, [19.2, -91.5], 0);
    this.put(rahim, [20.0, -88.9], Math.PI);
    this.face(hero, kalu);
    this.face(kalu, hero);
    this.face(rahim, hero);
    this.feel("happy", hero, rahim, kalu);
    film.shoot([18.3, 1.8, -86.2], [18.4, 1.75, -86.4], [20.5, 1.0, -90.6], 48, 4, 1.15);
    yield* wait(0.3);
    screen.set({ black: false });
    yield* wait(1.3);
    yield* this.tell(kalu, hero, SAYS.joke, "happy");
    this.face(hero, rahim);
    this.look(kalu, rahim);
    yield* this.tell(rahim, hero, SAYS.paved, "worried");
    this.portrait(hero, rahim, 3);
    this.feel("calm", hero);
    yield* wait(1.2);
  }

  protected override tidy(): void {
    this.pushes = false;
    for (const who of [this.hero, this.rahim, this.kalu]) {
      this.stands(who);
      who.setAnimationSpeed(1);
    }
    this.van.root.visible = false;
    this.screen.set({ nailing: null });
  }

  // ---- every frame ----

  protected override hands(): void {
    if (!this.pushes) return;
    const { hero, kalu, rahim, van, strain } = this;
    this.pushing(hero, -1);
    this.pushing(kalu, 1);
    // Rahim goes beside the front wheel
    this.goesAlong(rahim, PULLER.x, PULLER.z);
    rahim.pose.bow(0.12 + strain * 0.12);
    const { x, high, z } = PULLER.grip;
    rahim.root.updateMatrixWorld(true);
    rahim.pose.reach("Right", van.root.localToWorld(this.tmp.set(x, high, z)), new THREE.Vector3(0.5, -0.8, -0.3), 1);
    rahim.pose.curlFingers("Right", 0.8);
  }

  /** Beside or behind the van, with his feet on the ground. */
  private goesAlong(who: Character, x: number, z: number): void {
    const { van, hero } = this;
    const [wx, wz] = [van.root.position.x + x, van.root.position.z + z];
    who.root.position.set(wx, hero.ground(wx, wz) - 0.015, wz);
    who.root.rotation.y = 0;
    who.root.updateMatrixWorld(true);
  }

  /** side = 1: on the left behind the van, as it looks. */
  private pushing(who: Character, side: number): void {
    const { van, strain } = this;
    const { apart, z, edge, high } = PUSHERS;
    this.goesAlong(who, side * apart, z - strain * 0.12);
    who.pose.bow(0.42 + strain * 0.3);
    who.pose.nod(-0.22 - strain * 0.15);
    for (const [hand, way] of [["Left", 1], ["Right", -1]] as const) {
      const wrist = van.root.localToWorld(new THREE.Vector3(side * apart + way * 0.2, high, edge));
      who.pose.reach(hand, wrist, new THREE.Vector3(way * 0.6, -0.7, -0.2), 1);
      who.pose.aimHand(hand, { fingers: new THREE.Vector3(way * -0.15, 1, 0.3).normalize(), palm: new THREE.Vector3(0, -0.29, 0.96) }, 0.9);
      who.pose.curlFingers(hand, 0.12);
    }
  }
}
