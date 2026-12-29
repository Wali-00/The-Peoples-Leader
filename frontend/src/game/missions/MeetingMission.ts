import * as THREE from "three";
import type { Game } from "../../engine/Game";
import type { Player } from "../../entities/Player";
import type { CampFire } from "../../world/props/CampFire";
import { Lantern } from "../../world/props/Lantern";
import { Pliers } from "../../world/props/Pliers";
import type { VideoCamera } from "../../world/props/VideoCamera";
import { SHANTO_CYCLE } from "../../world/valopur/places";
import type { Point } from "../../world/valopur/plan";
import type { ValopurWorld } from "../../world/valopur/ValopurWorld";
import type { Cycling } from "../Cycling";
import type { Resting } from "../Resting";
import type { Failure, Screen, ShopVisit } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { useGuide } from "../guideStore";
import { useMissions } from "../missionStore";
import { BedScene } from "./BedScene";
import type { Family } from "./Family";
import { Filming } from "./Filming";
import { InviteScene } from "./InviteScene";
import { MeetingCrew } from "./MeetingCrew";
import { MeetingScene, type MeetingThings } from "./MeetingScene";
import { MissionPlay } from "./MissionPlay";
import { RetryScene } from "./RetryScene";
import { SummonsScene } from "./SummonsScene";
import { EVENING, GUESTS, NOON } from "./guests";
import { MISSIONS } from "./missions";

/** The steps of this mission. */
const [SUMMONS, CALLING, MEETING, SLEEP] = [0, 1, 2, 3];
/** The bench of the headman. */
const HEADMAN = new THREE.Vector3(5.14, 0.6, 32.65);
const at = ([x, z]: Point) => new THREE.Vector3(x, 0, z);
/** So many minutes a wrong word to the boatman costs. */
const WASTED = 20;
/** The evening has come before everybody was called. */
const LATE: Failure = {
  title: "সন্ধ্যা হয়ে গেছে",
  text: "সবাইকে ডাকার আগেই সময় শেষ। কাছের জনকে আগে ডাকো, সাইকেল নিলে তাড়াতাড়ি হবে।",
};

/**
 * Mission চ, প্রথম সভা: Shanto has the whole afternoon to call five people to his first meeting,
 * in any order. One minute of the clock is one second of the game.
 */
export class MeetingMission extends MissionPlay {
  protected readonly parts: (ShopVisit | null)[];
  private readonly invites: InviteScene[];
  private readonly late: RetryScene;
  private readonly host: Game;
  private readonly folk: Townsfolk;
  private readonly world: ValopurWorld;
  private readonly things: MeetingThings;
  private readonly screen: Screen;
  private readonly rest: Resting;
  private readonly cycling: Cycling;
  private readonly crew: MeetingCrew;
  private readonly filming: Filming;
  /** While he sleeps after this mission: the people of the next one come. */
  morning: () => Promise<void> = () => Promise.resolve();
  /** Minutes since midnight. */
  private clock = NOON;

  /** Makes everything that stands on the school field, before the graphics card gets it. */
  static async prepare(game: Game, world: ValopurWorld, fire: CampFire): Promise<MeetingThings> {
    const ground = world.meeting;
    await ground.paint();
    const lanterns = Array.from({ length: 4 }, () => new Lantern(world.surfaces));
    const pliers = new Pliers(world.surfaces);
    game.scene.add(ground.root, pliers.root, ...lanterns.map(({ root }) => root));
    game.world.addObstacle(ground);
    return { ground, lanterns, pliers, key: fire.light };
  }

