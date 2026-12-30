import * as THREE from "three";
import { AudioManager } from "../../audio/AudioManager";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import type { CampFire } from "../../world/props/CampFire";
import type { RiceVan } from "../../world/props/RiceVan";
import type { VideoCamera } from "../../world/props/VideoCamera";
import type { ValopurWorld } from "../../world/valopur/ValopurWorld";
import type { Point } from "../../world/valopur/plan";
import type { Cycling } from "../Cycling";
import type { Resting } from "../Resting";
import type { Screen, ShopVisit } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { useMissions } from "../missionStore";
import { explain } from "../learned";
import { CaptiveScene } from "./CaptiveScene";
import type { Place } from "./Crew";
import { EndCrew } from "./EndCrew";
import { EndFight } from "./EndFight";
import { EndThings } from "./EndThings";
import { EndingScene } from "./EndingScene";
import type { Family } from "./Family";
import { FreedScene } from "./FreedScene";
import { MissionPlay } from "./MissionPlay";
import { OrphanedScene } from "./OrphanedScene";
import type { StormLight } from "./StormFilm";
import { TrackScene } from "./TrackScene";
import { CAMP, CAPTIVE, HOME, LOST, VAN } from "./end";
import { MISSIONS } from "./missions";

/** The steps of this mission. */
const [TRACKS, CAPTURED, FIGHT, HOUSE, SPEECH] = [0, 1, 2, 3, 4];
/** So far from the house of Raju he hears the shot. */
const HEARS = 72;

/** What other missions have made, and this one needs once more. */
export interface LeaderThings {
  camera: VideoCamera;
  fire: CampFire;
  van: RiceVan;
  light: StormLight;
}

/**
 * Mission প, জনতার নেতা, the last one: Shanto frees Mitu, loses Raju and Kalu in one night, and
 * speaks to his village. Nobody can shoot what he has begun.
 */
export class LeaderMission extends MissionPlay {
  protected readonly parts: (ShopVisit | null)[];
  private readonly host: Game;
  private readonly hero: Player;
  private readonly folk: Townsfolk;
  private readonly world: ValopurWorld;
  private readonly others: LeaderThings;
  private readonly things: EndThings;
  private readonly screen: Screen;
  private readonly rest: Resting;
  private readonly crew: EndCrew;
  private readonly fight: EndFight;
  private readonly mitu: Character;
  private readonly people: Character[];
  private loading: Promise<void> | null = null;
  /** Who sits on the chair, and pictures until the ropes are laid round him. */
  private tied: { who: Character; left: number } | null = null;
  private heard = false;

  /** Makes everything that this mission brings to the village, before the graphics card gets it. */
  static prepare(game: Game, world: ValopurWorld, camera: VideoCamera): EndThings {
    return new EndThings(game, world, camera);
  }

  constructor(
    game: Game,
    hero: Player,
    folk: Townsfolk,
    family: Family,
    world: ValopurWorld,
    things: EndThings,
    others: LeaderThings,
    screen: Screen,
    rest: Resting,
    cycling: Cycling,
  ) {
    super(game, 20);
    this.host = game;
    this.hero = hero;
    this.folk = folk;
    this.world = world;
    this.things = things;
    this.others = others;
    this.screen = screen;
    this.rest = rest;
    this.mitu = family.mitu;
    const near = ([x, z]: Point) => new THREE.Vector3(x, 0, z);
    const cast = {
      kalu: folk.find("goon2", near([12.5, 34.5])),
      mitu: family.mitu,
      teacher: folk.find("master_moshai", near([11.2, -57.4])),
      rahim: folk.find("farmer", near([36.2, -127])),
      majhi: folk.find("majhi", near([81.4, -48.6])),
    };
    this.people = Object.values(cast);
    this.crew = new EndCrew(game, world);
    const { crew, letter, mitu } = this;
    const { chair } = things;
    const { fire, van, camera, light } = others;
    this.fight = new EndFight(game, hero, crew, chair, fire, van);
    const mark = (step: number) => {
      const [x, z] = MISSIONS[this.index].steps[step].at;
      return new THREE.Vector3(x, game.groundAt(x, z), z);
    };
    this.parts = [
      new TrackScene(game, hero, screen, mark(TRACKS), letter, folk, cycling, crew, cast.kalu, camera, light),
      new CaptiveScene(game, hero, screen, mark(CAPTURED), letter, folk, cycling, crew, mitu),
      new FreedScene(game, hero, screen, mark(FIGHT), letter, folk, this.fight, mitu, chair, () => crew.show()),
      new OrphanedScene(game, hero, screen, mark(HOUSE), letter, folk, cycling, crew, mitu, chair, light),
      new EndingScene(game, hero, screen, mark(SPEECH), letter, folk, cycling, crew, cast, things, world, light),
    ];
  }

