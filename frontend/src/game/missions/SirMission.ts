import * as THREE from "three";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import type { Money } from "../../world/props/LetterAndMoney";
import { Pen } from "../../world/props/Pen";
import type { Point } from "../../world/valopur/plan";
import type { ValopurWorld } from "../../world/valopur/ValopurWorld";
import type { Cycling } from "../Cycling";
import type { Failure, Screen, ShopVisit } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { useGuide } from "../guideStore";
import { useMissions } from "../missionStore";
import { wayTo } from "../steer";
import { BedsideScene } from "./BedsideScene";
import { ErrandScene } from "./ErrandScene";
import { MissionPlay } from "./MissionPlay";
import { MoneyGift } from "./MoneyGift";
import { OfficeScene } from "./OfficeScene";
import { RetryScene } from "./RetryScene";
import { SirCrew } from "./SirCrew";
import { Snatchers } from "./Snatchers";
import { MISSIONS } from "./missions";
import { CLOSES, OPENS, SIGNERS, type Signer } from "./nomination";
import { ERRANDS, RAJU, SICKBED } from "./sir";

/** The steps of this mission. */
const [BEDSIDE, ERRAND, OFFICE] = [0, 1, 2];
/** Minutes of the clock in one second of the game. */
const QUICK = 0.5;
/** On the way to the office he always has at least so many minutes left. */
const LEFT = 40;
/** When they have snatched the form he begins again before the lane: in the north, or in the bazaar. */
const AGAIN: Point[] = [[21, -76], [24.6, 7.4]];
/** So much of an evening it is at four o'clock, 0..1. */
const DUSK = 0.45;
/** Seconds that the screen says how it stands. */
const TELLS = 7;

const LATE: Failure = {
  title: "চারটা বেজে গেছে",
  text: "ফরম জমা দেওয়ার সময় শেষ। সাইকেল নিলে তাড়াতাড়ি হবে, আর কাছের জনের কাছে আগে যাও।",
};
const SNATCHED: Failure = {
  title: "ফরম কেড়ে নিয়েছে",
  text: "মতি সর্দারের লোক ফরমটা কেড়ে নিয়েছে। স্কুলের গলি দিয়ে যেও না। বড় রাস্তা ধরে ছাপাখানা পার হয়ে, পেছনের মাঠ দিয়ে ঘুরে যাও।",
};

/**
 * Mission ড, স্যারের ডাক: the sick professor asks Shanto to stand for chairman. Until four o'clock he
 * needs two thumbprints and the deposit, and then he brings the form past the men of Moti Sardar.
 */
export class SirMission extends MissionPlay {
  protected readonly parts: (ShopVisit | null)[];
  private readonly host: Game;
  private readonly hero: Player;
  private readonly folk: Townsfolk;
  private readonly world: ValopurWorld;
  private readonly pen: Pen;
  private readonly screen: Screen;
  private readonly crew: SirCrew;
  private readonly snatchers: Snatchers;
  private readonly errands: ErrandScene[];
  private readonly failed: RetryScene;
  private readonly kalu: Character;
  /** Another patient in the bed of the professor, and the woman who sits with him. */
  private readonly patient: Character;
  private readonly nurse: Character;
  /** Its people come, only once. */
  private loading: Promise<void> | null = null;
  /** Minutes since midnight. */
  private clock = OPENS;
  /** What the screen says for some seconds. */
  private news: { text: string; left: number } | null = null;

  /** Makes everything that this mission brings to the village, before the graphics card gets it. */
  static prepare(game: Game, world: ValopurWorld): Pen {
    const pen = new Pen(world.surfaces);
    game.scene.add(pen.root);
    world.air.follow(pen.root);
    return pen;
  }

