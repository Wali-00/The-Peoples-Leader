import * as THREE from "three";
import { AudioManager } from "../../audio/AudioManager";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import type { Placard } from "../../world/props/Placard";
import type { Stone } from "../../world/props/Stone";
import type { Townsfolk } from "../Townsfolk";
import { keepApart, turn, walk, wayTo } from "../steer";
import { Action } from "./FilmScene";
import { Route } from "./Route";
import { carryPlacard, raiseFist, throwArm } from "./carryHigh";
import { JOINERS, ROUTE, THROWS } from "./peace";

/** Metres per second: old people walk in the first row. */
const PACE = 1.12;
/** Who has fallen back hurries. */
const HURRIES = 2.1;
/** Metres between two rows, and between two people of a row. */
const ROW = 1.35;
const LANE = 0.95;
const FIRST_ROW = 2;
const IN_ROW = 3;
/** Nobody comes nearer than this to somebody else. */
const ROOM = 0.62;
/** So near Shanto has to pass until somebody joins. */
const INVITES = 3;
/** Farther away from the march nobody knows where to go, and it waits for him. */
const LEADS = 11;
/** Within an arm's length he can hold somebody back. */
const HOLDS = 1.35;
/** So near the one with the stone it comes to blows. */
const BLOWS = 1.5;
/** Seconds: the arm swings, he gets angry, he calms down again. */
const SWING = 1.15;
const LEAVES = 0.55;
const COOLS = 2.4;
/** How fast somebody runs who is angry, and how much more for each angry placard. */
const RAGE = { pace: 1.95, more: 0.35, thinks: 1.3, less: 0.25 };
/** Seconds from one call to the next, and until all answer. */
const CALLS = { every: 9, answer: 1.45, long: 1.3 };
/** The march begins again so many metres before the stone. */
const BACK = 4;
/** This near the camera somebody would fill the whole picture. */
const LENS = 0.8;
const CHEST = 1.3;

/** One who walks in the march, or stands beside the way and may join. */
interface Marcher {
  body: Character;
  /** His place: 0 and 1 are the first row. null = he has not joined. */
  slot: number | null;
  placard: Placard | null;
  /** Everybody lifts his arm in his own time. */
  beat: number;
}

/** Somebody has got angry, and runs to the one who has thrown the stone. */
interface Rage {
  who: Marcher;
  i: number;
  part: "throws" | "thinks" | "runs" | "cools";
  time: number;
}

/** What the mission has to know about the march. */
export type MarchNews = "joined" | "rage" | "calm" | "fight" | "arrived";

/** The march for peace: people of both hamlets walk through the village, and Shanto keeps them together. */
export class March {
  /** It is on its way; else everybody stands where he is. */
  goes = false;
  /** So many of the placards have angry words. */
  temper = 0;
  readonly route = new Route(ROUTE);
  private readonly game: Game;
  private readonly hero: Player;
  private readonly folk: Townsfolk;
  private readonly placards: Placard[];
  private readonly stone: Stone;
  private people: Marcher[] = [];
  private throwers: Character[] = [];
  /** Those who are not patient, one for each stone. */
  private hot: Character[] = [];
  private gone = 0;
  private pace = 0;
  private thrown = 0;
  private rage: Rage | null = null;
  /** The one who runs away with his next steps. */
  private flees: number | null = null;
  private time = 0;
  private beatTime = 0;
  private quiet = 4;
  private calls = 0;
  private answer: number | null = null;
  private readonly shouts = new Action();

  constructor(game: Game, hero: Player, folk: Townsfolk, placards: Placard[], stone: Stone) {
    this.game = game;
    this.hero = hero;
    this.folk = folk;
    this.placards = placards;
    this.stone = stone;
  }

  /** Everybody who marches, with Shanto. */
  get size(): number {
    return 1 + this.people.filter(({ slot }) => slot !== null).length;
  }

  /** So many can be in it at the end. */
  get most(): number {
    return 1 + this.people.length;
  }

  /** Who is angry just now. */
  get angry(): Character | null {
    const { rage } = this;
    return rage && rage.part !== "throws" && rage.part !== "cools" ? rage.who.body : null;
  }

