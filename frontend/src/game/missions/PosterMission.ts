import * as THREE from "three";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import { AccountBook } from "../../world/props/AccountBook";
import type { FalsePosters } from "../../world/props/FalsePoster";
import { Television } from "../../world/props/Television";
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
import { bangla } from "../styles";
import { BookScene } from "./BookScene";
import { Calls } from "./Calls";
import { CatchScene } from "./CatchScene";
import type { Family } from "./Family";
import { Filming } from "./Filming";
import { MissionPlay } from "./MissionPlay";
import { KALU_BLOCKS, PosterChase } from "./PosterChase";
import { PosterCrew } from "./PosterCrew";
import { PressScene } from "./PressScene";
import { ProofScene } from "./ProofScene";
import { RetryScene } from "./RetryScene";
import { TearScene } from "./TearScene";
import { CHASE_START, WatchScene } from "./WatchScene";
import { MISSIONS } from "./missions";
import { SAYS } from "./posterLines";
import { type Bystander, POSTER_SITES } from "./posterSites";

/** The steps of this mission. */
const [TEAR, BOOK, PRESS, WATCH, CHASE, PROOF] = [0, 1, 2, 3, 4, 5];
/** Before his house, the morning after the night. */
const HOME: { at: Point; turned: number } = { at: [-4.9, 47.7], turned: 1.2 };
/** Seconds that the screen says how many posters are down. */
const COUNTS = 4;
/** The picture while he runs through the dark fields. */
const MOONLIGHT = 1.7;
/** So often the map shows anew where Babu is, in seconds. */
const LEADS = 0.6;

const LOST: Failure = {
  title: "বাবু পালিয়ে গেছে",
  text: "বেশি পেছনে পড়ে গেছ। Shift চেপে দৌড়াও, আর তার পিছু ছেড়ো না।",
};

export interface PosterThings {
  posters: FalsePosters;
  book: AccountBook;
  tv: Television;
}

/**
 * Mission ঞ, মিথ্যা পোস্টার: posters say that Shanto has stolen the money of the school. He tears
 * them down, finds out who prints and pastes them, and shows the truth to the whole village.
 */
export class PosterMission extends MissionPlay {
  protected readonly parts: (ShopVisit | null)[];
  private readonly tears: TearScene[];
  private readonly host: Game;
  private readonly hero: Player;
  private readonly folk: Townsfolk;
  private readonly world: ValopurWorld;
  private readonly things: PosterThings;
  private readonly screen: Screen;
  private readonly rest: Resting;
  private readonly cycling: Cycling;
  private readonly crew: PosterCrew;
  private readonly kalu: Character;
  private readonly mitu: Character;
  private readonly chase: PosterChase;
  private readonly caught: CatchScene;
  private readonly failed: RetryScene;
  private readonly filming: Filming;
  private readonly calls: Calls;
  private readonly torn = new Set<Bystander>();
  private counts = 0;
  private sinceLed = 0;
  /** What hangs on the walls now, so that it is changed only once. */
  private shown = "";
  private loading: Promise<void> | null = null;

  /** Makes everything that this mission brings to the village, before the graphics card gets it. */
  static async prepare(game: Game, world: ValopurWorld, posters: FalsePosters): Promise<PosterThings> {
    const [book, tv] = await Promise.all([AccountBook.write(world.surfaces, posters.map), Television.build(world.surfaces)]);
    game.scene.add(posters.root, book.root, tv.root);
    game.world.addObstacle(book);
    return { posters, book, tv };
  }

