import * as THREE from "three";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import type { CampFire } from "../../world/props/CampFire";
import { Driftwood } from "../../world/props/Driftwood";
import { Lantern } from "../../world/props/Lantern";
import { RescueBoat } from "../../world/props/RescueBoat";
import { ShelterGround } from "../../world/props/ShelterGround";
import { StormGround } from "../../world/props/StormGround";
import type { Point } from "../../world/valopur/plan";
import type { ValopurWorld } from "../../world/valopur/ValopurWorld";
import type { Cycling } from "../Cycling";
import type { Screen, ShopVisit } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { useMissions } from "../missionStore";
import type { Family } from "./Family";
import { CYCLE, EAST, GateScene, LEAVES } from "./GateScene";
import { BERTH, JettyScene, MAJHI } from "./JettyScene";
import { MissionPlay } from "./MissionPlay";
import { AFTERWARDS, RescueScene } from "./RescueScene";
import { PLATES, ShelterScene } from "./ShelterScene";
import { StormCrew } from "./StormCrew";
import { MISSIONS } from "./missions";
import { LEVEL } from "./rescues";

/** The steps of this mission. */
const [GATE, WAY, RESCUE, SHELTER] = [0, 1, 2, 3];
/** Before the storm the sky is as black as at the end of the mission before. */
const CLOUDS = 0.8;
/** While he goes to the landing place the water on the lane is only so high, in metres. */
const EARLY = 0.2;

/** Where Shanto and his bicycle are when a game goes on. */
export interface Awake {
  hero: [x: number, z: number, turned: number];
  cycle: [x: number, z: number, turned: number];
}

export interface StormThings {
  ground: StormGround;
  wood: Driftwood;
  boat: RescueBoat;
  shelter: ShelterGround;
  lantern: Lantern;
  key: THREE.PointLight;
}

/**
 * Mission জ, ঝড়ের রাত: the river floods the houses at its bank. Shanto rows a boat through the
 * storm and brings everybody to the school before the water is too high, even Kalu.
 */
export class StormMission extends MissionPlay {
  protected readonly parts: (ShopVisit | null)[];
  private readonly host: Game;
  private readonly folk: Townsfolk;
  private readonly world: ValopurWorld;
  private readonly things: StormThings;
  private readonly screen: Screen;
  private readonly crew: StormCrew;
  private readonly rescue: RescueScene;
  private readonly majhi: Character;
  private loading: Promise<void> | null = null;

  /** Makes everything that this mission brings to the village, before the graphics card gets it. */
  static prepare(game: Game, world: ValopurWorld, fire: CampFire): StormThings {
    const ground = new StormGround(world.timber, (x, z) => world.ground(x, z));
    const wood = new Driftwood(world.bark);
    const boat = new RescueBoat(world.surfaces);
    const shelter = new ShelterGround(world.surfaces, PLATES);
    const lantern = new Lantern(world.surfaces);
    game.scene.add(ground.root, wood.root, boat.root, shelter.root, lantern.root);
    game.world.addObstacle(ground);
    boat.addWalls(game.world);
    return { ground, wood, boat, shelter, lantern, key: fire.light };
  }

  constructor(
    game: Game,
    hero: Player,
    folk: Townsfolk,
    family: Family,
    world: ValopurWorld,
    things: StormThings,
    screen: Screen,
    cycling: Cycling,
  ) {
    super(game, 7);
    this.host = game;
    this.folk = folk;
    this.world = world;
    this.things = things;
    this.screen = screen;
    const crew = new StormCrew(game, world);
    this.crew = crew;
    const at = ([x, z]: Point) => new THREE.Vector3(x, 0, z);
    const mark = (step: number) => {
      const [x, z] = MISSIONS[this.index].steps[step].at;
      return new THREE.Vector3(x, game.groundAt(x, z), z);
    };
    const { mitu } = family;
    const teacher = folk.find("master_moshai", at([11.2, -57.4]));
    this.majhi = folk.find("majhi", at([81.4, -48.6]));
    const people = {
      teacher,
      crew,
      rahim: folk.find("farmer", at([36.2, -127])),
      mother: folk.find("apa1", at([-47.6, 56.9])),
      child: folk.find("chele2", at([48.1, 25.4])),
      wife: folk.find("apa2", at([-6.2, 49.6])),
      kalu: folk.find("goon2", at([12.5, 34.5])),
    };
    const { letter, majhi } = this;
    const { boat, wood, ground, shelter, lantern, key } = things;
    const light = { key, tempest: world.tempest, lantern };
    this.rescue = new RescueScene(
      game, hero, screen, mark(RESCUE), letter, folk, world, people, boat, wood, ground, light,
    );
    this.parts = [
      new GateScene(game, hero, screen, mark(GATE), letter, folk, cycling, mitu, teacher, light, () => this.breaks()),
      new JettyScene(game, hero, screen, mark(WAY), letter, folk, cycling, majhi, boat, light),
      this.rescue,
      new ShelterScene(
        game, hero, screen, mark(SHELTER), letter, folk, cycling, { ...people, mitu, majhi }, shelter, world, light,
        () => this.breaks(), () => this.dawn(),
      ),
    ];
  }