  constructor(
    game: Game,
    hero: Player,
    folk: Townsfolk,
    world: ValopurWorld,
    pen: Pen,
    money: Money,
    screen: Screen,
    cycling: Cycling,
  ) {
    super(game, 12);
    this.host = game;
    this.hero = hero;
    this.folk = folk;
    this.world = world;
    this.pen = pen;
    this.screen = screen;
    const crew = new SirCrew(game, world, folk.patients);
    this.crew = crew;
    this.snatchers = new Snatchers(game, folk, crew.men);
    const { letter } = this;
    const at = ([x, z]: Point) => new THREE.Vector3(x, 0, z);
    const on = ([x, z]: Point) => new THREE.Vector3(x, game.groundAt(x, z), z);
    const mark = (step: number) => on(MISSIONS[this.index].steps[step].at);
    this.kalu = folk.find("goon2", at([12.5, 34.5]));
    this.patient = folk.patients.at(...SICKBED);
    this.nurse = folk.find("apa1", at([-72.35, -16.9]));
    const bodies: Record<Signer, Character> = {
      rahim: folk.find("farmer", at([36.2, -127])),
      granny: crew.granny,
      money: this.kalu,
    };
    const gift = new MoneyGift(money);
    this.errands = SIGNERS.map(
      (who) =>
        new ErrandScene(
          game, hero, screen, on(ERRANDS[who].at), letter, folk, cycling, who, bodies[who], crew, gift,
          () => this.step === ERRAND && !this.signed.includes(who),
          () => this.helped(who),
        ),
    );
    this.failed = new RetryScene(game, hero, screen, on([-62, 3]), 0, cycling, () => this.again());
    const office = [folk.find("rakib", at([30.4, -39.2])), folk.find("dokandar", at([30.1, -37.4]))];
    this.parts = [
      new BedsideScene(game, hero, screen, mark(BEDSIDE), letter, folk, crew, pen),
      null,
      new OfficeScene(game, hero, screen, mark(OFFICE), letter, folk, cycling, crew, office, () => {
        this.snatchers.stop();
        crew.show(crew.secretary, crew.sardar);
      }),
    ];
  }

  override get scenes(): ShopVisit[] {
    return [...super.scenes, ...this.errands, this.failed];
  }

  private get signed(): readonly Signer[] {
    return useMissions.getState().signed ?? [];
  }

  /** The people of this mission come, if a saved game goes on in it. */
  async resume(): Promise<void> {
    if (useMissions.getState().now === this.index) await this.load();
  }

  load(): Promise<void> {
    this.loading ??= this.crew.load().then(() => this.host.welcome());
    return this.loading;
  }

  override get hint(): string | null {
    if (this.step === OFFICE && this.snatchers.chasing) return "মতির লোক তোমাকে দেখে ফেলেছে! দৌড়ে পালাও";
    return this.news?.text ?? null;
  }

  private tell(text: string): void {
    this.news = { text, left: TELLS };
  }

  // ---- the steps ----

  override update(): void {
    super.update();
    for (const scene of this.errands) {
      scene.asleep = this.step !== ERRAND;
      scene.marker.visible = !scene.asleep && !this.screen.view.film && scene.called;
    }
  }

  protected begin(step: number): void {
    const missions = useMissions.getState();
    if (step === BEDSIDE && this.signed.length > 0) missions.signForm([]);
    this.news = null;
    this.snatchers.stop();
    useGuide.getState().setSigns(null);
    this.laysIn(true);
    this.keepsKalu(step === ERRAND && !this.signed.includes("money"));
    void this.load().then(() => this.step === step && this.appear(step));
    this.screen.set({ hours: step === BEDSIDE ? null : [OPENS, CLOSES] });
    if (step === BEDSIDE) this.showsTime(null);
    if (step === ERRAND) {
      this.showsTime(OPENS);
      this.signs();
      this.tell("দুইজনের টিপসই আর জামানতের টাকা লাগবে। কাকে আগে ধরবে, তুমি ঠিক করো");
      return useGuide.getState().stop(); // he decides himself where to go first
    }
    if (step === OFFICE) {
      this.showsTime(Math.min(this.clock, CLOSES - LEFT));
      this.tell("সব কাগজ তৈরি। স্কুলের গলিতে মতির লোক দাঁড়িয়ে আছে, দোকানের পেছনের মাঠ দিয়ে ঘুরে যাও");
    }
    this.showWay();
  }

  protected during(): void {
    this.crew.hideFar();
  }

  protected end(): void {
    this.news = null;
    this.snatchers.stop();
    this.crew.show();
    this.laysIn(false);
    this.keepsKalu(false);
    this.showsTime(null);
    this.screen.set({ hours: null, form: null });
    useGuide.getState().setSigns(null);
  }