  constructor(
    game: Game,
    hero: Player,
    folk: Townsfolk,
    family: Family,
    world: ValopurWorld,
    things: PosterThings,
    camera: VideoCamera,
    screen: Screen,
    rest: Resting,
    cycling: Cycling,
  ) {
    super(game, 9);
    this.host = game;
    this.hero = hero;
    this.folk = folk;
    this.world = world;
    this.things = things;
    this.screen = screen;
    this.rest = rest;
    this.cycling = cycling;
    const crew = new PosterCrew(game, world);
    this.crew = crew;
    const { letter } = this;
    const { mitu } = family;
    this.mitu = mitu;
    const { posters, book, tv } = things;
    const at = ([x, z]: Point) => new THREE.Vector3(x, 0, z);
    const on = ([x, z]: Point) => new THREE.Vector3(x, game.groundAt(x, z), z);
    const mark = (step: number) => on(MISSIONS[this.index].steps[step].at);
    const headman = folk.find("matbor", at([5.14, 32.65]));
    const teacher = folk.find("master_moshai", at([11.2, -57.4]));
    this.kalu = folk.find("goon2", at([12.5, 34.5]));
    const bodies: Record<Bystander, Character> = {
      teacher,
      mitu,
      headman,
      teaman: folk.find("dokandar", at([27, -0.2])),
      mother: folk.find("apa1", at([-47.6, 56.9])),
      villager: crew.villager,
    };
    this.tears = POSTER_SITES.map(
      (site, i) =>
        new TearScene(
          game, hero, screen, letter, folk, cycling, bodies[site.who], crew, posters, posters.sheets[i], site,
          () => this.step === TEAR && !this.torn.has(site.who),
          () => this.torn.size === 0,
          () => this.tear(site.who),
        ),
    );
    this.filming = new Filming(mitu, camera);
    this.chase = new PosterChase(crew.babu);
    this.calls = new Calls(game, screen, this.kalu);
    this.caught = new CatchScene(
      game, hero, screen, mark(CHASE), letter, folk, cycling, mitu, this.kalu, crew, this.filming, HOME, () => this.daybreak(),
    );
    this.failed = new RetryScene(
      game, hero, screen, on(CHASE_START.at), CHASE_START.turned, cycling, () => this.runOff(),
    );
    this.parts = [
      null,
      new BookScene(game, hero, screen, mark(BOOK), letter, folk, cycling, mitu, book),
      new PressScene(game, hero, screen, mark(PRESS), letter, folk, cycling, crew, world.print),
      new WatchScene(
        game, hero, screen, mark(WATCH), letter, folk, cycling, mitu, crew, this.filming, posters.sheets[0], () => this.nightFalls(),
      ),
      this.caught,
      new ProofScene(
        game, hero, screen, mark(PROOF), letter, folk, cycling,
        { headman, teacher, rahim: folk.find("farmer", at([36.2, -127])), mitu, crew }, world.meeting, tv,
      ),
    ];
    this.paste();
  }

  override get scenes(): ShopVisit[] {
    return [...super.scenes, ...this.tears, this.failed];
  }

  /** The people of this mission come, if a saved game goes on in it. */
  async resume(): Promise<void> {
    if (useMissions.getState().now === this.index) await this.load();
  }

  /** Its people come, only once. */
  private load(): Promise<void> {
    this.loading ??= this.crew.load().then(() => this.host.welcome());
    return this.loading;
  }

  /** For some seconds the screen says how far he is. */
  override get hint(): string | null {
    if (this.step === CHASE && this.chase.runs) return "বাবু পালাচ্ছে! Shift চেপে দৌড়ে তাকে ধরো";
    if (this.step !== TEAR || this.counts <= 0) return null;
    return `${bangla(this.torn.size)}/${bangla(POSTER_SITES.length)} পোস্টার ছেঁড়া হয়েছে। বাকিগুলো ম্যাপে লাল চিহ্নে দেখো`;
  }

  // ---- the posters ----

  private tear(who: Bystander): void {
    this.torn.add(who);
    this.counts = COUNTS;
    this.count();
  }

  private count(): void {
    const left = POSTER_SITES.filter(({ who }) => !this.torn.has(who));
    useGuide.getState().setSigns(left.map(({ at, place }) => ({ letter: this.letter, at: at(1.25, 0), place })));
  }

  /** What hangs on the walls now, whatever mission he plays. */
  private paste(): void {
    const { now, done, step } = useMissions.getState();
    // in the mission before it the film itself shows the first one
    if (now === this.index - 1) {
      this.shown = "";
      return;
    }
    const here = now === this.index;
    const key = here ? `here ${step}` : done === this.index ? "one" : "none";
    if (key === this.shown) return;
    this.shown = key;
    this.things.posters.sheets.forEach((sheet, i) => {
      if (here && step === TEAR) sheet.set("hangs");
      else if (here && step < PROOF) sheet.set(step === CHASE && i === 0 ? "hangs" : "torn");
      else sheet.set(key === "one" && i === 0 ? "hangs" : "gone");
    });
  }

  // ---- the steps ----

  override update(): void {
    super.update();
    for (const scene of this.tears) {
      scene.asleep = this.step !== TEAR;
      scene.marker.visible = !scene.asleep && !this.screen.view.film && scene.called;
    }
    this.paste();
  }