  constructor(
    game: Game,
    hero: Player,
    folk: Townsfolk,
    family: Family,
    world: ValopurWorld,
    things: MeetingThings,
    camera: VideoCamera,
    screen: Screen,
    rest: Resting,
    cycling: Cycling,
  ) {
    super(game, 5);
    this.host = game;
    this.folk = folk;
    this.world = world;
    this.things = things;
    this.screen = screen;
    this.rest = rest;
    this.cycling = cycling;
    this.crew = new MeetingCrew(game, world);
    const { mitu } = family;
    this.filming = new Filming(mitu, camera);
    const { letter, crew, filming } = this;
    const mark = ([x, z]: Point) => new THREE.Vector3(x, game.groundAt(x, z), z);
    const steps = MISSIONS[this.index].steps.map((step) => mark(step.at));
    const headman = folk.find("matbor", HEADMAN);
    const people = {
      mitu,
      teaman: folk.find("dokandar", at([27, -0.2])),
      majhi: folk.find("majhi", at([81.4, -48.6])),
      teacher: folk.find("master_moshai", at([11.2, -57.4])),
      rahim: folk.find("farmer", at([36.2, -127])),
    };
    const mother = folk.find("apa1", at([-49.7, 25.2]));
    this.invites = GUESTS.map(
      ({ id, at: place }) =>
        new InviteScene(
          game, hero, screen, mark(place), letter, folk, cycling, id, people[id],
          id === "mitu" ? mother : undefined,
        ),
    );
    for (const scene of this.invites) scene.onWrong = () => this.spend(WASTED);
    this.late = new RetryScene(game, hero, screen, steps[SUMMONS], Math.PI, cycling, () => this.noon());
    const cast = { ...people, headman, kalu: folk.find("goon2", at([12.5, 34.5])), crew };
    this.parts = [
      new SummonsScene(
        game, hero, screen, steps[SUMMONS], letter, folk, headman, folk.find("henna_dada", HEADMAN),
      ),
      null,
      new MeetingScene(
        game, hero, screen, steps[MEETING], letter, folk, cycling, cast, things, filming, () => this.nightFalls(),
      ),
      new BedScene(
        game, hero, screen, steps[SLEEP], letter, rest,
        "সভা শেষ, অনেক রাত হয়েছে। ঘুমাতে বিছানার পাশে লাল চিহ্নের কাছে যাও",
      ),
    ];
  }

  override get scenes(): ShopVisit[] {
    return [...super.scenes, ...this.invites, this.late];
  }

  override update(): void {
    super.update();
    for (const scene of this.invites)
      scene.marker.visible = this.step === CALLING && !scene.running && scene.called;
  }

  // ---- the steps ----

  protected begin(step: number): void {
    const { rest, folk, things } = this;
    const missions = useMissions.getState();
    if (rest.lies) {
      // a game that is loaded begins in his bed: the afternoon once more, or the morning after
      if (step === MEETING) return missions.back(CALLING);
      if (step === SLEEP) return missions.advance();
    }
    rest.night = step === SLEEP ? { card: "পরদিন সকালে", pass: () => this.morning().then(missions.advance) } : null;
    folk.takeField(step >= CALLING);
    things.ground.here = step >= CALLING;
    if (step < MEETING) things.ground.repair();
    if (step < SLEEP) this.setNight(false);
    // the picture is black now, so nobody notices the work
    if (step === CALLING) void this.crew.load();
    if (step === CALLING) {
      this.noon();
      return useGuide.getState().stop(); // he decides himself where to go first
    }
    if (step !== MEETING) this.screen.set({ clock: null });
    if (step === SUMMONS) this.world.setLate(0);
    this.showWay();
  }

  /** The afternoon begins, and nobody has been called. */
  private noon(): void {
    const missions = useMissions.getState();
    if (missions.step === MEETING) missions.back(CALLING);
    missions.uninvite();
    this.clock = NOON;
    this.world.setLate(0);
    this.screen.set({ clock: NOON });
    const [x, z, turned] = SHANTO_CYCLE;
    if (!this.rest.lies && this.late.running) this.cycling.parkAt(x, z, turned);
  }

  /** Behind the black picture before the meeting. */
  private async nightFalls(): Promise<void> {
    this.screen.set({ clock: null });
    await this.crew.load();
    this.setNight(true);
    await this.host.welcome();
  }

  private setNight(on: boolean): void {
    if (on === this.world.night) return;
    this.world.setHour(on ? "night" : "day");
    this.folk.setNight(on);
  }

  protected during(step: number): void {
    this.crew.hideFar();
    if (step === CALLING && this.invites.every((scene) => !scene.called && !scene.running))
      useMissions.getState().advance();
  }

  protected end(): void {
    this.rest.night = null;
    this.setNight(false);
    this.world.setLate(0);
    this.folk.takeField(false);
    this.things.ground.here = false;
    this.crew.show(false);
    this.screen.set({ clock: null });
  }

  /** So many minutes of the afternoon go by. */
  private spend(minutes: number): void {
    this.clock = Math.min(EVENING, this.clock + minutes);
    this.world.setLate((this.clock - NOON) / (EVENING - NOON));
  }

  finish(dt: number, free: boolean): void {
    const { step } = this;
    if (step === SLEEP || step === MEETING) this.filming.finish(dt);
    if (!free || (step !== CALLING && step !== MEETING)) return;
    this.spend(dt);
    this.screen.set({ clock: Math.floor(this.clock) });
    if (this.clock >= EVENING) this.late.wanted = LATE;
  }

  dispose(): void {
    const { ground, lanterns, pliers } = this.things;
    for (const thing of [ground, pliers, ...lanterns]) thing.dispose();
  }
}
