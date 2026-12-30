import * as THREE from "three";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import { MudGround } from "../../world/props/MudGround";
import type { RiceVan } from "../../world/props/RiceVan";
import { WorkSite } from "../../world/props/WorkSite";
import type { Point } from "../../world/valopur/plan";
import type { ValopurWorld } from "../../world/valopur/ValopurWorld";
import type { Cycling } from "../Cycling";
import type { Screen, ShopVisit } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { useMissions } from "../missionStore";
import { STROLLS, type Villager } from "../villagers";
import { isFinished } from "./bribe";
import { ChoiceCrew } from "./ChoiceCrew";
import { Crowd } from "./Crowd";
import { DecideScene, SITES } from "./DecideScene";
import { FundsScene } from "./FundsScene";
import { MissionPlay } from "./MissionPlay";
import { KALU, MudScene, RAHIM, STUCK } from "./MudScene";
import { GIRL, MOTHER, SakoScene } from "./SakoScene";
import { MISSIONS } from "./missions";

/** The steps of this mission. */
const [FUNDS, BRIDGE, VAN, DECIDE] = [0, 1, 2, 3];
const WEST = -Math.PI / 2;
/** Where the van is stuck. */
const MUD: [number, number, number, number][] = [
  [STUCK.x, STUCK.z, 1.25, 1.75],
  [STUCK.x - 0.5, STUCK.z + 2.6, 0.7, 0.8],
];
/** Villagers who want to hear what he decides: who, and where he usually is. */
const HEARERS: [who: Villager, home: Point][] = [
  ["apa2", [34.5, -128]],
  ["sohel", [33.2, -29.6]],
  ["majhi", [81.4, -48.6]],
  ["rickshawala", [-98.4, 58]],
  ["matbor", [-7.4, -15]],
];
/** Who usually walks over the bridge of bamboo. */
const WALKER = STROLLS.findIndex(({ path }) => path.some(([x, z]) => x === 92 && z === -11));

export interface ChoiceThings {
  mud: MudGround;
  site: WorkSite;
}

/**
 * Mission ত, রাস্তা না সেতু: the money of the year is enough for one work. Shanto sees the broken bridge
 * and the muddy lane with his own eyes, and then he decides who has to wait.
 */
export class ChoiceMission extends MissionPlay {
  protected readonly parts: (ShopVisit | null)[];
  private readonly host: Game;
  private readonly folk: Townsfolk;
  private readonly world: ValopurWorld;
  private readonly things: ChoiceThings;
  private readonly crew: ChoiceCrew;
  private readonly crowd: Crowd;
  private readonly van: RiceVan;
  private readonly mudScene: MudScene;
  private readonly rahim: Character;
  private readonly kalu: Character;
  private readonly mother: Character;
  /** Nobody else is on the bridge meanwhile. */
  private readonly walker: Character;
  /** Its people come, only once. */
  private loading: Promise<void> | null = null;

  /** Makes everything that this mission brings to the village, before the graphics card gets it. */
  static async prepare(game: Game, world: ValopurWorld): Promise<ChoiceThings> {
    const things = { mud: new MudGround(MUD, "#6b5034"), site: new WorkSite(world.surfaces) };
    await things.site.paint();
    for (const { root } of Object.values(things)) {
      game.scene.add(root);
      world.air.follow(root);
    }
    game.world.addObstacle(things.site);
    return things;
  }