  get bodies(): Character[] {
    return this.people.filter(({ slot }) => slot !== null).map(({ body }) => body);
  }

  /**
   * Behind a black picture: all stand in their rows at the beginning, the others beside the way.
   * core = who marches from the start, the two old people first; hot = who gets angry at each stone.
   */
  gather(core: Character[], hot: Character[], throwers: Character[]): void {
    const { folk } = this;
    this.goes = false;
    this.hot = hot;
    this.throwers = throwers;
    this.people = core.map((body, i) => ({ body, slot: i, placard: null, beat: (i * 0.37) % 1 }));
    JOINERS.forEach(({ who, near, at }, i) => {
      const body = folk.find(who, new THREE.Vector3(near[0], 0, near[1]));
      folk.call(body);
      this.stand(body, at[0], at[1], 0);
      this.people.push({ body, slot: null, placard: null, beat: (i * 0.61 + 0.2) % 1 });
    });
    this.hold();
    // the second and the third row carry the placards
    this.placards.forEach((placard, i) => {
      const who = this.people[FIRST_ROW + i];
      placard.root.visible = who?.slot != null;
      if (who?.slot != null) who.placard = placard;
    });
    folk.guests = [...this.people.map(({ body }) => body), ...throwers];
    this.begin(0, 0);
    for (const one of this.people)
      if (one.slot === null) one.body.root.rotation.y = wayTo(one.body.root.position, this.route.at(this.beside(one)));
  }

  /** Once more from shortly before the stone that has made somebody angry. */
  again(): { x: number; z: number; turned: number } {
    const i = Math.min(this.thrown, THROWS.length - 1);
    this.begin(Math.max(0, THROWS[i].gone - BACK), i);
    this.goes = true;
    return this.route.at(this.gone + 1.5, LANE * 2.2);
  }

  private begin(gone: number, thrown: number): void {
    this.gone = gone;
    this.thrown = thrown;
    this.pace = 0;
    this.rage = this.flees = this.answer = null;
    this.quiet = 4;
    this.shouts.stop();
    this.stone.hide();
    for (const { body, slot } of this.people) {
      if (slot === null) continue;
      const { x, z, turned } = this.place(slot);
      this.stand(body, x, z, turned);
    }
    this.throwers.forEach((body, k) => {
      const [x, z] = THROWS[k].from;
      this.stand(body, x, z, wayTo({ x, z }, this.route.at(THROWS[k].gone)));
      body.root.visible = k >= thrown;
    });
  }

  private stand(body: Character, x: number, z: number, turned: number): void {
    body.root.position.set(x, this.game.groundAt(x, z), z);
    body.root.rotation.y = turned;
    body.going = 0;
    body.play("idle", 0);
    body.setAnimationSpeed(1);
  }

  /** Behind a cut: the whole march has come so far. */
  bringTo(gone: number): void {
    this.goes = false;
    this.begin(gone, THROWS.length);
  }

  /** Where somebody with this place walks now. */
  private place(slot: number): { x: number; z: number; turned: number } {
    if (slot < FIRST_ROW) return this.route.at(this.gone, (0.5 - slot) * LANE * 1.05);
    const i = slot - FIRST_ROW;
    return this.route.at(this.gone - ROW * (1 + Math.floor(i / IN_ROW)), (1 - (i % IN_ROW)) * LANE);
  }

  /** The point of the way that is next to somebody who has not joined. */
  private beside({ body }: Marcher): number {
    return this.route.nearest(body.root.position, 0, this.route.length).gone;
  }

  // ---- every frame of the march ----

  update(dt: number): MarchNews | null {
    const { people } = this;
    let news = this.joins() ? ("joined" as MarchNews) : null;
    news = this.stones(dt) ?? news;
    this.goesOn(dt);
    for (const one of people) this.move(one, dt);
    keepApart(people.map(({ body }) => body), ROOM);
    this.makeRoom();
    for (const { body } of people) body.root.position.y = this.game.groundAt(body.root.position.x, body.root.position.z);
    this.flight(dt);
    this.call(dt);
    if (!this.rage && this.gone >= this.route.length - 0.1) return "arrived";
    return news;
  }

