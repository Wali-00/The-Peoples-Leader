import * as THREE from "three";
import { AudioManager } from "../../audio/AudioManager";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import { Placard } from "../../world/props/Placard";
import { Stone } from "../../world/props/Stone";
import type { Point } from "../../world/valopur/plan";
import type { ValopurWorld } from "../../world/valopur/ValopurWorld";
import type { Cycling } from "../Cycling";
import type { Resting } from "../Resting";
import type { Failure, Screen, ShopVisit } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { useGuide } from "../guideStore";
import { useMissions } from "../missionStore";
import { wayTo } from "../steer";
import { bangla } from "../styles";
import { BlockScene } from "./BlockScene";
import { Calls } from "./Calls";
import { ElderScene } from "./ElderScene";
import type { Family } from "./Family";
import type { Line } from "./Film";
import { GatherScene } from "./GatherScene";
import { March } from "./March";
import { MissionPlay } from "./MissionPlay";
import { PeaceCrew } from "./PeaceCrew";
import { RetryScene } from "./RetryScene";
import { SignScene } from "./SignScene";
import { MISSIONS } from "./missions";
import { ELDERS, type Elder, FIRST_SIGNS, PERSUASIONS, SIGNS, SLOGANS } from "./peace";
import { SAYS } from "./peaceLines";

/** The steps of this mission. */
const [ELDER, PAINT, GATHER, MARCH] = [0, 1, 2, 3];
/** Seconds that the screen says how it stands. */
const TELLS = 6;
/** The camera is so much farther back in the march, so that one sees the people behind him. */
const SEES = 5.4;
/** Only the first calls are also shown as words. */
const SHOWN_CALLS = 2;
const CALLS: { call: Line; answer: Line }[] = [
  { call: SAYS.noFight, answer: SAYS.peace },
  { call: SAYS.twoSides, answer: SAYS.oneVillage },
];

const BROKEN: Failure = {
  title: "মিছিল ভেঙে গেছে",
  text: "কেউ রেগে দৌড় দিলে সাথে সাথে তার কাছে যাও। ঢিল ছোড়া লোকটার কাছে পৌঁছানোর আগেই তাকে থামাতে হবে।",
};

export interface PeaceThings {
  placards: Placard[];
  stone: Stone;
}

/**
 * Mission ঠ, শান্তির মিছিল: Moti Sardar sets the two hamlets against each other. Shanto wins their
 * elders, and leads a march through the village that nobody may turn into a fight.
 */
export class PeaceMission extends MissionPlay {
  protected readonly parts: (ShopVisit | null)[];
  private readonly host: Game;
  private readonly folk: Townsfolk;
  private readonly things: PeaceThings;
  private readonly screen: Screen;
  private readonly rest: Resting;
  private readonly crew: PeaceCrew;
  private readonly march: March;
  private readonly elders: ElderScene[];
  private readonly block: BlockScene;
  private readonly failed: RetryScene;
  private readonly shanto: Calls;
  private readonly mitu: Calls;
  private readonly people: Record<"rahim" | "mitu" | "kalu" | "teaman", Character>;
  private readonly won = new Set<Elder>();
  /** The rows of the march stand in the village. */
  private gathered = false;
  /** Its people come, only once. */
  private loading: Promise<void> | null = null;
  /** What the screen says for some seconds. */
  private news: { text: string; left: number } | null = null;
  /** Seconds until the words of the crowd are gone. */
  private words = 0;

  /** Makes everything that this mission brings to the village, before the graphics card gets it. */
  static prepare(game: Game, world: ValopurWorld): PeaceThings {
    const placards = Array.from({ length: SIGNS }, (_, i) => new Placard(world.surfaces, i));
    const stone = new Stone();
    game.scene.add(stone.root, ...placards.map(({ root }) => root));
    return { placards, stone };
  }

