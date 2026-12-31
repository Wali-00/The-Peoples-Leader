import * as THREE from "three";
import { AudioManager } from "../../audio/AudioManager";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import { CampFire } from "../../world/props/CampFire";
import { VideoCamera } from "../../world/props/VideoCamera";
import { SHANTO_CYCLE } from "../../world/valopur/places";
import { DEN_FIRE, type Point } from "../../world/valopur/plan";
import type { ValopurWorld } from "../../world/valopur/ValopurWorld";
import type { Cycling } from "../Cycling";
import type { Resting } from "../Resting";
import type { Screen, ShopVisit } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { useGuide } from "../guideStore";
import { explain } from "../learned";
import { useMissions } from "../missionStore";
import { loudness, turn, wayTo } from "../steer";
import { BedScene } from "./BedScene";
import type { Danger } from "./Brawl";
import { Calls } from "./Calls";
import { DenCrew } from "./DenCrew";
import { DenFight } from "./DenFight";
import { DenScene } from "./DenScene";
import type { Family } from "./Family";
import { FarewellScene } from "./FarewellScene";
import { FetchScene } from "./FetchScene";
import { Filming } from "./Filming";
import { MissionPlay } from "./MissionPlay";
import { PlanScene } from "./PlanScene";
import { VictoryScene } from "./VictoryScene";
import { MISSIONS } from "./missions";
import { SAYS } from "./nightLines";
import { FIGHT_KEYS } from "../openingFight";

/** The steps of this mission. */
const [PLAN, WAITING, FETCH, RIDE, FIGHT, HOME, SLEEP] = [0, 1, 2, 3, 4, 5, 6];
/** Mitu waits here, beside the lane, and looks out for him. */
const WAIT: { at: Point; turned: number } = { at: [-52.75, 25.7], turned: -1.75 };
/** So near he has to come before she speaks to him. */
const GREETING = 7.5;
/** When Shanto is so far away, the four men are gone and the fire is out. */
const GONE = 62;
/** From here on one hears the fire. */
const CRACKLE = 17;
/** Seconds that she is silent between two calls. */
const SILENT: Record<Danger, number> = { careful: 13, behind: 9 };

export interface NightThings {
  fire: CampFire;
  camera: VideoCamera;
}

/**
 * Mission ঘ, নেশার আসর: on a moonlit night Shanto rides behind the school with Mitu, where
 * four men take drugs at a camp fire. He fights them, and she films it.
 */
export class NightMission extends MissionPlay {
  protected readonly parts: ShopVisit[];
  private readonly hero: Player;
  private readonly folk: Townsfolk;
  private readonly world: ValopurWorld;
  private readonly things: NightThings;
  private readonly screen: Screen;
  private readonly rest: Resting;
  private readonly cycling: Cycling;
  private readonly mitu: Character;
  private readonly crew: DenCrew;
  private readonly fight: DenFight;
  private readonly filming: Filming;
  private readonly calls: Calls;
  private readonly host: Game;
  /** While he sleeps after this mission: the people of the next one come. */
  morning: () => Promise<void> = () => Promise.resolve();
  private greeted = false;
  /** Seconds until she may call out again. */
  private readonly silent: Record<Danger, number> = { careful: 0, behind: 0 };
  /** Where the map leads him now. */
  private led: "place" | "mitu" | null = null;

  /** Makes the camp fire and the video camera, before the graphics card gets everything. */
  static prepare(game: Game, world: ValopurWorld): NightThings {
    const fire = new CampFire(world.surfaces, world.bark);
    const [x, z] = DEN_FIRE;
    fire.root.position.set(x, world.ground(x, z), z);
    const camera = new VideoCamera();
    game.scene.add(fire.root, camera.root, camera.strap, camera.light);
    game.world.addObstacle(fire);
    return { fire, camera };
  }

  constructor(
    game: Game,
    hero: Player,
    folk: Townsfolk,
    family: Family,
    world: ValopurWorld,
    things: NightThings,
    screen: Screen,
    rest: Resting,
    cycling: Cycling,
  ) {
    super(game, 3);
    this.host = game;
    this.hero = hero;
    this.folk = folk;
    this.world = world;
    this.things = things;
    this.screen = screen;
    this.rest = rest;
    this.cycling = cycling;
    const { mitu } = family;
    this.mitu = mitu;
    this.crew = new DenCrew(game, world, things.fire);
    this.fight = new DenFight(game, hero, this.crew, things.fire);
    this.fight.onDanger = (danger) => this.warn(danger);
    this.filming = new Filming(mitu, things.camera);
    this.calls = new Calls(game, screen, mitu);
    const { letter, crew, fight, filming } = this;
    const mark = (step: number) => {
      const [x, z] = MISSIONS[this.index].steps[step].at;
      return new THREE.Vector3(x, game.groundAt(x, z), z);
    };
    this.parts = [
      new PlanScene(game, hero, screen, mark(PLAN), letter, folk, mitu),
      new BedScene(
        game, hero, screen, mark(WAITING), letter, rest,
        "রাতের কাজের আগে একটু ঘুমাও। বিছানার পাশে লাল চিহ্নের কাছে যাও",
      ),
      new FetchScene(game, hero, screen, mark(FETCH), letter),
      new DenScene(game, hero, screen, mark(RIDE), letter, folk, mitu, cycling, crew, filming),
      new VictoryScene(game, hero, screen, mark(FIGHT), letter, folk, mitu, crew, fight, filming),
      new FarewellScene(game, hero, screen, mark(HOME), letter, folk, mitu, cycling),
      new BedScene(game, hero, screen, mark(SLEEP), letter, rest),
    ];
  }

  /** A saved game may go on in this night: then everything is dark before the first picture. */
  async load(): Promise<void> {
    const { now, step } = useMissions.getState();
    if (now === this.index && step >= WAITING && step < HOME) await this.nightFalls();
  }

