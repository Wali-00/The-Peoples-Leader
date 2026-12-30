import * as THREE from "three";
import { AudioManager } from "../../audio/AudioManager";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import { type BambooBridge, HOLE } from "../../world/valopur/BambooBridge";
import type { Point } from "../../world/valopur/plan";
import type { Cycling } from "../Cycling";
import type { Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { explain } from "../learned";
import { walk } from "../steer";
import { type Story, until, wait } from "../story";
import { BridgeWalk, handInHand } from "./bridgeWalk";
import type { ChoiceCrew } from "./ChoiceCrew";
import { Action } from "./FilmScene";
import { TalkScene } from "./TalkScene";
import { SAYS } from "./choiceLines";

const [EAST, WEST] = [Math.PI / 2, -Math.PI / 2];
/** Before the bridge: Shanto comes from the lane, the mother waits beside it. */
const HERO: { from: Point; at: Point } = { from: [71.2, -11.5], at: [73, -11.1] };
export const MOTHER: Point = [74.1, -12.35];
/** The girl does not dare to go on or back. */
export const GIRL = 85.55;
/** Here he begins and ends, and here he stands when he takes her hand, along the bridge. */
const START = 76.1;
const REACH = HOLE.from - 0.32;
/** She goes so far behind him. */
const BEHIND = 0.86;
/** Her leap over the hole: to here, so high, in so many seconds. */
const LEAP = { to: HOLE.from - 0.28, high: 0.24, seconds: 0.62 };

/** Mission ত, second step: a girl is stuck on the bridge of bamboo, and Shanto brings her back. */
export class SakoScene extends TalkScene {
  readonly name = "sako";
  override readonly ridesIn = true;
  private readonly cycling: Cycling;
  private readonly crew: ChoiceCrew;
  private readonly mother: Character;
  private readonly bridge: BambooBridge;
  private readonly walking: BridgeWalk;
  /** Where he is on the bridge, along x; null = he is not on it. */
  private along: number | null = null;
  private leads = false;
  /** The player keeps the balance just now. */
  private plays = false;
  private readonly spreads = new Action();
  /** They hold hands over the hole, or on the way back. */
  private readonly holds = new Action();

  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    mark: THREE.Vector3,
    letter: string,
    folk: Townsfolk,
    cycling: Cycling,
    crew: ChoiceCrew,
    mother: Character,
    bridge: BambooBridge,
  ) {
    super(game, hero, screen, mark, letter, folk, [
      { body: mother, seated: false },
      { body: crew.girl, seated: false, stranger: true },
    ]);
    this.cycling = cycling;
    this.crew = crew;
    this.mother = mother;
    this.bridge = bridge;
    this.walking = new BridgeWalk(bridge);
    this.stage.room = 4;
    this.axis.set(0, 0, 1);
  }

  hint(at: THREE.Vector3): string | null {
    const near = this.tmp.subVectors(at, this.marker.root.position).length() < 12;
    return near && this.marker.shown ? "সাঁকোর সামনে লাল চিহ্নের কাছে যাও" : null;
  }

  protected override halt(): void {
    if (this.cycling.busy) this.cycling.halt();
    else super.halt();
  }

  protected override settle(): void {
    if (this.cycling.busy) this.cycling.parkAt(69.4, -14.6, 0.9);
  }

  // ---- the story ----

  protected *visit(): Story {
    const { crew } = this;
    yield* this.open();
    yield* until(() => crew.loaded);
    yield* this.calls();
    yield* this.cross(false);
    yield* this.takesHer();
    yield* this.cross(true);
    yield* this.thanks();
    yield* this.close([72.4, -11.2], WEST);
  }

  /** The mother calls him, and one sees the girl. */
  private *calls(): Story {
    const { hero, mother, film, screen } = this;
    const { girl } = this.crew;
    this.crew.show(girl);
    this.sits();
    this.put(mother, MOTHER, WEST);
    this.put(hero, HERO.from, EAST);
    this.face(mother, hero);
    this.look(hero, mother);
    this.feel("worried", mother, girl);
    this.feel("worried", hero);
    film.shoot([69.6, 2.2, -8.7], [69.9, 2.15, -8.8], [77, 0.9, -11.3], 46, 5);
    this.send(hero, HERO.at, 1.7);
    yield* wait(0.3);
    screen.set({ black: false });
    yield* until(() => !this.walks(hero));
    this.face(hero, mother);
    yield* wait(0.1);
    yield* this.tell(mother, hero, SAYS.stuck, "worried");
    this.face(mother, girl);
    this.face(hero, girl);
    film.shoot([82.3, 1.75, -8.4], [82.6, 1.65, -8.6], [85, 0.62, -11], 38, 3);
    yield* wait(2.4);
    screen.set({ black: true });
    yield* wait(0.5);
  }

  /** She crouches behind the hole. */
  private sits(): void {
    const { girl } = this.crew;
    const { middle } = this.bridge;
    this.put(girl, [GIRL, middle], WEST);
    girl.play("crouch", 0);
    this.lies(girl);
  }

  /** The player goes over the bridge; when he falls he begins again at this end. */
  private *cross(leads: boolean): Story {
    const { hero, walking, screen, game } = this;
    const { girl } = this.crew;
    const [from, to] = leads ? [LEAP.to - 0.95, START] : [START, REACH];
    const way = Math.sign(to - from);
    this.leads = leads;
    this.lies(hero);
    this.look(hero, null);
    this.look(girl, null);
    this.spreads.on = true;
    let slipped = false;
    for (;;) {
      this.along = from;
      this.place(way);
      hero.play("idle", 0);
      if (leads) girl.play("idle", 0);
      walking.begin();
      yield* wait(0.2);
      screen.set({ black: false, film: false, part: "walk", balance: { lean: walking.lean, leads } });
      this.plays = true;
      let falls = false;
      for (let t = 0; (this.along - to) * way < 0 && !falls; ) {
        const dt = yield;
        t += dt;
        // he gets a moment to see what is going on
        if (t < 0.8) walking.rest(dt, 0.4);
        else falls = walking.update(dt, game.input, leads);
        this.along += way * walking.pace * dt;
        const keys = explain("balance", "W চেপে হাঁটো, A আর D চেপে ভারসাম্য রাখো");
        const slow = slipped && t < 6 ? "থেমে দাঁড়ালে সাঁকো কম দোলে। একটু একটু করে এগোও" : null;
        screen.set({ hint: slow ?? keys });
      }
      this.plays = false;
      screen.set({ hint: null, balance: null, part: "busy" });
      if (!falls) break;
      slipped = true;
      AudioManager.get().playEffect("splash.mp3", 0.5);
      screen.set({ black: true });
      yield* wait(0.8);
    }
    screen.set({ film: true });
    hero.balance(0);
    walking.begin();
  }

  /** He stretches out his hand, and she leaps over the hole. */
  private *takesHer(): Story {
    const { hero, film, screen, bridge } = this;
    const { girl } = this.crew;
    this.along = REACH;
    this.place(1);
    hero.play("idle", 0.2);
    this.spreads.on = false;
    girl.play("idle", 0.4);
    girl.root.position.x = GIRL - 0.28;
    film.shoot([84.5, 1.62, -7.5], [84.5, 1.55, -7.7], [84.3, 0.92, -11], 36, 5);
    this.look(hero, girl);
    this.look(girl, hero);
    this.feel("calm", hero);
    yield* wait(0.7);
    this.holds.on = true;
    yield* wait(1.1);
    this.feel("surprised", girl);
    const from = girl.root.position.x;
    for (let t = 0; t < LEAP.seconds; t += yield) {
      const k = Math.min(1, t / LEAP.seconds);
      girl.root.position.x = from + (LEAP.to - from) * k;
      girl.root.position.y = hero.ground(LEAP.to, bridge.middle) + Math.sin(k * Math.PI) * LEAP.high;
      this.along = REACH - 0.62 * k;
      this.place(1);
    }
    girl.root.position.set(LEAP.to, hero.ground(LEAP.to, bridge.middle), bridge.middle);
    AudioManager.get().playEffect("step.mp3", 0.5);
    this.feel("happy", girl, hero);
    yield* wait(1);
    screen.set({ black: true });
    yield* wait(0.5);
    // on the way back he goes first
    this.look(hero, null);
    this.look(girl, null);
  }

  /** On firm ground. */
  private *thanks(): Story {
    const { hero, mother, film, screen, bridge } = this;
    const { girl } = this.crew;
    screen.set({ black: true });
    yield* wait(0.5);
    this.along = null;
    this.spreads.stop();
    this.holds.stop();
    bridge.sway(0);
    for (const who of [hero, girl]) {
      this.stands(who);
      who.play("idle", 0);
    }
    this.put(hero, [72.2, -11.1], EAST);
    this.put(mother, [73.6, -11.9], WEST);
    this.put(girl, [73.55, -10.95], WEST);
    this.face(hero, mother);
    this.face(mother, hero);
    this.face(girl, hero);
    this.feel("happy", girl, hero);
    film.shoot([69.6, 1.9, -8.6], [69.8, 1.85, -8.8], [73.2, 1.1, -11.4], 40, 4);
    yield* wait(0.3);
    screen.set({ black: false });
    yield* wait(1.4);
    yield* this.tell(mother, hero, SAYS.sako, "worried");
    this.portrait(hero, mother, 3);
    this.feel("worried", hero);
    yield* wait(1.2);
  }

  protected override tidy(): void {
    const { crew, hero, screen, bridge } = this;
    this.along = null;
    bridge.sway(0);
    hero.balance(0);
    this.stands(hero);
    this.stands(crew.girl);
    crew.show();
    screen.set({ balance: null });
  }

  // ---- every frame ----

  /** They stand on the moving floor; way = 1: he looks to the east. */
  private place(way: number): void {
    if (this.along === null) return;
    const { hero, bridge, leads, walking } = this;
    const z = bridge.middle + walking.aside;
    hero.root.position.set(this.along, hero.ground(this.along, bridge.middle), z);
    hero.root.rotation.y = way * EAST;
    if (!leads) return;
    const { girl } = this.crew;
    const x = this.along - way * BEHIND;
    girl.root.position.set(x, hero.ground(x, bridge.middle), z);
    girl.root.rotation.y = way * EAST;
  }

  override update(dt: number, free: boolean): boolean {
    const runs = super.update(dt, free);
    if (!runs || this.along === null) return runs;
    const { hero, walking, plays, leads } = this;
    const { girl } = this.crew;
    if (!plays) walking.rest(dt, 0.4);
    girl.root.position.z = this.bridge.middle + walking.aside;
    if (plays) {
      this.place(leads ? -1 : 1);
      walk(hero, walking.pace, dt, true);
      if (leads) walk(girl, walking.pace, dt, true);
      hero.balance(walking.leaning);
    } else hero.root.position.z = girl.root.position.z;
    return runs;
  }

  protected override hands(dt: number): void {
    const { hero, walking, leads, bridge } = this;
    const { girl } = this.crew;
    if (this.along === null) return;
    walking.spread(hero, this.spreads.update(dt, 4), !leads);
    if (leads) handInHand(hero, girl, 1);
    else {
      const holds = this.holds.update(dt, 4);
      if (holds < 0.01) return;
      const middle = (hero.root.position.x + girl.root.position.x) / 2;
      const at = new THREE.Vector3(middle, hero.root.position.y + 0.95, bridge.middle + walking.aside + 0.12);
      hero.pose.bow(0.16 * holds);
      const down = new THREE.Vector3(0, -1, 0.3);
      hero.pose.reach("Right", at.clone().add(new THREE.Vector3(-0.04, 0, 0)), down, holds);
      girl.pose.reach("Left", at.clone().add(new THREE.Vector3(0.04, 0, 0)), down, holds);
      hero.pose.curlFingers("Right", 0.6, holds);
      girl.pose.curlFingers("Left", 0.6, holds);
    }
  }

  override finish(dt: number): void {
    super.finish(dt);
    if (this.running && this.plays) this.follow();
  }

  /** The camera goes along behind him, a little beside the bridge. */
  private follow(): void {
    const { hero, game, leads } = this;
    const way = leads ? -1 : 1;
    const { x, y } = hero.root.position;
    const z = this.bridge.middle;
    const { camera } = game;
    camera.position.set(x - way * (leads ? 4.1 : 3.1), y + (leads ? 2.45 : 2.15), z + (leads ? 0.85 : 0.45));
    camera.lookAt(x + way * 1.7, y + 0.95, z);
    game.setLens(52);
    game.filmLight = leads ? 1.1 : 1.15;
    game.focusPicture(this.tmp.set(x, y + 1.2, z));
  }
}
