import * as THREE from "three";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import { Mic } from "../../world/props/Mic";
import { PollVan } from "../../world/props/PollVan";
import { ProofThings } from "../../world/props/ProofThings";
import type { Point } from "../../world/valopur/plan";
import type { ValopurWorld } from "../../world/valopur/ValopurWorld";
import type { Land } from "../CycleDrive";
import type { Cycling } from "../Cycling";
import type { Screen, ShopVisit } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { useGuide } from "../guideStore";
import { useMissions } from "../missionStore";
import { Crowd } from "./Crowd";
import { DebateScene, RING } from "./DebateScene";
import { MissionPlay } from "./MissionPlay";
import { PollCrew } from "./PollCrew";
import { Riders } from "./Riders";
import { StartScene, WAIT } from "./StartScene";
import { TourScene, VAN } from "./TourScene";
import { BAZAAR, NO_CAMPAIGN } from "./campaign";
import { MISSIONS } from "./missions";

/** The steps of this mission. */
const [START, TOUR, DEBATE] = [0, 1, 2];
/** The middle of the ring in the bazaar. */
const MIDDLE: Point = [7.3, 8.3];

export interface PollThings {
  van: PollVan;
  mic: Mic;
  proofs: ProofThings;
}

/**
 * Mission ঢ, ভোটের প্রচার: with a loudspeaker on a van Shanto drives through the village, tells three
 * hamlets what he can really do, and answers the lies of Moti Sardar in the bazaar.
 */
export class PollMission extends MissionPlay {
  protected readonly parts: (ShopVisit | null)[];
  private readonly host: Game;
  private readonly folk: Townsfolk;
  private readonly crew: PollCrew;
  private readonly things: PollThings;
  private readonly riders: Riders;
  private readonly crowd: Crowd;
  private readonly kalu: Character;
  /** Its people come, only once. */
  private loading: Promise<void> | null = null;

  /** Makes everything that this mission brings to the village, before the graphics card gets it. */
  static prepare(game: Game, world: ValopurWorld): PollThings {
    const things = { van: new PollVan(world.surfaces), mic: new Mic(world.surfaces), proofs: new ProofThings() };
    for (const { root } of Object.values(things)) {
      game.scene.add(root);
      world.air.follow(root);
    }
    game.world.addObstacle(things.van);
    return things;
  }

  constructor(
    game: Game,
    hero: Player,
    folk: Townsfolk,
    world: ValopurWorld,
    things: PollThings,
    screen: Screen,
    cycling: Cycling,
    land: Land,
  ) {
    super(game, 13);
    this.host = game;
    this.folk = folk;
    this.things = things;
    const { van, mic, proofs } = things;
    this.crew = new PollCrew(game, world);
    this.riders = new Riders(van, mic);
    this.crowd = new Crowd(folk, (x, z) => game.groundAt(x, z));
    this.kalu = folk.find("goon2", new THREE.Vector3(12.5, 0, 34.5));
    const { letter, crew, kalu, riders, crowd } = this;
    const mark = (step: number) => {
      const [x, z] = MISSIONS[this.index].steps[step].at;
      return new THREE.Vector3(x, game.groundAt(x, z), z);
    };
    this.parts = [
      new StartScene(game, hero, screen, mark(START), letter, folk, cycling, crew, kalu),
      new TourScene(
        game, hero, screen, mark(TOUR), letter, folk, van, riders, land,
        () => cycling.parkAt(20.2, 12.4, -Math.PI / 2),
        () => this.board(),
      ),
      new DebateScene(game, hero, screen, mark(DEBATE), letter, folk, cycling, crew, kalu, crowd, proofs),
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
    const missions = useMissions.getState();
    const { campaign } = missions;
    if (step === START && campaign && (campaign.heard.length > 0 || Object.keys(campaign.pledges).length > 0)) missions.canvass(NO_CAMPAIGN);
    void this.things.van.show(missions.symbol ?? "kite");
    this.clears();
    this.parks(true);
    this.folk.keep(this.kalu, true);
    void this.load().then(() => this.step === step && this.appear(step));
    this.showWay();
  }

  protected during(): void {
    this.crew.hideFar();
  }

  protected end(): void {
    this.clears();
    this.crew.show();
    this.parks(false);
    this.folk.keep(this.kalu, false);
    this.folk.bringHome(this.kalu);
    useGuide.getState().setSigns(null);
  }

  /** Nobody sits on the van, and the bazaar is as always. */
  private clears(): void {
    const { folk, riders, crowd } = this;
    riders.alight();
    if (crowd.bodies.length > 0) {
      crowd.dismiss();
      folk.clearRoad(false);
    }
    folk.guests = [];
  }

  private parks(on: boolean): void {
    const { van } = this.things;
    const [x, z, turned] = VAN;
    van.stand(x, this.host.groundAt(x, z), z, turned);
    van.root.visible = on;
    van.solid = true;
  }

  /** Who is in the village at this step. */
  private appear(step: number): void {
    const { crew, folk, kalu, crowd } = this;
    const { raju, sardar, men } = crew;
    if (step === TOUR) return this.board();
    if (step === DEBATE) {
      crew.show(raju, sardar, ...men);
      folk.clearRoad(true);
      crowd.gather(BAZAAR.map(([who, [x, z], at]) => [folk.find(who, new THREE.Vector3(x, 0, z)), at]), MIDDLE);
      crowd.target = new THREE.Vector3(RING.sardar[0], 1.6, RING.sardar[1]);
      crew.stand(sardar, [...RING.sardar, Math.PI / 2]);
      men.forEach((man, i) => crew.stand(man, [...RING.men[i], Math.PI / 2]));
      this.stands(RING.kalu, RING.raju);
      folk.guests = [kalu, raju, sardar, ...men, ...crowd.bodies];
      return;
    }
    crew.show(raju);
    this.stands(WAIT.kalu, WAIT.raju);
    folk.guests = [kalu, raju];
  }

  /** Kalu and Raju wait here and look to the west. */
  private stands(kalu: Point, raju: Point): void {
    const { crew, folk, host } = this;
    crew.stand(crew.raju, [...raju, -Math.PI / 2]);
    folk.call(this.kalu);
    const { root } = this.kalu;
    root.position.set(kalu[0], host.groundAt(...kalu), kalu[1]);
    root.rotation.y = -Math.PI / 2;
  }

  /** Both sit on the van. */
  private board(): void {
    const { crew, folk, kalu, riders } = this;
    if (!crew.loaded || riders.aboard) return;
    crew.show(crew.raju);
    folk.call(kalu);
    folk.act(kalu, true);
    folk.guests = [];
    riders.board(kalu, crew.raju);
  }

  finish(dt: number): void {
    if (this.step === null) return;
    const { van } = this.things;
    if (this.host.camera.position.distanceTo(van.root.position) < 60) van.flutter(dt);
    this.riders.finish(dt);
    if (this.step !== DEBATE) return;
    this.crowd.update(dt);
    this.crowd.finish(dt);
  }

  dispose(): void {
    const { van, mic, proofs } = this.things;
    van.dispose();
    mic.dispose();
    proofs.dispose();
  }
}