  /** Whether Shanto is so near that they follow. */
  get led(): boolean {
    const { x, z } = this.hero.root.position;
    const front = this.route.at(this.gone);
    return Math.hypot(front.x - x, front.z - z) < LEADS;
  }

  private goesOn(dt: number): void {
    const wants = this.goes && !this.rage && this.led ? PACE : 0;
    this.pace = THREE.MathUtils.damp(this.pace, wants, 3, dt);
    this.gone = Math.min(this.route.length, this.gone + this.pace * dt);
  }

  /** Nobody pushes into Shanto: who comes too near to him steps aside. */
  private makeRoom(): void {
    const { x, z } = this.hero.root.position;
    for (const { body } of this.people) {
      const at = body.root.position;
      const far = Math.hypot(at.x - x, at.z - z);
      if (far >= ROOM || far < 1e-4) continue;
      at.x = x + ((at.x - x) / far) * ROOM;
      at.z = z + ((at.z - z) / far) * ROOM;
    }
  }

  private joins(): boolean {
    if (!this.goes || this.rage) return false;
    const at = this.hero.root.position;
    let news = false;
    for (const one of this.people) {
      if (one.slot !== null || one.body.root.position.distanceTo(at) > INVITES) continue;
      one.slot = this.size - 1;
      news = true;
    }
    return news;
  }

  private move(one: Marcher, dt: number): void {
    const { body, slot } = one;
    const at = body.root.position;
    if (this.rage?.who === one && this.rage.part !== "throws") return this.storms(one, dt);
    if (slot === null) {
      walk(body, 0, dt);
      // he watches how they come
      const { x, z } = this.route.at(this.gone);
      if (Math.hypot(x - at.x, z - at.z) < 16) turn(body, wayTo(at, { x, z }), dt, 2.5);
      return;
    }
    const goal = this.place(slot);
    const far = Math.hypot(goal.x - at.x, goal.z - at.z);
    if (far < 0.07 && this.pace < 0.1) {
      walk(body, 0, dt);
      const turned = this.rage ? wayTo(at, this.throwers[this.rage.i].root.position) : goal.turned;
      return turn(body, turned, dt, 3);
    }
    // near his place he walks with the others, from farther away he comes to it
    const pace = Math.min(HURRIES, this.pace * 0.92 + far * 1.5);
    walk(body, pace, dt, true);
    const step = Math.min(far, body.going * dt);
    if (far > 1e-4) {
      at.x += ((goal.x - at.x) / far) * step;
      at.z += ((goal.z - at.z) / far) * step;
    }
    turn(body, far > 0.45 ? wayTo(at, goal) : goal.turned, dt, 5);
  }

  // ---- the stones ----

  private stones(dt: number): MarchNews | null {
    if (this.stone.update(dt)) AudioManager.get().playEffect("bump.mp3", 0.5, 0.1);
    const { rage } = this;
    if (!rage) {
      const next = THROWS[this.thrown];
      if (!this.goes || !next || this.gone < next.gone) return null;
      const who = this.people.find(({ body }) => body === this.hot[this.thrown])!;
      this.rage = { who, i: this.thrown, part: "throws", time: 0 };
      return null;
    }
    const before = rage.time;
    rage.time += dt;
    const thrower = this.throwers[rage.i];
    if (rage.part === "throws") {
      const leaves = SWING * LEAVES;
      if (before < leaves && rage.time >= leaves) {
        const from = thrower.pose.worldPosition("RightHandMiddle1", new THREE.Vector3());
        const to = rage.who.body.root.position.clone();
        to.addScaledVector(from.clone().sub(to).setY(0).normalize(), 1);
        to.y = this.game.groundAt(to.x, to.z);
        this.stone.fly(from, to);
      }
      if (rage.time < SWING + 0.5) return null;
      Object.assign(rage, { part: "thinks", time: 0 });
      return "rage";
    }
    const { body } = rage.who;
    if (rage.part === "cools") {
      if (rage.time < COOLS) return null;
      this.rage = null;
      this.thrown++;
      return null;
    }
    if (this.hero.root.position.distanceTo(body.root.position) < HOLDS) {
      Object.assign(rage, { part: "cools", time: 0 });
      this.flees = rage.i;
      return "calm";
    }
    if (rage.part === "thinks" && rage.time > RAGE.thinks - RAGE.less * this.temper) rage.part = "runs";
    return body.root.position.distanceTo(thrower.root.position) < BLOWS ? "fight" : null;
  }

