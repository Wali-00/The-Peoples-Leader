import * as THREE from "three";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import { Envelope } from "../../world/props/Envelope";
import type { RiceVan } from "../../world/props/RiceVan";
import { Ribbon, Scissors } from "../../world/props/Ribbon";
import { TestBricks } from "../../world/props/TestBricks";
import type { VideoCamera } from "../../world/props/VideoCamera";
import type { WorkSite } from "../../world/props/WorkSite";
import { BrickRoad } from "../../world/valopur/BrickRoad";
import { ConcreteBridge } from "../../world/valopur/ConcreteBridge";
import type { ValopurWorld } from "../../world/valopur/ValopurWorld";
import type { Point } from "../../world/valopur/plan";
import type { Cycling } from "../Cycling";
import type { Screen, ShopVisit } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { useMissions } from "../missionStore";
import type { Villager } from "../villagers";
import { BribeCrew } from "./BribeCrew";
import { BricksScene } from "./BricksScene";
import { Crowd } from "./Crowd";
import { EnvelopeScene } from "./EnvelopeScene";
import type { Family } from "./Family";
import { Filming } from "./Filming";
import { MissionPlay } from "./MissionPlay";
import { type Friends, RibbonScene } from "./RibbonScene";
import { isFinished } from "./bribe";
import { siteOf } from "./missions";

/** The steps of this mission. */
const [BRICKS, ENVELOPE, OPENS] = [0, 1, 2];
/** Villagers who come when the work is opened: who, and where he usually is. */
const GUESTS: [who: Villager, home: Point][] = [
  ["apa2", [34.5, -128]],
  ["sohel", [33.2, -29.6]],
  ["majhi", [81.4, -48.6]],
  ["rickshawala", [-98.4, 58]],
  ["matbor", [-7.4, -15]],
];

export interface BribeThings {
  bricks: TestBricks;
  envelope: Envelope;
  ribbon: Ribbon;
  scissors: Scissors;
  bridge: ConcreteBridge;
  road: BrickRoad;
}

/**
 * Mission থ, ঘুষের খাম: the contractor builds with bad bricks and offers Shanto two lakh taka.
 * He does not take them, and a month later the bridge or the road is opened.
 */
export class BribeMission extends MissionPlay {
  protected readonly parts: (ShopVisit | null)[];
  private readonly host: Game;
  private readonly world: ValopurWorld;
  private readonly things: BribeThings;
  private readonly site: WorkSite;
  private readonly crew: BribeCrew;
  private readonly crowd: Crowd;
  /** Its people come, only once. */
  private loading: Promise<void> | null = null;

  /** Makes everything that this mission brings to the village, before the graphics card gets it. */
  static async prepare(game: Game, world: ValopurWorld): Promise<BribeThings> {
    const things = {
      bricks: new TestBricks(),
      envelope: new Envelope(),
      ribbon: new Ribbon(world.surfaces),
      scissors: new Scissors(),
      bridge: new ConcreteBridge(world.surfaces),
      road: new BrickRoad((x, z) => world.ground(x, z)),
    };
    await things.bridge.paint();
    for (const { root } of Object.values(things)) {
      game.scene.add(root);
      world.air.follow(root);
    }
    game.world.addObstacle(things.ribbon);
    return things;
  }

  constructor(
    game: Game,
    hero: Player,
    folk: Townsfolk,
    family: Family,
    world: ValopurWorld,
    things: BribeThings,
    site: WorkSite,
    van: RiceVan,
    camera: VideoCamera,
    screen: Screen,
    cycling: Cycling,
  ) {
    super(game, 16);
    this.host = game;
    this.world = world;
    this.things = things;
    this.site = site;
    const at = ([x, z]: Point) => new THREE.Vector3(x, 0, z);
    const { mitu } = family;
    const friends: Friends = {
      mitu,
      kalu: folk.find("goon2", at([12.5, 34.5])),
      rahim: folk.find("farmer", at([36.2, -127])),
      mother: folk.find("apa1", at([-80.6, -55.6])),
    };
    const neighbour: Character = folk.find("apa2", at([-6.2, 49.6]));
    const guests = GUESTS.map(([who, home]) => folk.find(who, at(home)));
    this.crew = new BribeCrew(game, world);
    this.crowd = new Crowd(folk, (x, z) => game.groundAt(x, z));
    const { letter, crew, crowd } = this;
    const mark = () => new THREE.Vector3();
    this.parts = [
      new BricksScene(game, hero, screen, mark(), letter, folk, cycling, crew, things.bricks, site, async () =>
        this.setEvening(true),
      ),
      new EnvelopeScene(
        game, hero, screen, mark(), letter, folk, cycling, crew, mitu, new Filming(mitu, camera), things.envelope,
        neighbour, async () => this.setEvening(false),
      ),
      new RibbonScene(
        game, hero, screen, mark(), letter, folk, cycling, crew, friends, guests, crowd, things.ribbon,
        things.scissors, van,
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
    const { crowd, crew } = this;
    const missions = useMissions.getState();
    // a mission before this one decides it; whoever has never played that gets the bridge
    if (!missions.built) missions.startWork("bridge");
    crowd.dismiss();
    if (crew.loaded) crew.show();
    this.setEvening(step === ENVELOPE);
    this.placeMarks();
    void this.load();
    this.showWay();
  }

  /** Two of the signals are wherever the work is. */
  private placeMarks(): void {
    for (const step of [BRICKS, ENVELOPE, OPENS]) {
      const [x, z] = siteOf(this.index, step, useMissions.getState().built).at;
      const { marker } = this.parts[step]!;
      marker.root.position.set(x, this.host.groundAt(x, z), z);
      this.parts[step]!.stage.at.set(x, 0, z);
    }
  }

  private setEvening(on: boolean): void {
    if (on !== this.world.evening) this.world.setHour(on ? "evening" : "day");
  }

  protected during(): void {
    this.crew.hideFar();
  }

  protected end(): void {
    this.crowd.dismiss();
    if (this.crew.loaded) this.crew.show();
    this.things.ribbon.hide();
    if (this.world.evening) this.world.setHour("day");
  }

  override update(): void {
    super.update();
    const missions = useMissions.getState();
    const { built } = missions;
    const { bridge, road } = this.things;
    const ready = built !== undefined && isFinished(missions);
    bridge.root.visible = ready && built === "bridge";
    this.world.bamboo.root.visible = !bridge.root.visible;
    road.root.visible = ready && built === "road";
    if (ready) this.site.hide();
  }

  finish(dt: number): void {
    if (this.step === null || this.crowd.bodies.length === 0) return;
    this.crowd.update(dt);
    this.crowd.finish(dt);
  }

  dispose(): void {
    const { bricks, envelope, ribbon, scissors } = this.things;
    for (const thing of [bricks, envelope, ribbon, scissors]) thing.dispose();
  }
}
