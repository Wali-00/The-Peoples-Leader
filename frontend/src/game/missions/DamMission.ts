import * as THREE from "three";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import type { CampFire } from "../../world/props/CampFire";
import { HEAP, RiverDam } from "../../world/props/RiverDam";
import type { ValopurWorld } from "../../world/valopur/ValopurWorld";
import type { Point } from "../../world/valopur/plan";
import type { Cycling } from "../Cycling";
import type { Resting } from "../Resting";
import type { Failure, Screen, ShopVisit } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { useGuide } from "../guideStore";
import { useMissions } from "../missionStore";
import { BreachScene } from "./BreachScene";
import { DamCrew } from "./DamCrew";
import { DamScene } from "./DamScene";
import { DamWork } from "./DamWork";
import type { Family } from "./Family";
import { FiresideScene } from "./FiresideScene";
import { MissionPlay } from "./MissionPlay";
import { RetryScene } from "./RetryScene";
import { FIRE, FULL, HOLES } from "./dam";
import { MISSIONS } from "./missions";

/** The steps of this mission. */
const [DAM, WORK, EVENING] = [0, 1, 2];
/** Dark clouds hang over the river. */
const CLOUDS = 0.78;
/** Rahim stands here while the others carry. */
const RAHIM = [54.6, -110.2, 1.7] as const;
/** Where Shanto begins again, and in a game that is loaded. */
const START: Point = [56.2, -111.6];
/** So far away from the river he has given up. */
const LEAVES = 45;
const FLOODED: Failure = {
  title: "পানি ঢুকে গেছে",
  text: "বস্তা নিয়ে কাছের ফুটাটা আগে বন্ধ করো। একটা ফুটায় দুইটা বস্তা লাগে, কালু আর রাজুও বস্তা আনছে।",
};
const LEFT: Failure = {
  title: "বাঁধ ছেড়ে চলে গেলে",
  text: "বাঁধের কাছে থাকো। সব ফুটা বন্ধ না হলে উত্তর পাড়া ডুবে যাবে।",
};

/** Mission দ, নদীর বাঁধ: the river rises, and Shanto closes the bank with bags of sand. */
export class DamMission extends MissionPlay {
  protected readonly parts: (ShopVisit | null)[];
  private readonly host: Game;
  private readonly hero: Player;
  private readonly folk: Townsfolk;
  private readonly world: ValopurWorld;
  private readonly screen: Screen;
  private readonly dam: RiverDam;
  private readonly fire: CampFire;
  private readonly rest: Resting;
  private readonly crew: DamCrew;
  private readonly work: DamWork;
  private readonly failed: RetryScene;
  private readonly kalu: Character;
  private readonly rahim: Character;
  private loading: Promise<void> | null = null;
  /** The bank is there as this: null = not at all. */
  private state: "high" | "held" | null = null;
  private led = "";

  static prepare(game: Game, world: ValopurWorld): RiverDam {
    const dam = new RiverDam(HOLES);
    game.scene.add(dam.root);
    game.world.addObstacle(dam);
    world.air.follow(dam.root);
    return dam;
  }

  constructor(
    game: Game,
    hero: Player,
    folk: Townsfolk,
    family: Family,
    world: ValopurWorld,
    dam: RiverDam,
    fire: CampFire,
    screen: Screen,
    rest: Resting,
    cycling: Cycling,
  ) {
    super(game, 17);
    this.rest = rest;
    this.host = game;
    this.hero = hero;
    this.folk = folk;
    this.world = world;
    this.screen = screen;
    this.dam = dam;
    this.fire = fire;
    const { letter } = this;
    const on = ([x, z]: Point) => new THREE.Vector3(x, game.groundAt(x, z), z);
    const mark = (step: number) => on(MISSIONS[this.index].steps[step].at);
    const crew = new DamCrew(game, world);
    this.crew = crew;
    this.kalu = folk.find("goon2", new THREE.Vector3(12.5, 0, 34.5));
    this.rahim = folk.find("farmer", new THREE.Vector3(36.2, 0, -127));
    const { kalu, rahim } = this;
    this.work = new DamWork(game, hero, dam, [kalu, crew.raju]);
    this.failed = new RetryScene(game, hero, screen, on(START), -Math.PI / 2, cycling, () => this.work.begin());
    this.parts = [
      new DamScene(game, hero, screen, mark(DAM), letter, folk, cycling, crew, rahim, kalu),
      new BreachScene(
        game, hero, screen, mark(WORK), letter, folk, crew, rahim, kalu, dam, this.work,
        () => this.nightfall(),
      ),
      new FiresideScene(game, hero, screen, mark(EVENING), letter, folk, cycling, crew, kalu, family.mitu, fire),
    ];
  }

  override get scenes(): ShopVisit[] {
    return [...super.scenes, this.failed];
  }

  /** Raju comes, if a saved game goes on in this mission. */
  async resume(): Promise<void> {
    if (useMissions.getState().now === this.index) await this.load();
  }