  /** The angry one turns to the man with the stone, runs to him, or stands before Shanto again. */
  private storms({ body }: Marcher, dt: number): void {
    const rage = this.rage!;
    const at = body.root.position;
    const to = rage.part === "cools" ? this.hero.root.position : this.throwers[rage.i].root.position;
    turn(body, wayTo(at, to), dt, 7);
    walk(body, rage.part === "runs" ? RAGE.pace + RAGE.more * this.temper : 0, dt);
  }

  /** When nobody comes to blows with him, he runs away. */
  private flight(dt: number): void {
    if (this.flees === null) return;
    const body = this.throwers[this.flees];
    const [x, z] = THROWS[this.flees].away;
    const at = body.root.position;
    const far = Math.hypot(x - at.x, z - at.z);
    turn(body, wayTo(at, { x, z }), dt, 6);
    walk(body, far > 0.6 ? 4.2 : 0, dt);
    at.y = this.game.groundAt(at.x, at.z);
    if (far < 0.6) this.flees = null;
  }

  // ---- calls and hands ----

  /** Shanto calls, and all answer. */
  private call(dt: number): void {
    if (this.rage) this.quiet = Math.max(this.quiet, 3);
    this.quiet -= dt;
    if (this.answer !== null && (this.answer -= dt) <= 0) {
      this.answer = null;
      this.shouts.on = true;
      this.time = 0;
      this.onAnswer(this.calls++);
    }
    this.time += dt;
    if (this.time > CALLS.long) this.shouts.on = false;
    if (this.quiet > 0 || !this.goes || this.pace < 0.4) return;
    this.quiet = CALLS.every;
    this.answer = CALLS.answer;
    this.onCall(this.calls);
  }

  /** Somebody else makes the voices: i = how many calls there have been. */
  onCall: (i: number) => void = () => {};
  onAnswer: (i: number) => void = () => {};

  /** All shout and lift their arms, also in a film. */
  shout(on: boolean): void {
    this.shouts.on = on;
  }

  /** After everybody moved: placards and fists. */
  finish(dt: number): void {
    this.beatTime += dt;
    const shouts = this.shouts.update(dt, 7);
    const { camera } = this.game;
    for (const { body, slot, placard, beat } of this.people) {
      if (slot === null || body.resting) {
        if (placard) placard.root.visible = false;
        continue;
      }
      const { x, y, z } = body.root.position;
      const eye = Math.hypot(camera.position.x - x, camera.position.y - y - CHEST, camera.position.z - z);
      const seen = eye > LENS || this.rage?.who.body === body;
      body.root.visible = seen;
      const pulse = 0.5 + 0.5 * Math.sin(this.beatTime * 8.5 + beat * 1.6);
      const calm = this.angry !== body;
      if (placard) {
        placard.root.visible = seen;
        carryPlacard(body, placard, shouts * pulse, Math.sin(this.beatTime * 1.9 + beat * 6));
      } else if (calm && slot >= FIRST_ROW) raiseFist(body, shouts * (0.72 + 0.28 * pulse));
    }
    const { rage } = this;
    if (rage?.part === "throws") throwArm(this.throwers[rage.i], rage.time / SWING);
  }

  /** Something else happens: they all stand and wait. */
  halt(dt: number): void {
    for (const { body } of this.people) walk(body, 0, dt);
    for (const body of this.throwers) walk(body, 0, dt);
  }

  /** Those who sit by the way when they are at home, and all others, play only for the march. */
  hold(): void {
    for (const { body } of this.people) this.folk.act(body, true);
  }

  /** The march is over: call it behind a black picture. */
  leave(): void {
    this.goes = false;
    this.rage = null;
    this.shouts.stop();
    this.stone.hide();
    for (const placard of this.placards) placard.root.visible = false;
    for (const { body } of this.people) {
      this.folk.act(body, false);
      this.folk.bringHome(body);
    }
    this.people = [];
    this.throwers = [];
    this.folk.guests = [];
  }
}