  /** The people of this mission come, if a saved game goes on in it. */
  async resume(): Promise<void> {
    const { now, over } = useMissions.getState();
    if (now === this.index && !over) await this.load();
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

  override get hint(): string | null {
    return this.fight.active ? explain("fight", "1 2 3 ঘুষি, 4 লাথি, 5 চেপে ধরে ব্লক") : null;
  }

  // ---- the steps ----

  protected begin(step: number): void {
    const { fight, crew, things, others, folk, world } = this;
    // a game that is loaded begins in his bed: the two men wait there once more
    if (this.rest.lies && step === FIGHT) return useMissions.getState().back(CAPTURED);
    if (fight.active) fight.end();
    if (crew.loaded) crew.show();
    this.home();
    this.setNight(step < SPEECH);
    folk.takeField(step === SPEECH);
    world.meeting.here = step === SPEECH;
    things.marks.root.visible = step === TRACKS;
    this.lies(step === TRACKS);
    const captured = step === CAPTURED || step === FIGHT;
    others.fire.gather(captured ? this.on(CAMP) : null);
    this.parks(captured);
    this.heard = false;
    if (captured) this.seats(this.mitu, CAPTIVE);
    else things.chair.root.visible = false;
    void this.load().then(() => {
      if (this.step !== step) return;
      if (captured) crew.show(...crew.men);
      if (step === CAPTURED) crew.men.forEach((man, i) => crew.line(man, i ? [59.2, -81.0, 2.4] : [56.3, -82.2, 2.9]));
      if (step === FIGHT) this.tryAgain();
      if (step === HOUSE) {
        crew.show(crew.raju);
        this.seats(crew.raju, HOME);
      }
    });
    this.showWay();
  }

  protected during(step: number): void {
    this.crew.hideFar();
    if (step !== HOUSE || this.heard || !this.crew.loaded || this.screen.view.film) return;
    const { x, z } = this.hero.root.position;
    const gap = Math.hypot(x - HOME[0], z - HOME[1]);
    if (gap > HEARS) return;
    this.heard = true;
    AudioManager.get().playEffect("shot-far.mp3", gap > HEARS / 2 ? 0.8 : 1);
  }

  protected end(): void {
    const { fight, crew, things, others, folk, world } = this;
    if (fight.active) fight.end();
    this.hero.health.refill();
    if (crew.loaded) crew.show();
    this.home();
    this.setNight(false);
    folk.takeField(false);
    world.meeting.here = false;
    things.marks.root.visible = things.chair.root.visible = false;
    things.clear();
    this.lies(false);
    others.fire.gather(null);
    this.parks(false);
  }

  private on([x, z]: Point): THREE.Vector3 {
    return new THREE.Vector3(x, this.host.groundAt(x, z), z);
  }

  private setNight(on: boolean): void {
    const { world, folk } = this;
    if (on) {
      if (!world.night) world.setHour("night");
    } else if (world.night || world.evening) world.setHour("day");
    folk.setNight(on);
  }

  /** Everybody is where he usually is. */
  private home(): void {
    const { folk } = this;
    this.tied = null;
    for (const who of this.people) {
      folk.act(who, false);
      folk.keep(who, false);
      folk.bringHome(who);
    }
  }

  /** Somebody is tied to the chair; the ropes follow when the picture shows him as he sits. */
  private seats(who: Character, [x, z, turned]: Place): void {
    const { folk, things } = this;
    const { chair } = things;
    const at = this.on([x, z]);
    if (who === this.mitu) {
      folk.call(who);
      folk.act(who, true);
      folk.keep(who, true);
    }
    who.going = 0;
    who.root.position.copy(at);
    who.root.rotation.set(0, turned, 0);
    who.play("sit", 0);
    chair.stand(at.x, at.y, at.z, turned);
    chair.loosen();
    chair.root.visible = true;
    this.tied = { who, left: 3 };
  }

  /** The camera of Mitu lies on the lane. */
  private lies(on: boolean): void {
    const { camera } = this.others;
    if (!on) {
      if (camera.visible && !this.screen.view.film) camera.visible = false;
      return;
    }
    camera.visible = true;
    camera.filming = false;
    const at = this.on(LOST);
    camera.root.position.set(at.x, at.y + 0.045, at.z);
    camera.root.rotation.set(0, 0.8, Math.PI / 2);
    camera.root.updateMatrixWorld(true);
    // its strap lies beside it
    camera.wear([at.clone().add({ x: 0.2, y: 0.006, z: 0.13 }), at.clone().add({ x: 0.27, y: 0.006, z: 0.05 })]);
  }

  private parks(on: boolean): void {
    const { van } = this.others;
    van.loaded = !on;
    van.solid = true;
    van.root.visible = on;
    van.stand(on ? VAN.x : 0, on ? this.host.groundAt(VAN.x, VAN.z) : -50, on ? VAN.z : -300, on ? VAN.turned : 0);
  }

  finish(dt: number, free: boolean): void {
    if (this.step === null) return;
    const { tied, things } = this;
    if (tied && !tied.who.resting && tied.left-- === 0) things.chair.tie(tied.who);
    if (this.fight.active && free) this.fight.update(dt);
  }

  dispose(): void {
    this.things.dispose();
  }
}