  load(): Promise<void> {
    this.loading ??= this.crew.load().then(() => this.host.welcome());
    return this.loading;
  }

  /** While he carries bags he neither sits down nor rides away. */
  override get fights(): boolean {
    return this.work.on;
  }

  override get hint(): string | null {
    const { work } = this;
    if (!work.on) return null;
    return work.carrying ? "যেখানে পানি ঢুকছে, বস্তা নিয়ে সেখানে যাও" : "বস্তার স্তূপের কাছে গিয়ে বস্তা নাও";
  }

  // ---- the steps ----

  protected begin(step: number): void {
    // a game that is loaded begins in his bed: he comes to the river once more
    if (this.rest.lies && step === WORK) return useMissions.getState().back(DAM);
    const { folk, kalu, rahim, crew, work, world } = this;
    work.stop();
    this.led = "";
    if (step === EVENING) this.nightfall();
    else {
      this.campfire(false);
      if (world.evening || world.night) world.setHour("day");
      world.setStorm(CLOUDS);
      this.dam.ready(true);
      this.dam.level = 1;
      this.state = "high";
      this.dam.open(2);
      this.dam.open(3);
    }
    const works = step === WORK;
    for (const who of [kalu, rahim]) {
      folk.act(who, works);
      if (works) folk.call(who);
      else folk.bringHome(who);
    }
    folk.guests = works ? [kalu, crew.raju, rahim] : [];
    if (crew.loaded) crew.show(works);
    void this.load().then(() => {
      if (this.step === WORK && works) this.carry();
    });
    if (step !== WORK) this.showWay();
  }

  /** The work begins as soon as Raju is there. */
  private carry(): void {
    const { crew, rahim, host, hero } = this;
    const [x, z, turned] = RAHIM;
    crew.show(true);
    rahim.root.position.set(x, host.groundAt(x, z), z);
    rahim.root.rotation.y = turned;
    // a game that is loaded begins somewhere else
    const { position } = hero.root;
    if (Math.hypot(position.x - HEAP[0], position.z - HEAP[1]) > 12) {
      const [hx, hz] = START;
      position.set(hx, host.groundAt(hx, hz), hz);
      hero.root.rotation.y = -Math.PI / 2;
      host.cameraBehindHero();
    }
    this.work.begin();
  }

  /** Behind a black picture: the danger is over, and somebody has made a fire. */
  private nightfall(): void {
    const { world, dam } = this;
    dam.held();
    this.state = "held";
    world.setStorm(0);
    if (!world.evening) world.setHour("evening");
    this.campfire(true);
  }

  private campfire(on: boolean): void {
    const [x, z] = FIRE;
    this.fire.gather(on ? new THREE.Vector3(x, this.host.groundAt(x, z), z) : null);
  }

  protected during(): void {
    this.crew.hideFar();
  }

  protected end(): void {
    const { work, folk, kalu, rahim, crew, world } = this;
    work.stop();
    this.screen.set({ dam: null });
    folk.guests = [];
    for (const who of [kalu, rahim]) {
      folk.act(who, false);
      folk.bringHome(who);
    }
    if (crew.loaded) crew.show(false);
    this.campfire(false);
    world.setStorm(0);
    if (world.evening) world.setHour("day");
    this.state = null;
  }

  /** The bank stays when the river has gone down. */
  override update(): void {
    super.update();
    if (this.step !== null) {
      this.dam.root.visible = true;
      return;
    }
    const stays = useMissions.getState().done > this.index;
    this.dam.root.visible = stays;
    if (!stays || this.state === "held") return;
    this.dam.held();
    this.state = "held";
  }

  finish(dt: number, free: boolean): void {
    const { work, dam, screen, hero } = this;
    dam.update(dt);
    if (!work.on || this.step !== WORK) {
      if (screen.view.dam) screen.set({ dam: null });
      return;
    }
    if (!free) return work.halt(dt);
    const lost = work.update(dt);
    const { position } = hero.root;
    if (lost) this.failed.wanted = FLOODED;
    else if (Math.hypot(position.x - HEAP[0], position.z - HEAP[1]) > LEAVES) this.failed.wanted = LEFT;
    this.showWork();
  }

  /** The screen and the map change only when there is something new. */
  private showWork(): void {
    const { work, screen } = this;
    const water = Math.min(FULL, Math.floor(work.water));
    const { dam } = screen.view;
    if (!dam || dam.water !== water || dam.left !== work.left) screen.set({ dam: { water, left: work.left } });
    const { goal } = work;
    const led = goal.join();
    if (led === this.led) return;
    this.led = led;
    const name = work.carrying ? "বাঁধের ফুটা" : "বালুর বস্তা";
    useGuide.getState().lead({ name, icon: this.letter, at: goal });
  }

  dispose(): void {
    this.dam.dispose();
  }
}