  override get fights(): boolean {
    return this.fight.active;
  }

  override tryAgain(): void {
    this.fight.begin();
  }

  override get advice(): string {
    return `ওরা চারজন, জোরে মারে। ${super.advice}`;
  }

  // ---- the steps ----

  protected begin(step: number): void {
    const { rest, folk, mitu } = this;
    const missions = useMissions.getState();
    if (rest.lies) {
      // a game that is loaded begins in his bed
      if (step === WAITING) return void this.nightFalls().then(missions.advance);
      if (step === RIDE || step === FIGHT) return missions.back(FETCH);
      if (step >= HOME) return missions.advance();
    }
    rest.night = null;
    if (step === WAITING) rest.night = { card: "রাত হয়েছে", pass: () => this.nightFalls().then(missions.advance) };
    if (step === SLEEP) rest.night = { card: "পরদিন সকালে", pass: () => this.morning().then(missions.advance) };
    this.setNight(step >= FETCH);
    this.led = null;
    if (step < FETCH) this.release();
    if (step === FETCH) {
      const [x, z] = WAIT.at;
      folk.call(mitu);
      mitu.root.position.set(x, mitu.ground(x, z), z);
      mitu.root.rotation.y = WAIT.turned;
      folk.giveBack(mitu);
      folk.keep(mitu, true);
      this.greeted = false;
    }
    this.filming.carried = step >= FETCH && step <= HOME;
    folk.act(mitu, step === FIGHT);
    if (step === FIGHT) {
      this.silent.careful = this.silent.behind = 0;
      this.filming.target = this.hero;
      this.tryAgain();
    } else if (this.fight.active) this.fight.end();
    this.showWay();
  }

  /** While he sleeps, or behind the first picture of a saved game. */
  private async nightFalls(): Promise<void> {
    await this.crew.load();
    this.setNight(true);
    const [x, z, turned] = SHANTO_CYCLE;
    this.cycling.parkAt(x, z, turned);
    await this.host.welcome();
  }

  private setNight(on: boolean): void {
    if (on === this.world.night) return;
    this.world.setHour(on ? "night" : "day");
    this.folk.setNight(on);
    this.things.fire.here = this.things.fire.burning = on;
    this.crew.show(on);
  }

  protected during(step: number): void {
    const { hero, mitu, crew, things, cycling, calls } = this;
    const { position } = hero.root;
    if (step >= FETCH) crew.hideFar();
    const near = mitu.root.position.distanceTo(position);
    const rides = cycling.pillion.carries(mitu);
    if (step === FETCH) {
      if (!this.greeted && near < GREETING) {
        this.greeted = true;
        calls.say(SAYS.come, "happy");
      }
      if (rides && !cycling.pillion.moving) useMissions.getState().advance();
    }
    if (step === RIDE || step === HOME) this.leadTo(rides || near < 6 ? "place" : "mitu");
    if (step >= HOME && things.fire.burning && position.distanceTo(things.fire.root.position) > GONE) {
      things.fire.burning = false;
      crew.show(false);
    }
  }

  /** Without Mitu he first has to go back to her. */
  private leadTo(where: "place" | "mitu"): void {
    if (where === this.led) return;
    this.led = where;
    if (where === "place") return this.showWay();
    const { x, z } = this.mitu.root.position;
    useGuide.getState().lead({ name: "মিতু", icon: this.letter, at: [x, z] });
  }

  protected end(): void {
    this.rest.night = null;
    if (this.fight.active) this.fight.end();
    this.hero.health.refill();
    this.setNight(false);
    this.release();
  }

  /** Mitu lives her own life again. */
  private release(): void {
    const { folk, mitu, cycling } = this;
    this.calls.stop();
    this.filming.carried = false;
    if (cycling.pillion.carries(mitu)) cycling.pillion.alight();
    folk.act(mitu, false);
    folk.keep(mitu, false);
    folk.bringHome(mitu);
  }

  /** Mitu calls out what she sees, but not all the time. */
  private warn(danger: Danger): void {
    if (this.calls.speaking || this.silent[danger] > 0) return;
    this.silent[danger] = SILENT[danger];
    this.calls.say(SAYS[danger], "worried");
  }

  /** What the screen tells him in the fight. */
  private help(): string | null {
    if (this.fight.fled) return "পালিয়ে গেলে চলবে না, আগুনের কাছে ফিরে যাও";
    return explain("strike", FIGHT_KEYS);
  }

  finish(dt: number, free: boolean): void {
    const { fire } = this.things;
    const { camera } = this.host;
    fire.update(dt, camera);
    const loud = fire.burning ? loudness(camera.position, fire.root.position, CRACKLE) : 0;
    AudioManager.get().playNearby("fire.mp3", loud * 0.9);
    if (this.step === null || this.step < FETCH) return;
    if (this.fight.active && free) this.fightOn(dt);
    this.crew.finish(dt);
    this.filming.finish(dt);
    if (free) this.calls.finish(dt);
    else this.calls.stop();
  }

  private fightOn(dt: number): void {
    const { hero, mitu, fight, folk, silent } = this;
    for (const danger of ["careful", "behind"] as const) silent[danger] = Math.max(0, silent[danger] - dt);
    fight.update(dt);
    for (const man of this.crew.men) if (!man.isDead) folk.pushOut(man.root.position, 0.45);
    turn(mitu, wayTo(mitu.root.position, hero.root.position), dt, 4);
    this.screen.set({ hint: this.help() });
  }

  dispose(): void {
    const { fire, camera } = this.things;
    for (const thing of [fire, camera, this.crew]) thing.dispose();
    AudioManager.get().playNearby("fire.mp3", 0);
  }
}
