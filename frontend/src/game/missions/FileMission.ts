import * as THREE from "three";
import type { Game } from "../../engine/Game";
import type { Player } from "../../entities/Player";
import { CutBars } from "../../world/props/CutBars";
import { DamFile } from "../../world/props/DamFile";
import { Footprints } from "../../world/props/Footprints";
import { LockedTrunk } from "../../world/props/LockedTrunk";
import { OfficeClues } from "../../world/props/OfficeClues";
import type { RiceVan } from "../../world/props/RiceVan";
import { vanPlate } from "../../world/props/VanPlate";
import type { ValopurWorld } from "../../world/valopur/ValopurWorld";
import type { Point } from "../../world/valopur/plan";
import type { Cycling } from "../Cycling";
import type { Resting } from "../Resting";
import type { Screen, ShopVisit } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { useGuide } from "../guideStore";
import { explain } from "../learned";
import { useMissions } from "../missionStore";
import { ClueScene } from "./ClueScene";
import { EatenScene } from "./EatenScene";
import type { Family } from "./Family";
import { FileCrew } from "./FileCrew";
import { FileFight } from "./FileFight";
import { LockScene } from "./LockScene";
import { MissionPlay } from "./MissionPlay";
import { ThreatScene } from "./ThreatScene";
import { CODE, TRAIL, TRUNK, VAN } from "./file";
import { MISSIONS } from "./missions";
import { FIGHT_KEYS } from "../openingFight";

/** The steps of this mission. */
const [OFFICE, TRACK, FIGHT, EVENING] = [0, 1, 2, 3];
/** So near to the footprints he sees them; the map shows the way to their beginning from farther away. */
const SEES = 12;
/** The thief has sawn off these bars of the back window of the office. */
const WINDOW = new THREE.Box3(new THREE.Vector3(29.72, 1.4, -42), new THREE.Vector3(30.7, 2.8, -41.4));

export interface FileThings {
  clues: OfficeClues;
  prints: Footprints;
  trunk: LockedTrunk;
  plate: THREE.Mesh;
  bars: CutBars;
}

/**
 * Mission ধ, হারানো ফাইল: the file about the money for the bank is stolen. Shanto follows the
 * thief to the old house at the river and learns who has taken the money.
 */
export class FileMission extends MissionPlay {
  protected readonly parts: (ShopVisit | null)[];
  private readonly host: Game;
  private readonly hero: Player;
  private readonly world: ValopurWorld;
  private readonly things: FileThings;
  private readonly van: RiceVan;
  private readonly rest: Resting;
  private readonly crew: FileCrew;
  private readonly fight: FileFight;
  private loading: Promise<void> | null = null;
  /** The map leads him to the first footprint. */
  private leads = false;

  /** Makes everything that this mission brings to the village, before the graphics card gets it. */
  static prepare(game: Game, world: ValopurWorld, van: RiceVan): FileThings {
    const file = new DamFile();
    const things = {
      clues: new OfficeClues(),
      prints: new Footprints(TRAIL, (x, z) => world.ground(x, z)),
      trunk: new LockedTrunk(file),
      plate: vanPlate(CODE),
      bars: new CutBars(game.scene, WINDOW),
    };
    things.plate.visible = false;
    van.root.add(things.plate);
    const { clues, prints, trunk } = things;
    for (const thing of [clues.root, prints.root, trunk.root, file.root, file.page]) {
      game.scene.add(thing);
      world.air.follow(thing);
    }
    const [x, z] = TRUNK;
    trunk.stand(x, world.ground(x, z), z);
    game.world.addObstacle(trunk);
    return things;
  }

