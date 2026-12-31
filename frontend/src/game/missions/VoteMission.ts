import * as THREE from "three";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import { BallotSlip } from "../../world/props/BallotSlip";
import { Garland } from "../../world/props/Garland";
import { TallySheet } from "../../world/props/TallySheet";
import { VotePlace } from "../../world/props/VotePlace";
import type { Point } from "../../world/valopur/plan";
import type { ValopurWorld } from "../../world/valopur/ValopurWorld";
import type { Cycling } from "../Cycling";
import type { Resting } from "../Resting";
import type { Screen, ShopVisit } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { useGuide } from "../guideStore";
import { explain } from "../learned";
import { useMissions } from "../missionStore";
import { CheckScene } from "./CheckScene";
import { Crowd } from "./Crowd";
import type { Family } from "./Family";
import { GuardScene, WATCHES } from "./GuardScene";
import { MissionPlay } from "./MissionPlay";
import { ResultScene } from "./ResultScene";
import { VoteCrew } from "./VoteCrew";
import { GUARDS, VoteFight } from "./VoteFight";
import { VoteScene } from "./VoteScene";
import { MISSIONS } from "./missions";
import { HEARERS, QUEUE, TABLE, TEACHER, inLine } from "./vote";
import { FIGHT_KEYS } from "../openingFight";

/** The steps of this mission. */
const [VOTE, CHECK, GUARD, FIGHT] = [0, 1, 2, 3];
/** How far the afternoon has gone when the men of Moti Sardar come. */
const LATE = 0.55;
const EAST = Math.PI / 2;

export interface VoteThings {
  ground: VotePlace;
  slip: BallotSlip;
  sheet: TallySheet;
  garland: Garland;
}

/**
 * Mission ণ, ভোটের দিন: Shanto votes, finds the false voters, keeps the ballot box safe from the men
 * of Moti Sardar, and in the evening the village has a new chairman.
 */
export class VoteMission extends MissionPlay {
  protected readonly parts: (ShopVisit | null)[];
  private readonly host: Game;
  private readonly folk: Townsfolk;
  private readonly world: ValopurWorld;
  private readonly things: VoteThings;
  private readonly rest: Resting;
  private readonly crew: VoteCrew;
  private readonly crowd: Crowd;
  private readonly fight: VoteFight;
  private readonly hero: Player;
  private readonly teacher: Character;
  private readonly kalu: Character;
  private readonly mitu: Character;
  private readonly villagers: Character[];
  /** Its people come, only once. */
  private loading: Promise<void> | null = null;

  /** Makes everything that this mission brings to the village, before the graphics card gets it. */
  static async prepare(game: Game, world: ValopurWorld): Promise<VoteThings> {
    const ground = new VotePlace(world.surfaces, (x, z) => world.ground(x, z));
    await ground.paint();
    const things = { ground, slip: new BallotSlip(), sheet: new TallySheet(), garland: new Garland() };
    for (const { root } of Object.values(things)) {
      game.scene.add(root);
      world.air.follow(root);
    }
    game.world.addObstacle(ground);
    return things;
  }

  constructor(
    game: Game,
    hero: Player,
    folk: Townsfolk,
    family: Family,
    world: ValopurWorld,
    things: VoteThings,
    screen: Screen,
    rest: Resting,
    cycling: Cycling,
  ) {
    super(game, 14);
    this.host = game;
    this.hero = hero;
    this.folk = folk;
    this.world = world;
    this.things = things;
    this.rest = rest;
    this.mitu = family.mitu;
    const at = ([x, z]: Point) => new THREE.Vector3(x, 0, z);
    this.teacher = folk.find("master_moshai", at([11.2, -57.4]));
    this.kalu = folk.find("goon2", at([12.5, 34.5]));
    this.villagers = QUEUE.map(([who, home]) => folk.find(who, at(home)));
    this.crew = new VoteCrew(game, world);
    this.crowd = new Crowd(folk, (x, z) => game.groundAt(x, z));
    this.fight = new VoteFight(game, hero, this.crew, things.ground, [this.kalu, this.crew.raju]);
    const { letter, crew, crowd, teacher, kalu, mitu, villagers, fight } = this;
    const mark = (step: number) => {
      const [x, z] = MISSIONS[this.index].steps[step].at;
      return new THREE.Vector3(x, game.groundAt(x, z), z);
    };
    const { ground, slip } = things;
    this.parts = [
      new VoteScene(game, hero, screen, mark(VOTE), letter, folk, cycling, teacher, ground, slip),
      new CheckScene(
        game, hero, screen, mark(CHECK), letter, folk, cycling, crew, teacher, villagers, ground, () => crowd.dismiss(),
      ),
      new GuardScene(game, hero, screen, mark(GUARD), letter, folk, cycling, crew, teacher, kalu),
      new ResultScene(
        game, hero, screen, mark(FIGHT), letter, folk, crew, { teacher, kalu, mitu }, fight, crowd, things,
        () => this.evening(),
      ),
    ];
  }