  protected begin(step: number): void {
    const { folk, crew, things, world, rest, filming, screen } = this;
    const missions = useMissions.getState();
    // a game that is loaded begins in his bed: the evening once more
    if (rest.lies && step === CHASE) return missions.back(WATCH);
    void this.load();
    crew.show();
    this.counts = 0;
    this.chase.stop();
    screen.set({ gap: null, watched: false });
    useGuide.getState().setSigns(null);
    this.setNight(step === CHASE);
    if (step !== CHASE) this.release();
    things.book.root.visible = false;
    folk.takeField(step === PROOF);
    world.meeting.here = things.tv.root.visible = step === PROOF;
    if (step === PROOF) world.meeting.repair();
    filming.carried = step === CHASE;
    if (step === TEAR) {
      this.torn.clear();
      this.count();
      return useGuide.getState().stop(); // he decides himself where to go first
    }
    if (step === CHASE) return this.runOff();
    this.showWay();
  }

  protected during(step: number): void {
    this.crew.hideFar();
    if (step === TEAR && this.torn.size === POSTER_SITES.length && this.tears.every((scene) => !scene.running))
      useMissions.getState().advance();
  }

  protected end(): void {
    const { world, folk, things, crew, screen, chase } = this;
    chase.stop();
    this.setNight(false);
    this.release();
    folk.takeField(false);
    world.meeting.here = things.tv.root.visible = things.book.root.visible = false;
    crew.show();
    screen.set({ gap: null });
    useGuide.getState().setSigns(null);
    this.paste();
  }

  // ---- the night ----

  /** Behind the black picture before the film at the tree. */
  private async nightFalls(): Promise<void> {
    await this.crew.load();
    this.setNight(true);
    await this.host.welcome();
  }

  private setNight(on: boolean): void {
    if (on === this.world.night) return;
    this.world.setHour(on ? "night" : "day");
    this.folk.setNight(on);
  }

  /** Behind the black picture after it. */
  private async daybreak(): Promise<void> {
    this.setNight(false);
    this.release();
    const [x, z, turned] = SHANTO_CYCLE;
    this.cycling.parkAt(x, z, turned);
    await this.host.welcome();
  }

  /** Mitu and Kalu live their own lives again. */
  private release(): void {
    const { folk, mitu, kalu, calls, filming } = this;
    calls.stop();
    filming.carried = false;
    for (const who of [mitu, kalu]) {
      folk.act(who, false);
      folk.keep(who, false);
      folk.bringHome(who);
    }
  }

  /** Babu runs, and everybody else is where he has to be; behind a black picture. */
  private runOff(): void {
    const { crew, chase, folk, kalu, mitu } = this;
    const friend = useMissions.getState().kalu === "first";
    crew.show(crew.babu);
    chase.ready(friend);
    this.sinceLed = LEADS;
    folk.act(mitu, true);
    if (!friend) return folk.hide(kalu);
    const [x, z] = KALU_BLOCKS.at;
    folk.call(kalu);
    folk.keep(kalu, true);
    folk.act(kalu, true);
    kalu.root.position.set(x, this.host.groundAt(x, z), z);
    kalu.root.rotation.y = Math.PI;
    kalu.going = 0;
    kalu.play("idle", 0);
  }

  finish(dt: number, free: boolean): void {
    this.counts = Math.max(0, this.counts - dt);
    const { step, chase, hero, screen, calls } = this;
    if (step === WATCH || step === CHASE) this.filming.finish(dt);
    if (step !== CHASE || !this.crew.loaded) return;
    if (free && chase.runs) this.host.filmLight = MOONLIGHT;
    if (free) calls.finish(dt);
    if (!free || !chase.runs) return;
    const at = hero.root.position;
    const ends = chase.update(dt, at);
    screen.set({ gap: Math.round(chase.gap(at)) });
    this.sinceLed += dt;
    if (this.sinceLed > LEADS) {
      this.sinceLed = 0;
      const { x, z } = this.crew.babu.root.position;
      useGuide.getState().lead({ name: "বাবু", icon: this.letter, at: [x, z] });
    }
    if (ends === null) return;
    if (ends === "blocked") return calls.say(SAYS.blocked, "angry");
    chase.stop();
    calls.stop();
    this.host.filmLight = 1;
    screen.set({ gap: null });
    if (ends === "caught") this.caught.caught = true;
    else {
      this.failed.wanted = LOST;
      this.failed.cry = SAYS.lost;
    }
  }

  dispose(): void {
    for (const thing of Object.values(this.things)) thing.dispose();
  }
}