  constructor(
    game: Game,
    hero: Player,
    folk: Townsfolk,
    family: Family,
    world: ValopurWorld,
    things: PeaceThings,
    screen: Screen,
    rest: Resting,
    cycling: Cycling,
  ) {
    super(game, 11);
    this.host = game;
    this.folk = folk;
    this.things = things;
    this.screen = screen;
    this.rest = rest;
    const crew = new PeaceCrew(game, world);
    this.crew = crew;
    const { letter } = this;
    const at = ([x, z]: Point) => new THREE.Vector3(x, 0, z);
    const on = ([x, z]: Point) => new THREE.Vector3(x, game.groundAt(x, z), z);
    const mark = (step: number) => on(MISSIONS[this.index].steps[step].at);
    const { mitu } = family;
    const rahim = folk.find("farmer", at([36.2, -127]));
    const kalu = folk.find("goon2", at([12.5, 34.5]));
    const teaman = folk.find("dokandar", at([27, -0.2]));
    this.people = { rahim, mitu, kalu, teaman };
    const march = new March(game, hero, folk, things.placards, things.stone);
    this.march = march;
    march.onCall = (i) => this.calls(i);
    march.onAnswer = (i) => this.answers(CALLS[i % CALLS.length].answer, i < SHOWN_CALLS);
    this.shanto = new Calls(game, screen, hero);
    this.mitu = new Calls(game, screen, mitu);
    const bodies: Record<Elder, Character> = { rahim, granny: crew.granny };
    this.elders = ELDERS.map(
      (who) =>
        new ElderScene(
          game, hero, screen, on(PERSUASIONS[who].at), letter, folk, cycling, who, bodies[who], crew,
          () => this.step === ELDER && !this.won.has(who),
          () => this.promised(who),
        ),
    );
    this.block = new BlockScene(
      game, hero, screen, mark(MARCH), letter, folk, crew, march, { rahim, teaman },
      () => this.blocks(),
      () => this.answers(SAYS.oneVillage, false),
    );
    this.failed = new RetryScene(game, hero, screen, mark(GATHER), 0, cycling, () => this.again());
    const mother = folk.find("apa1", at([-49.7, 25.2]));
    this.parts = [
      null,
      new SignScene(
        game, hero, screen, mark(PAINT), letter, folk, cycling, mitu, mother, things.placards,
        (signs) => this.paint(signs),
      ),
      new GatherScene(
        game, hero, screen, mark(GATHER), letter, folk, cycling, mitu, crew, march,
        () => this.setsOut(),
        () => this.answers(SAYS.peace, true),
      ),
      this.block,
    ];
  }

  override get scenes(): ShopVisit[] {
    return [...super.scenes, ...this.elders, this.failed];
  }

  /** The people of this mission come, if a saved game goes on in it. */
  async resume(): Promise<void> {
    if (useMissions.getState().now === this.index) await this.load();
  }

  load(): Promise<void> {
    this.loading ??= this.crew.load().then(() => this.host.welcome());
    return this.loading;
  }

  /** During the march nobody sits down or rides away. */
  override get fights(): boolean {
    return this.step === MARCH;
  }

  override get hint(): string | null {
    const { march, step } = this;
    if (step !== MARCH) return this.news?.text ?? null;
    if (march.angry) return "ও রেগে গেছে! দৌড়ে কাছে গিয়ে ওকে থামাও";
    if (march.goes && !march.led) return "মিছিল তোমার জন্য দাঁড়িয়ে আছে। তাদের কাছে ফিরে যাও";
    return this.news?.text ?? null;
  }

  private tell(text: string, seconds = TELLS): void {
    this.news = { text, left: seconds };
  }

  // ---- the steps ----

  override update(): void {
    super.update();
    for (const scene of this.elders) {
      scene.asleep = this.step !== ELDER;
      scene.marker.visible = !scene.asleep && !this.screen.view.film && scene.called;
    }
  }

  protected begin(step: number): void {
    const { crew, rest, folk, march } = this;
    const guide = useGuide.getState();
    // a game that is loaded begins in his bed: the march begins once more at the school
    if (step === MARCH && rest.lies) return useMissions.getState().back(GATHER);
    void this.load();
    this.news = null;
    guide.setSigns(null);
    folk.takeField(step >= GATHER);
    if (step < GATHER) this.goHome();
    if (step === ELDER) {
      this.won.clear();
      this.signs();
      void this.load().then(() => this.step === ELDER && !this.won.has("granny") && this.waits());
      return guide.stop(); // he decides himself where to go first
    }
    if (step === PAINT) crew.show();
    if (step === GATHER) {
      void this.load().then(() => {
        if (this.step === GATHER) this.gather();
      });
      void this.paint(useMissions.getState().signs ?? FIRST_SIGNS);
    }
    this.host.cameraRig.back = step === MARCH ? SEES : 0;
    if (step === MARCH) {
      march.hold();
      march.goes = true;
      this.count();
      this.tell("সবার সামনে হাঁটো। রাস্তার পাশের মানুষের কাছ দিয়ে গেলে তারাও মিছিলে যোগ দেবে", 9);
    }
    this.showWay();
  }

  protected during(step: number): void {
    this.crew.hideFar();
    if (step === ELDER && this.won.size === ELDERS.length && this.elders.every((scene) => !scene.running))
      useMissions.getState().advance();
  }

  protected end(): void {
    this.news = null;
    this.goHome();
    this.crew.show();
    this.folk.takeField(false);
    useGuide.getState().setSigns(null);
  }

  // ---- the two old people ----

  /** The red signs on the map: those who have not promised to come. */
  private signs(): void {
    const left = ELDERS.filter((who) => !this.won.has(who)).map((who) => PERSUASIONS[who]);
    useGuide.getState().setSigns(left.map(({ at, place }) => ({ letter: this.letter, at, place })));
  }