  constructor(
    game: Game,
    hero: Player,
    folk: Townsfolk,
    world: ValopurWorld,
    things: ChoiceThings,
    van: RiceVan,
    screen: Screen,
    cycling: Cycling,
  ) {
    super(game, 15);
    this.host = game;
    this.folk = folk;
    this.world = world;
    this.things = things;
    this.van = van;
    const at = ([x, z]: Point) => new THREE.Vector3(x, 0, z);
    this.rahim = folk.find("farmer", at([36.2, -127]));
    this.kalu = folk.find("goon2", at([12.5, 34.5]));
    this.mother = folk.find("apa1", at([-80.6, -55.6]));
    this.walker = folk.onLanes[WALKER];
    this.crew = new ChoiceCrew(game, world);
    this.crowd = new Crowd(folk, (x, z) => game.groundAt(x, z));
    const { letter, crew, crowd, rahim, kalu, mother } = this;
    const { bamboo } = world;
    const mark = (step: number) => {
      const [x, z] = MISSIONS[this.index].steps[step].at;
      return new THREE.Vector3(x, game.groundAt(x, z), z);
    };
    const office = [folk.find("rakib", at([30.4, -39.2])), folk.find("dokandar", at([30.1, -37.4]))];
    const hearers = HEARERS.map(([who, home]) => folk.find(who, at(home)));
    this.mudScene = new MudScene(game, hero, screen, mark(VAN), letter, folk, cycling, rahim, kalu, van);
    this.parts = [
      new FundsScene(game, hero, screen, mark(FUNDS), letter, folk, cycling, crew, office),
      new SakoScene(game, hero, screen, mark(BRIDGE), letter, folk, cycling, crew, mother, bamboo),
      this.mudScene,
      new DecideScene(
        game, hero, screen, mark(DECIDE), letter, folk, cycling, crew, { rahim, mother, kalu }, hearers, crowd, bamboo,
        things.site,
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

  // ---- the steps ----

  protected begin(step: number): void {
    const { folk, world, things, van, rahim, kalu, mother, walker, crowd } = this;
    crowd.dismiss();
    if (this.crew.loaded) this.crew.show();
    things.site.hide();
    world.bamboo.hole = true;
    folk.keep(walker, true);
    folk.hide(walker);
    this.waits(mother, step === BRIDGE, MOTHER, WEST);
    this.waits(rahim, step === VAN, RAHIM, 0);
    this.waits(kalu, step === VAN, KALU, 0.3);
    things.mud.root.visible = van.root.visible = van.loaded = van.solid = step === VAN;
    if (step === VAN) this.mudScene.putVan(0);
    folk.guests = step === BRIDGE ? [mother] : step === VAN ? [rahim, kalu] : [];
    void this.load().then(() => this.step === step && this.appear(step));
    this.showWay();
  }

  /** Somebody of the village stands where the mission needs him, or he is at home. */
  private waits(body: Character, here: boolean, [x, z]: Point, turned: number): void {
    const { folk, host } = this;
    folk.keep(body, here);
    if (!here) return folk.bringHome(body);
    folk.call(body);
    body.root.position.set(x, host.groundAt(x, z), z);
    body.root.rotation.y = turned;
  }

  /** The girl on the bridge is seen from afar. */
  private appear(step: number): void {
    const { crew, world } = this;
    if (step !== BRIDGE || this.parts[BRIDGE]!.running) return;
    crew.show(crew.girl);
    crew.stand(crew.girl, [GIRL, world.bamboo.middle, WEST]);
    crew.girl.play("crouch", 0);
  }

  protected during(): void {
    this.crew.hideFar();
  }

  protected end(): void {
    const { folk, world, things, van, crew, crowd, rahim, kalu, mother, walker } = this;
    crowd.dismiss();
    crew.show();
    world.bamboo.hole = false;
    world.bamboo.sway(0);
    things.mud.root.visible = van.root.visible = false;
    for (const body of [rahim, kalu, mother, walker]) {
      folk.keep(body, false);
      folk.bringHome(body);
    }
    folk.guests = [];
  }

  override update(): void {
    super.update();
    if (this.step !== null) return;
    // the work goes on after this mission
    const missions = useMissions.getState();
    const { built, done } = missions;
    const { site } = this.things;
    if (!built || done <= this.index || isFinished(missions)) site.hide();
    else if (!site.root.visible) {
      const { board } = SITES[built];
      site.stand(built, board, this.host.groundAt(board[0], board[1]));
    }
  }

  finish(dt: number): void {
    if (this.step === null || this.crowd.bodies.length === 0) return;
    this.crowd.update(dt);
    this.crowd.finish(dt);
  }

  dispose(): void {
    this.things.mud.dispose();
    this.things.site.dispose();
  }
}