  /** Who is in the village at this step. */
  private appear(step: number): void {
    const { crew, signed } = this;
    const { jakir, granny, raju, men } = crew;
    if (step === OFFICE) {
      crew.show(jakir, ...men);
      return this.snatchers.ready();
    }
    if (step !== ERRAND) return crew.show(jakir);
    const { guest, hero } = ERRANDS.granny.call;
    const look = (from: Point, to: Point) => wayTo({ x: from[0], z: from[1] }, { x: to[0], z: to[1] });
    crew.stand(granny, [...guest, look(guest, hero)]);
    crew.stand(raju, [...RAJU, 0]);
    crew.show(jakir, granny, ...(signed.includes("money") ? [] : [raju]));
    this.folk.guests = signed.includes("money") ? [] : [raju];
  }

  // ---- the ward, and Kalu at the tea stall ----

  /** The professor has the bed in which somebody else lies on other days. */
  private laysIn(on: boolean): void {
    const { folk, patient, nurse } = this;
    folk.patients.cover(patient, !on);
    for (const one of [patient, nurse]) {
      folk.keep(one, on);
      if (on) folk.hide(one);
      else folk.bringHome(one);
    }
  }

  private keepsKalu(on: boolean): void {
    const { folk, kalu, host } = this;
    folk.keep(kalu, on);
    if (!on) return folk.bringHome(kalu);
    const [x, z] = ERRANDS.money.call.guest;
    folk.call(kalu);
    kalu.root.position.set(x, host.groundAt(x, z), z);
    kalu.root.rotation.y = 0;
  }

  // ---- the form ----

  /** The red signs on the map: where something is still missing on the form. */
  private signs(): void {
    const left = SIGNERS.filter((who) => !this.signed.includes(who)).map((who) => ERRANDS[who]);
    useGuide.getState().setSigns(left.map(({ at, place }) => ({ letter: this.letter, at, place })));
  }

  /** Behind the black picture at the end of a visit. */
  private helped(who: Signer): void {
    const missions = useMissions.getState();
    const signed = [...this.signed, who];
    missions.signForm(signed);
    if (signed.length === SIGNERS.length) return missions.advance();
    if (who === "money") {
      this.keepsKalu(false);
      this.crew.show(this.crew.jakir, this.crew.granny);
      this.folk.guests = [];
    }
    this.signs();
  }

  private showsTime(clock: number | null): void {
    this.clock = clock ?? OPENS;
    this.world.setLate(((this.clock - OPENS) / (CLOSES - OPENS)) * DUSK);
    this.screen.set({ clock: clock === null ? null : Math.floor(clock) });
  }

  /** Behind a black picture: once more. What stands on the form stays there. */
  private again(): void {
    const { failed, hero, snatchers } = this;
    if (this.step !== OFFICE) {
      this.showsTime(OPENS);
      failed.turned = hero.root.rotation.y;
      failed.stage.at.copy(hero.root.position);
      return;
    }
    this.showsTime(CLOSES - LEFT);
    const { x, z } = hero.root.position;
    const away = ([ax, az]: Point) => Math.hypot(ax - x, az - z);
    const [ax, az] = AGAIN.reduce((a, b) => (away(b) < away(a) ? b : a));
    failed.stage.at.set(ax, this.host.groundAt(ax, az), az);
    failed.turned = wayTo({ x: ax, z: az }, { x: 20, z: -35 });
    snatchers.ready();
  }

  finish(dt: number, free: boolean): void {
    const { step, snatchers, failed } = this;
    if (this.news && (this.news.left -= dt) <= 0) this.news = null;
    if (step !== ERRAND && step !== OFFICE) return;
    if (!free) return snatchers.halt(dt, this.hero.root.position);
    this.showsTime(Math.min(CLOSES, this.clock + dt * QUICK));
    if (this.clock >= CLOSES) failed.wanted = LATE;
    else if (step === OFFICE && snatchers.update(dt, this.hero.root.position)) failed.wanted = SNATCHED;
  }

  dispose(): void {
    this.pen.dispose();
  }
}
