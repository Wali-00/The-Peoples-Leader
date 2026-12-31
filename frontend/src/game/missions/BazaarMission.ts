import * as THREE from "three";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import { FruitCrate } from "../../world/props/FruitCrate";
import { Money } from "../../world/props/LetterAndMoney";
import type { VideoCamera } from "../../world/props/VideoCamera";
import { TEA_X } from "../../world/valopur/structures";
import type { Point } from "../../world/valopur/plan";
import type { ValopurWorld } from "../../world/valopur/ValopurWorld";
import type { Resting } from "../Resting";
import type { Screen, ShopVisit } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { explain } from "../learned";
import { useMissions } from "../missionStore";
import type { Villager } from "../villagers";
import { turn, wayTo } from "../steer";
import { AT_SHOP, BazaarCrew, TOGETHER } from "./BazaarCrew";
import { BazaarFight } from "./BazaarFight";
import type { Danger } from "./Brawl";
import { Calls } from "./Calls";
import type { Family } from "./Family";
import { Filming } from "./Filming";
import { JusticeScene } from "./JusticeScene";
import { KeeperScene, TALKS, type Talk } from "./KeeperScene";
import { MissionPlay } from "./MissionPlay";
import { PartyScene } from "./PartyScene";
import { AT_FIGHT, RaidScene } from "./RaidScene";
import { RajuScene } from "./RajuScene";
import { UniteScene } from "./UniteScene";
import { MISSIONS } from "./missions";
import { SAYS } from "./nightLines";
import { FIGHT_KEYS } from "../openingFight";

/** The steps of this mission; before these he listens to the shopkeepers. */
const [UNITE, RAID, FIGHT, PARTY] = [5, 6, 7, 8];
const CRATE: Point = [23.75, 12.05];
/** The bench of the headman. */
const HEADMAN = new THREE.Vector3(5.14, 0.6, 32.65);
/** Those who come when the whole bazaar stands together, and where they usually are. */
const CROWD: [who: Villager, x: number, z: number][] = [
  ["rakib", 8.3, -0.55],
  ["sohel", -3.2, 16.95],
  ["imam_chacha", 2.6, 13.4],
  ["majhi", 3.2, 16.95],
];
/** Seconds that Mitu is silent between two calls. */
const SILENT: Record<Danger, number> = { careful: 13, behind: 9 };

export interface BazaarThings {
  money: Money;
  crate: FruitCrate;
  /** Mitu's video camera; she has it since the last mission. */
  camera: VideoCamera;
}

/**
 * Mission ঙ, বাজারে চাঁদাবাজি: the men of Moti Sardar take money from every shop. Shanto listens
 * to the shopkeepers, decides how to stand up to them, fights Kalu and wins the whole bazaar.
 */
export class BazaarMission extends MissionPlay {
  protected readonly parts: ShopVisit[];
  private readonly host: Game;
  private readonly hero: Player;
  private readonly folk: Townsfolk;
  private readonly world: ValopurWorld;
  private readonly things: BazaarThings;
  private readonly screen: Screen;
  private readonly rest: Resting;
  private readonly mitu: Character;
  private readonly crew: BazaarCrew;
  private readonly fight: BazaarFight;
  private readonly filming: Filming;
  private readonly calls: Calls;
  private loading: Promise<void> | null = null;
  private readonly silent: Record<Danger, number> = { careful: 0, behind: 0 };

  /** Makes the money and the fruit, before the graphics card gets everything. */
  static async prepare(game: Game, world: ValopurWorld, camera: VideoCamera): Promise<BazaarThings> {
    const [x, z] = CRATE;
    const ground = (a: number, b: number) => world.ground(a, b);
    const crate = new FruitCrate(world.surfaces, new THREE.Vector3(x, ground(x, z), z), ground);
    const money = await Money.print();
    game.scene.add(crate.root, money.root);
    game.world.addObstacle(crate);
    return { money, crate, camera };
  }