  private load(): Promise<void> {
    this.loading ??= this.crew.load().then(() => this.host.welcome());
    return this.loading;
  }

  /**
   * A saved game may go on in this mission. In the storm nobody wakes up in his bed:
   * gives back where he is then, null = the day has only begun.
   */
  async resume(): Promise<Awake | null> {
    const { now, step } = useMissions.getState();
    if (now !== this.index) return null;
    await this.load();
    if (step === GATE) return null;
    await this.breaks();
    return step === SHELTER ? { hero: AFTERWARDS, cycle: CYCLE } : { hero: [...LEAVES, EAST], cycle: CYCLE };
  }

  // ---- the steps ----

  protected begin(step: number): void {
    const { world, things, rescue } = this;
    const { tempest } = world;
    // he has chosen another mission meanwhile, and the storm is over
    if ((step === WAY || step === RESCUE) && !tempest.on) return useMissions.getState().back(GATE);
    void this.load();
    if (step === GATE) {
      this.dawn();
      world.setLate(0.25);
      world.setStorm(CLOUDS);
    }
    things.ground.here = step === WAY || step === RESCUE;
    things.boat.root.visible = things.boat.lantern.burning = step === WAY;
    if (step === WAY) {
      tempest.flood.level = EARLY;
      things.boat.put(...BERTH);
      this.majhiWaits();
    }
    if (step === RESCUE) rescue.wanted = true;
    if (step === SHELTER) tempest.flood.level = LEVEL.last;
    this.showWay();
  }

  /** Behind a black picture: it is night, the storm breaks, and nobody is out of doors. */
  private async breaks(): Promise<void> {
    const { world, folk } = this;
    if (world.tempest.on) return;
    await this.load();
    world.setHour("night");
    world.setTempest(true);
    folk.setNight(true, true);
    world.tempest.flood.level = EARLY;
    this.things.ground.here = true;
    this.things.boat.root.visible = true;
    await this.host.welcome();
  }

  /** The next morning: everybody is where he belongs. */
  private dawn(): void {
    const { world, folk, crew, majhi, things } = this;
    if (world.night) world.setHour("day");
    folk.setNight(false);
    folk.keep(majhi, false);
    folk.act(majhi, false);
    folk.bringHome(majhi);
    crew.show();
    things.ground.here = things.wood.root.visible = things.boat.root.visible = things.shelter.here = false;
    things.boat.lantern.burning = false;
  }

  /** The old boatman stands beside his boat, and looks for help. */
  private majhiWaits(): void {
    const { folk, majhi, host } = this;
    const [x, z] = MAJHI;
    folk.call(majhi);
    folk.keep(majhi, true);
    majhi.root.position.set(x, host.groundAt(x, z), z);
    majhi.root.rotation.y = -0.9;
    majhi.going = 0;
  }

  protected during(): void {
    this.crew.hideFar();
  }

  protected end(): void {
    this.dawn();
    this.world.setLate(0);
    this.world.setStorm(0);
    this.screen.set({ rescue: null });
  }

  finish(dt: number, free: boolean): void {
    const { step, things, world } = this;
    if (step !== WAY || !world.tempest.on) return;
    // the boat waits at the landing place and moves with the waves
    const { flood } = world.tempest;
    things.boat.float(dt, (x, z) => flood.heaves(x, z), (x, z) => world.ground(x, z));
    if (!free) return;
    const flame = things.boat.flame(new THREE.Vector3());
    world.tempest.lamp.value.set(flame.x, flame.y, flame.z, 1);
  }

  dispose(): void {
    const { boat, wood, shelter, lantern } = this.things;
    for (const thing of [boat, wood, shelter, lantern]) thing.dispose();
  }
}