  constructor(
    game: Game,
    hero: Player,
    folk: Townsfolk,
    family: Family,
    world: ValopurWorld,
    things: FileThings,
    van: RiceVan,
    screen: Screen,
    rest: Resting,
    cycling: Cycling,
  ) {
    super(game, 18);
    this.host = game;
    this.hero = hero;
    this.world = world;
    this.things = things;
    this.van = van;
    this.rest = rest;
    this.crew = new FileCrew(game, world);
    const { letter, crew } = this;
    const { clues, trunk } = things;
    this.fight = new FileFight(game, hero, crew, trunk, van);
    const at = ([x, z]: Point) => new THREE.Vector3(x, 0, z);
    const mark = (step: number) => {
      const [x, z] = MISSIONS[this.index].steps[step].at;
      return new THREE.Vector3(x, game.groundAt(x, z), z);
    };
    const office = [folk.find("rakib", at([30.4, -39.22])), folk.find("dokandar", at([30.1, -37.45]))];
    this.parts = [
      new ClueScene(game, hero, screen, mark(OFFICE), letter, folk, cycling, crew, clues, office),
      new LockScene(game, hero, screen, mark(TRACK), letter, folk, cycling, crew, trunk),
      new EatenScene(game, hero, screen, mark(FIGHT), letter, folk, this.fight, trunk.file, () => crew.show()),
      new ThreatScene(
        game, hero, screen, mark(EVENING), letter, folk, cycling, crew, family.mitu, trunk.file,
        folk.find("apa2", at([-6.2, 49.6])),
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
    return `চোর দুইজন। ${super.advice}`;
  }

  override get hint(): string | null {
    if (this.fight.active) return explain("strike", FIGHT_KEYS);
    if (this.step !== TRACK) return null;
    const { x, z } = this.hero.root.position;
    // near the trunk its own words help
    if (Math.hypot(x - TRUNK[0], z - TRUNK[1]) < 12) return null;
    return this.offTrail < SEES ? "মাটিতে কাদার ছাপ ধরে এগোও" : null;
  }

  // ---- the steps ----

  protected begin(step: number): void {
    const { fight, crew, things, van, world } = this;
    // a game that is loaded begins in his bed: the thieves come once more
    if (this.rest.lies && step === FIGHT) return useMissions.getState().back(TRACK);
    if (fight.active) fight.end();
    if (crew.loaded) crew.show();
    if (step === EVENING) {
      if (!world.evening) world.setHour("evening");
    } else if (world.evening || world.night) world.setHour("day");
    things.clues.root.visible = step === OFFICE;
    things.bars.gone = step <= TRACK;
    things.prints.root.visible = step <= TRACK;
    const there = step === TRACK || step === FIGHT;
    const { trunk, plate } = things;
    trunk.root.visible = plate.visible = there;
    if (there) {
      van.loaded = false;
      van.solid = true;
      van.stand(VAN.x, this.host.groundAt(VAN.x, VAN.z), VAN.z, VAN.turned);
      van.root.visible = true;
      trunk.set(step === FIGHT ? 1 : 0);
      trunk.turnWheels(step === FIGHT ? CODE : 0);
      // it is in his hands as soon as he has won
      trunk.fill();
    } else this.vanLeaves();
    this.leads = false;
    void this.load().then(() => {
      if (this.step !== FIGHT || step !== FIGHT) return;
      crew.show(...crew.men);
      this.tryAgain();
    });
    if (step === TRACK) useGuide.getState().stop();
    else this.showWay();
  }

  private vanLeaves(): void {
    const { van, things } = this;
    things.trunk.file.hide();
    van.loaded = true;
    van.root.visible = false;
    van.stand(0, -50, -300, 0);
  }

  /** Metres to the nearest footprint. */
  private get offTrail(): number {
    const { x, z } = this.hero.root.position;
    return Math.min(...TRAIL.map(([px, pz]) => Math.hypot(px - x, pz - z)));
  }

  /** The map helps only somebody who does not see the footprints. */
  protected during(step: number): void {
    this.crew.hideFar();
    if (step !== TRACK) return;
    const lost = this.offTrail > (this.leads ? SEES : SEES + 6);
    if (lost === this.leads) return;
    this.leads = lost;
    if (lost) useGuide.getState().lead({ name: "চোরের পায়ের ছাপ", icon: this.letter, at: TRAIL[0] });
    else useGuide.getState().stop();
  }

  protected end(): void {
    const { fight, crew, things, world } = this;
    if (fight.active) fight.end();
    this.hero.health.refill();
    if (crew.loaded) crew.show();
    things.clues.root.visible = things.prints.root.visible = things.trunk.root.visible = things.plate.visible = false;
    things.bars.gone = false;
    this.vanLeaves();
    if (world.evening) world.setHour("day");
  }

  finish(dt: number, free: boolean): void {
    if (this.fight.active && free) this.fight.update(dt);
  }

  dispose(): void {
    const { clues, prints, trunk } = this.things;
    for (const thing of [clues, prints, trunk]) thing.dispose();
  }
}