  constructor(
    game: Game,
    hero: Player,
    folk: Townsfolk,
    family: Family,
    world: ValopurWorld,
    things: BazaarThings,
    screen: Screen,
    rest: Resting,
  ) {
    super(game, 4);
    this.host = game;
    this.hero = hero;
    this.folk = folk;
    this.world = world;
    this.things = things;
    this.screen = screen;
    this.rest = rest;
    const { mitu } = family;
    this.mitu = mitu;
    this.crew = new BazaarCrew(game, world);
    this.fight = new BazaarFight(game, hero, this.crew, things.crate);
    this.fight.onDanger = (danger) => this.warn(danger);
    this.filming = new Filming(mitu, things.camera);
    this.calls = new Calls(game, screen, mitu);
    const { letter, crew, fight, filming } = this;
    const mark = (step: number) => {
      const [x, z] = MISSIONS[this.index].steps[step].at;
      return new THREE.Vector3(x, game.groundAt(x, z), z);
    };
    const teaman = folk.find("dokandar", new THREE.Vector3(TEA_X + 2.3, 0, -0.2));
    const listen = (step: number, keeper: Character, stranger: boolean, talk: Talk) =>
      new KeeperScene(
        game, hero, screen, mark(step), letter, folk, keeper, stranger, talk, () => this.load(),
      );
    const crowd = CROWD.map(([who, x, z]) => folk.find(who, new THREE.Vector3(x, 0, z)));
    const later = () => this.setEvening(true);
    const morning = () => this.setEvening(false);
    this.parts = [
      listen(0, teaman, false, TALKS.tea),
      listen(1, crew.druggist, true, TALKS.druggist),
      listen(2, crew.fruiterer, true, TALKS.fruiterer),
      listen(3, crew.ironman, true, TALKS.ironman),
      new RajuScene(game, hero, screen, mark(4), letter, folk, crew),
      new UniteScene(game, hero, screen, mark(UNITE), letter, folk, crew),
      new RaidScene(
        game, hero, screen, mark(RAID), letter, folk, crew, mitu, filming, things, later,
      ),
      new JusticeScene(
        game, hero, screen, mark(FIGHT), letter, folk, crew, [teaman, ...crowd], mitu, fight,
        filming, things, morning,
      ),
      new PartyScene(
        game, hero, screen, mark(PARTY), letter, folk,
        folk.find("matbor", HEADMAN), folk.find("henna_dada", HEADMAN),
      ),
    ];
  }

  /** The people of this mission come; call it while the picture is black. */
  load(): Promise<void> {
    this.loading ??= this.crew.load().then(() => this.host.welcome());
    return this.loading;
  }

  /** A saved game may go on in this mission. */
  async resume(): Promise<void> {
    const { now, step } = useMissions.getState();
    if (now === this.index && step > 0) await this.load();
  }

  override get fights(): boolean {
    return this.fight.active;
  }

  override tryAgain(): void {
    this.fight.begin();
  }

  override get advice(): string {
    const many = this.crew.united ? "তিনজন" : "চারজন";
    return `কালুরা ${many}। ${super.advice}`;
  }

  // ---- the steps ----

  protected begin(step: number): void {
    const { crew, things, rest, folk, mitu, fight } = this;
    const missions = useMissions.getState();
    // a game that is loaded begins in his bed: the afternoon once more
    if (rest.lies && step === FIGHT) return missions.back(RAID);
    crew.united = missions.united === true;
    if (step === UNITE && !crew.united) return missions.advance();
    if (step > 0) void this.load();
    things.crate.here = step > 0;
    if (step !== FIGHT) things.crate.stand();
    this.setEvening(step === FIGHT);
    const { druggist, fruiterer, ironman } = crew;
    const places = step === UNITE ? TOGETHER : AT_SHOP;
    if (step === 0) crew.arrange([]);
    else if (step === FIGHT) crew.arrange(AT_FIGHT(crew));
    else
      crew.arrange([
        [druggist, places.druggist],
        [fruiterer, places.fruiterer],
        [ironman, places.ironman],
      ]);
    this.filming.carried = step === FIGHT;
    folk.act(mitu, step === FIGHT);
    if (step === FIGHT) {
      this.silent.careful = this.silent.behind = 0;
      this.filming.target = this.hero;
      this.tryAgain();
    } else {
      if (fight.active) fight.end();
      this.release();
    }
    this.showWay();
  }

  /** Late afternoon light, and an empty road for the film and the fight. */
  private setEvening(on: boolean): void {
    if (on !== this.world.evening) this.world.setHour(on ? "evening" : "day");
    this.folk.clearRoad(on);
  }

  protected during(): void {
    const { crew, hero } = this;
    crew.hideFar();
    if (!this.screen.view.film) crew.pushOut(hero.root.position, 0.62);
  }

  protected end(): void {
    if (this.fight.active) this.fight.end();
    this.hero.health.refill();
    this.setEvening(false);
    this.crew.arrange([]);
    this.things.crate.stand();
    this.things.crate.here = false;
    this.release();
  }

  /** Mitu lives her own life again. */
  private release(): void {
    const { folk, mitu } = this;
    this.calls.stop();
    this.filming.carried = false;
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
    if (this.fight.fled) return "পালিয়ে গেলে চলবে না, বাজারে ফিরে যাও";
    return explain("strike", FIGHT_KEYS);
  }

  finish(dt: number, free: boolean): void {
    if (this.step === null) return;
    this.things.crate.update(dt);
    if (this.fight.active && free) this.fightOn(dt);
    if (free) this.crew.finish(dt, this.hero);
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
    const { money, crate } = this.things;
    for (const thing of [money, crate]) thing.dispose();
  }
}