  /** The people of this mission come, if a saved game goes on in it. */
  async resume(): Promise<void> {
    if (useMissions.getState().now === this.index) await this.load();
  }

  load(): Promise<void> {
    this.loading ??= this.crew.load().then(() => this.host.welcome());
    return this.loading;
  }

  override get fights(): boolean {
    return this.fight.active;
  }

  override tryAgain(): void {
    this.fight.begin();
  }

  override get advice(): string {
    return `মতির লোক তিনজন। ${super.advice}`;
  }

  override get hint(): string | null {
    if (!this.fight.active) return null;
    if (this.fight.fled) return "বাক্স ফেলে গেলে চলবে না, ভোট কেন্দ্রে ফিরে যাও";
    return explain("strike", FIGHT_KEYS);
  }

  // ---- the steps ----

  protected begin(step: number): void {
    const missions = useMissions.getState();
    // a game that is loaded begins in his bed: the men come once more
    if (this.rest.lies && step === FIGHT) return missions.back(GUARD);
    const { ground } = this.things;
    if (this.fight.active) this.fight.end();
    this.folk.takeField(true);
    this.crowd.dismiss();
    this.world.setHour("day");
    this.world.setLate(step >= GUARD ? LATE : 0);
    ground.calls("ভালোপুর ইউনিয়ন পরিষদ নির্বাচন");
    ground.here = ground.railed = true;
    ground.fill([0.2, 0.45, 0.8, 0.8][step]);
    this.teaches();
    this.folk.keep(this.kalu, step >= GUARD);
    if (step < GUARD) {
      this.folk.bringHome(this.kalu);
      this.crowd.gather(this.villagers.map((body, i) => [body, inLine(i)]), TABLE);
    }
    void this.load().then(() => this.step === step && this.appear(step));
    this.showWay();
  }

  /** The teacher stands behind the table. */
  private teaches(): void {
    const { folk, teacher } = this;
    folk.keep(teacher, true);
    folk.call(teacher);
    teacher.play("idle", 0);
    this.stands(teacher, TEACHER);
  }

  /** Somebody of the village waits here and looks to the gate. */
  private stands({ root }: Character, [x, z]: Point): void {
    root.position.set(x, this.host.groundAt(x, z), z);
    root.rotation.y = EAST;
  }

  /** Who is on the field at this step. */
  private appear(step: number): void {
    const { crew, folk, kalu, teacher, crowd } = this;
    const { raju, sardar, men } = crew;
    if (step < GUARD) {
      crew.show();
      folk.guests = [teacher, ...crowd.bodies];
      return;
    }
    folk.call(kalu);
    this.stands(kalu, GUARDS.kalu);
    if (step === GUARD) {
      crew.show();
      folk.guests = [teacher, kalu];
      return;
    }
    crew.show(raju, sardar, ...men);
    crew.stand(raju, [...GUARDS.raju, EAST]);
    crew.stand(sardar, WATCHES);
    folk.guests = [teacher, kalu, raju, sardar];
    this.tryAgain();
  }

  /** Behind the black picture before the result. */
  private evening(): void {
    const { folk, crowd, world, things } = this;
    world.setLate(0);
    world.setHour("evening");
    things.ground.railed = false;
    things.ground.fill(1);
    crowd.gather(HEARERS.map(([who, [x, z], at]) => [folk.find(who, new THREE.Vector3(x, 0, z)), at]), [-3.7, -62.1]);
  }

  protected during(): void {
    this.crew.hideFar();
  }

  protected end(): void {
    const { fight, folk, crowd, crew, world, things, teacher, kalu, mitu } = this;
    if (fight.active) fight.end();
    this.hero.health.refill();
    crowd.dismiss();
    crew.show();
    world.setLate(0);
    world.setHour("day");
    things.ground.here = false;
    for (const body of [teacher, kalu, mitu]) {
      folk.keep(body, false);
      folk.bringHome(body);
    }
    folk.takeField(false);
    folk.guests = [];
    useGuide.getState().setSigns(null);
  }

  finish(dt: number, free: boolean): void {
    if (this.step === null) return;
    const { ground } = this.things;
    if (this.host.camera.position.distanceTo(ground.slot) < 60) ground.update(dt);
    if (this.crowd.bodies.length > 0) {
      this.crowd.update(dt);
      this.crowd.finish(dt);
    }
    if (this.fight.active && free) this.fight.update(dt);
  }

  dispose(): void {
    for (const thing of Object.values(this.things)) thing.dispose();
  }
}
