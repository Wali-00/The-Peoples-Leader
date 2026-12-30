import * as THREE from "three";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import type { CampFire } from "../../world/props/CampFire";
import type { Phone } from "../../world/props/Phone";
import type { RiceVan } from "../../world/props/RiceVan";
import type { VideoCamera } from "../../world/props/VideoCamera";
import type { ValopurWorld } from "../../world/valopur/ValopurWorld";
import type { Point } from "../../world/valopur/plan";
import type { Land } from "../CycleDrive";
import type { Cycling } from "../Cycling";
import type { Screen, ShopVisit } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { useGuide } from "../guideStore";
import { useMissions } from "../missionStore";
import { wayTo } from "../steer";
import { EAST } from "../villagers";
import { Crowd } from "./Crowd";
import type { Family } from "./Family";
import { Filming } from "./Filming";
import { HearthScene } from "./HearthScene";
import { MissionPlay } from "./MissionPlay";
import { MpCrew } from "./MpCrew";
import { Passengers } from "./Passengers";
import { RallyScene } from "./RallyScene";
import { RideScene } from "./RideScene";
import type { VoteThings } from "./VoteMission";
import { WonScene } from "./WonScene";
import { MISSIONS } from "./missions";
import { type Elder, FIRE, PICKUPS, QUEUE, VAN } from "./mp";
import { HEARERS, TABLE, TEACHER, inLine } from "./vote";

/** The steps of this mission. */
const [RALLY, RIDE, WON, HEARTH] = [0, 1, 2, 3];
/** How far the afternoon has gone when all votes are given. */
const LATE = 0.5;

/** What other missions have made, and this one needs once more. */
export interface MpThings extends VoteThings {
  phone: Phone;
  camera: VideoCamera;
  fire: CampFire;
  van: RiceVan;
}

/**
 * Mission ন, বড় নির্বাচন: Shanto answers before the village, brings the old people to the vote and
 * wins. In the night after it somebody takes Mitu away.
 */
export class BigVoteMission extends MissionPlay {
  protected readonly parts: (ShopVisit | null)[];
  private readonly host: Game;
  private readonly folk: Townsfolk;
  private readonly world: ValopurWorld;
  private readonly things: MpThings;
  private readonly screen: Screen;
  private readonly crew: MpCrew;
  private readonly crowd: Crowd;
  private readonly seats: Passengers;
  private readonly teacher: Character;
  private readonly rahim: Character;
  private readonly kalu: Character;
  private readonly mitu: Character;
  private loading: Promise<void> | null = null;