  /** The grandmother stands before her house. */
  private waits(): void {
    const { crew } = this;
    const { guest, hero } = PERSUASIONS.granny.call;
    crew.show(crew.granny);
    crew.stand(crew.granny, [...guest, wayTo({ x: guest[0], z: guest[1] }, { x: hero[0], z: hero[1] })]);
  }

  private promised(who: Elder): void {
    this.won.add(who);
    this.signs();
    if (this.won.size < ELDERS.length) this.tell(who === "rahim" ? "উত্তর পাড়া রাজি। এবার দক্ষিণ পাড়ায় যাও" : "দক্ষিণ পাড়া রাজি। এবার উত্তর পাড়ায় যাও");
  }

  // ---- the march ----

  private async paint(signs: number[]): Promise<void> {
    this.march.temper = signs.filter((i) => SLOGANS[i].angry).length;
    await Promise.all(this.things.placards.map((placard, i) => placard.write(SLOGANS[signs[i]].text)));
  }

  /** Everybody takes his place at the school; call it when nobody sees that. */
  private gather(): void {
    if (this.gathered) return;
    this.gathered = true;
    const { crew, march, folk } = this;
    const { rahim, mitu, kalu, teaman } = this.people;
    for (const who of [rahim, mitu, kalu, teaman]) folk.call(who);
    // the ironmonger is only here if Shanto has forgiven him in mission ট
    const stays = useMissions.getState().sentence !== "out";
    const core = [rahim, crew.granny, mitu, kalu, teaman, ...(stays ? [crew.ironman] : [])];
    crew.show(crew.granny, ...crew.men, ...(stays ? [crew.ironman] : []));
    march.gather(core, [kalu, teaman, kalu], crew.men);
  }

  /** The march needs the road for itself. */
  private setsOut(): void {
    this.gather();
    this.folk.clearRoad(true);
  }

  private goHome(): void {
    this.host.cameraRig.back = 0;
    this.shanto.stop();
    this.mitu.stop();
    this.screen.set({ march: null });
    if (!this.gathered) return;
    this.gathered = false;
    this.march.leave();
    this.folk.clearRoad(false);
  }

  /** So many walk with him now. */
  private count(): void {
    this.screen.set({ march: this.march.size });
  }

  /** Shanto calls, and the crowd answers. */
  private calls(i: number): void {
    const { call } = CALLS[i % CALLS.length];
    if (i < SHOWN_CALLS) this.shanto.say(call, "calm");
    else AudioManager.get().playVoice(call.file!);
  }

  private answers(line: Line, shown: boolean): void {
    AudioManager.get().playVoice(line.file!);
    if (!shown) return;
    this.screen.set({ line: { name: line.name, text: line.text } });
    this.words = line.length + 0.3;
  }

  /** Behind a black picture: once more from shortly before somebody got angry. */
  private again(): void {
    const { failed, march, host } = this;
    const { x, z, turned } = march.again();
    failed.stage.at.set(x, host.groundAt(x, z), z);
    failed.turned = turned;
  }

  /** Behind the black picture at the end of the way: Moti Sardar and his men. */
  private blocks(): void {
    const { crew, march } = this;
    march.bringTo(march.route.length);
    const { ironman, granny, sardar, raju, men } = crew;
    const stays = useMissions.getState().sentence !== "out";
    crew.show(granny, sardar, raju, ...men, ...(stays ? [ironman] : []));
  }

  finish(dt: number, free: boolean): void {
    const { march, screen, shanto, mitu, step } = this;
    if (this.news && (this.news.left -= dt) <= 0) this.news = null;
    if (this.words > 0 && (this.words -= dt) <= 0) screen.set({ line: null });
    if (!this.gathered) return;
    if (step === MARCH && free) this.goesOn(dt);
    else if (this.failed.running) march.halt(dt);
    if (free) {
      shanto.finish(dt);
      mitu.finish(dt);
    }
    march.finish(dt);
  }

  private goesOn(dt: number): void {
    const { march, block, failed } = this;
    const news = march.update(dt);
    if (news === "joined") this.count();
    if (news === "rage") {
      this.shanto.stop();
      this.words = 0;
      this.mitu.say(SAYS.stopHim, "worried");
    }
    if (news === "calm") {
      this.mitu.stop();
      this.shanto.say(SAYS.calm, "calm");
      this.tell("মিছিল আবার চলছে। সামনে এগোও", 5);
    }
    if (news === "fight") {
      this.mitu.stop();
      this.shanto.stop();
      failed.wanted = BROKEN;
    }
    if (news === "arrived" && !block.reached) {
      useMissions.getState().march(march.size);
      this.tell(`${bangla(march.size)} জন মিছিলে হেঁটেছে`, 3);
      this.shanto.stop();
      this.mitu.stop();
      this.words = 0;
      this.screen.set({ march: null, line: null });
      block.reached = true;
    }
  }

  dispose(): void {
    this.things.stone.dispose();
    for (const placard of this.things.placards) placard.dispose();
  }
}