  constructor(
    game: Game,
    hero: Player,
    folk: Townsfolk,
    family: Family,
    world: ValopurWorld,
    things: MpThings,
    screen: Screen,
    cycling: Cycling,
    land: Land,
  ) {
    super(game, 19);
    this.host = game;
    this.folk = folk;
    this.world = world;
    this.things = things;
    this.screen = screen;
    this.mitu = family.mitu;
    const near = ([x, z]: Point) => new THREE.Vector3(x, 0, z);
    this.teacher = folk.find("master_moshai", near([11.2, -57.4]));
    this.rahim = folk.find("farmer", near([36.2, -127]));
    this.kalu = folk.find("goon2", near([12.5, 34.5]));
    this.crew = new MpCrew(game, world);
    this.crowd = new Crowd(folk, (x, z) => game.groundAt(x, z));
    this.seats = new Passengers(things.van);
    const { letter, crew, crowd, teacher, rahim, kalu, mitu, seats } = this;
    const mark = (step: number) => {
      const [x, z] = MISSIONS[this.index].steps[step].at;
      return new THREE.Vector3(x, game.groundAt(x, z), z);
    };
    this.parts = [
      new RallyScene(
        game, hero, screen, mark(RALLY), letter, folk, cycling, crew,
        { teacher, rahim, majhi: folk.find("majhi", near([81.4, -48.6])), kalu, mitu },
        world.meeting, new Filming(mitu, things.camera),
      ),
      new RideScene(
        game, hero, screen, mark(RIDE), letter, folk, world, things.van, seats, land,
        { rahim, granny: crew.granny, jakir: crew.jakir },
        { parks: () => cycling.parkAt(18.6, -47.4, 0), waits: (elders) => this.waits(elders) },
      ),
      new WonScene(
        game, hero, screen, mark(WON), letter, folk, crew, { teacher, kalu, mitu }, crowd, things, things.phone,
        () => this.evening(),
      ),
      new HearthScene(game, hero, screen, mark(HEARTH), letter, folk, cycling, crew, kalu, mitu, things.fire),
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
    const { folk, world, things, rahim } = this;
    this.clears();
    folk.takeField(step < HEARTH);
    // nobody walks before the van: today everybody goes to the vote
    folk.clearRoad(step === RIDE);
    this.setNight(step === HEARTH);
    world.setLate(step === WON ? LATE : 0);
    world.meeting.here = step === RALLY;
    const { ground } = things;
    ground.here = ground.railed = step === RIDE || step === WON;
    ground.calls("জাতীয় সংসদ নির্বাচন");
    ground.fill(step === WON ? 0.8 : 0.45);
    this.parks(step === RIDE || step === WON);
    this.campfire(step === HEARTH);
    folk.keep(rahim, step === RIDE);
    if (ground.here) this.votes(step);
    void this.load().then(() => this.step === step && this.appear(step));
    this.showWay();
  }

  protected during(): void {
    this.crew.hideFar();
  }

  protected end(): void {
    const { folk, world, things, crew } = this;
    this.clears();
    crew.show();
    this.setNight(false);
    world.setLate(0);
    world.meeting.here = things.ground.here = false;
    this.parks(false);
    this.campfire(false);
    folk.keep(this.rahim, false);
    for (const body of [this.teacher, this.rahim, this.kalu, this.mitu]) folk.bringHome(body);
    folk.takeField(false);
    folk.clearRoad(false);
    this.screen.set({ clock: null, hours: null, riders: null });
    useGuide.getState().setSigns(null);
  }

  private setNight(on: boolean): void {
    const { world, folk } = this;
    if (on) {
      if (!world.night) world.setHour("night");
    } else if (world.night || world.evening) world.setHour("day");
    folk.setNight(on);
  }

  /** Nobody sits on the van, and nobody waits in the line. */
  private clears(): void {
    const { folk, seats, crowd, teacher, rahim, kalu, mitu } = this;
    seats.alight();
    if (crowd.bodies.length > 0) crowd.dismiss();
    for (const who of [rahim, kalu, mitu]) {
      folk.act(who, false);
      folk.keep(who, false);
      folk.bringHome(who);
    }
    folk.keep(teacher, false);
    folk.guests = [];
  }

  private parks(on: boolean): void {
    const { van } = this.things;
    van.loaded = !on;
    van.solid = true;
    van.root.visible = on;
    const [x, z, turned] = on ? VAN : [0, -300, 0];
    van.stand(x, on ? this.host.groundAt(x, z) : -50, z, turned);
  }

  private campfire(on: boolean): void {
    const [x, z] = FIRE;
    this.things.fire.gather(on ? new THREE.Vector3(x, this.host.groundAt(x, z), z) : null);
  }

  /** The teacher leads the election, and people stand in the line; the old ones are the first. */
  private votes(step: number): void {
    const { folk, teacher, crowd, host, rahim } = this;
    folk.keep(teacher, true);
    folk.call(teacher);
    teacher.play("idle", 0);
    const [x, z] = TEACHER;
    teacher.root.position.set(x, host.groundAt(x, z), z);
    teacher.root.rotation.y = EAST;
    const before = step === WON ? 3 : 0;
    const line: [Character, Point][] = QUEUE.map(([who, [hx, hz]], i) => [folk.find(who, new THREE.Vector3(hx, 0, hz)), inLine(i + before)]);
    if (step === WON) line.unshift([rahim, inLine(0)]);
    crowd.gather(line, TABLE);
  }

  /** Who of the crew is in the village at this step. */
  private appear(step: number): void {
    const { crew, folk, teacher, crowd } = this;
    const { raju, granny, jakir } = crew;
    if (step === RIDE) return this.waits(["rahim", "granny", "jakir"]);
    if (step === WON) {
      for (const [who, i] of [[granny, 1], [jakir, 2]] as const) crew.stand(who, [...inLine(i), -EAST]);
      crew.show(granny, jakir);
      folk.guests = [teacher, granny, jakir, ...crowd.bodies];
      return;
    }
    if (step === HEARTH) return this.friends();
    crew.show();
    if (step === RALLY) crew.show(raju);
    crew.stand(raju, [-1.2, -66.2, -0.3]);
  }

  /** They sit at the fire already when he comes. */
  private friends(): void {
    const { crew, folk, kalu, mitu, things } = this;
    crew.show(crew.raju);
    [kalu, crew.raju, mitu].forEach((who, i) => {
      if (who !== crew.raju) {
        folk.call(who);
        folk.act(who, true);
        folk.keep(who, true);
      }
      const { at, turn } = things.fire.seat(i + 1);
      who.root.position.copy(at);
      who.root.rotation.set(0, turn, 0);
      who.going = 0;
      who.play("sit", 0);
    });
    folk.guests = [kalu, crew.raju, mitu];
  }

  /** Beside the road these wait for the van; the others sit on it. */
  private waits(elders: Elder[]): void {
    const { crew, folk, rahim, host, teacher, crowd } = this;
    if (!crew.loaded) return;
    crew.show(crew.granny, crew.jakir);
    folk.call(rahim);
    folk.act(rahim, true);
    const bodies: Record<Elder, Character> = { rahim, granny: crew.granny, jakir: crew.jakir };
    for (const who of elders) {
      const { waits, van } = PICKUPS[who];
      const { root } = bodies[who];
      bodies[who].play("idle", 0);
      root.position.set(waits[0], host.groundAt(...waits), waits[1]);
      root.rotation.set(0, wayTo(root.position, { x: van[0], z: van[1] }), 0);
    }
    folk.guests = [...elders.map((who) => bodies[who]), teacher, ...crowd.bodies];
  }

  /** Behind the black picture before the result. */
  private evening(): void {
    const { folk, crowd, world, things } = this;
    world.setLate(0);
    world.setHour("evening");
    things.ground.railed = false;
    things.ground.fill(1);
    crowd.dismiss();
    crowd.gather(HEARERS.map(([who, [x, z], at]) => [folk.find(who, new THREE.Vector3(x, 0, z)), at]), [-3.7, -62.1]);
  }

  finish(dt: number): void {
    const { step, things, crowd, seats, host } = this;
    if (step === null) return;
    if (things.ground.here && host.camera.position.distanceTo(things.ground.slot) < 60) things.ground.update(dt);
    if (crowd.bodies.length > 0) {
      crowd.update(dt);
      crowd.finish(dt);
    }
    seats.finish(dt);
  }

  dispose(): void {
    // everything belongs to the missions that have made it
  }
}
