import * as THREE from "three";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import { Phone } from "../../world/props/Phone";
import { Torch } from "../../world/props/Torch";
import { SHANTO_CYCLE } from "../../world/valopur/places";
import type { Point } from "../../world/valopur/plan";
import type { ValopurWorld } from "../../world/valopur/ValopurWorld";
import type { Cycling } from "../Cycling";
import type { Failure, Screen, ShopVisit } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { useGuide } from "../guideStore";
import { useMissions } from "../missionStore";
import { wayTo } from "../steer";
import { bangla } from "../styles";
import { AskScene } from "./AskScene";
import { Calls } from "./Calls";
import { FaceScene } from "./FaceScene";
import type { Family } from "./Family";
import { MissionPlay } from "./MissionPlay";
import { RetryScene } from "./RetryScene";
import { Sentry } from "./Sentry";
import { SpotScene } from "./SpotScene";
import { type Party, SuspectScene } from "./SuspectScene";
import { TraitorCrew } from "./TraitorCrew";
import { TrapScene } from "./TrapScene";
import { MISSIONS } from "./missions";
import { MEETINGS } from "./suspects";
import { SAYS } from "./traitorLines";
import { FIRST_TRAP, LOOKOUTS, SPOTS, SUSPECTS, type Spot, type Suspect, TRAITOR } from "./trap";

/** The steps of this mission. */
const [MEET, ASK, TRAP, WATCH, FACE] = [0, 1, 2, 3, 4];
/** Before his house. */
const HOME: { at: Point; turned: number } = { at: [-4.9, 47.7], turned: 1.2 };
/** Seconds that the screen says how it stands. */
const TELLS = 6;
/** From here one sees that nobody is at a place. */
const EMPTY = 8;
/** From here on the screen shows whether the man notices him. */
const WARY = 24;
/** The picture while he walks through the dark. */
const MOONLIGHT = 1.7;

const CAUGHT: Failure = {
  title: "ধরা পড়ে গেছ",
  text: "টর্চের আলোর বাইরে থাকো। সে উল্টো দিকে ফিরলে আস্তে হেঁটে পেছন থেকে কাছে যাও।",
};

export interface TraitorThings {
  torch: Torch;
  phone: Phone;
}

/**
 * Mission ট, ঘরের শত্রু: somebody of the party tells Moti Sardar everything. Shanto lays a trap:
 * each of the three hears of another place, and at night he looks where a man of Moti Sardar comes.
 */
export class TraitorMission extends MissionPlay {
  protected readonly parts: (ShopVisit | null)[];
  private readonly host: Game;
  private readonly hero: Player;
  private readonly folk: Townsfolk;
  private readonly world: ValopurWorld;
  private readonly things: TraitorThings;
  private readonly screen: Screen;
  private readonly cycling: Cycling;
  private readonly crew: TraitorCrew;
  private readonly kalu: Character;
  private readonly majhi: Character;
  private readonly asks: AskScene[];
  private readonly spot: SpotScene;
  private readonly failed: RetryScene;
  private readonly sentry: Sentry;
  private readonly calls: Calls;
  private readonly asked = new Set<Suspect>();
  /** Places where nobody has come this night. */
  private readonly empty = new Set<Spot>();
  /** Its people come, only once. */
  private loading: Promise<void> | null = null;
  /** What the screen says for some seconds. */
  private news: { text: string; left: number } | null = null;
  private readonly before = new THREE.Vector3();

  /** Makes everything that this mission brings to the village, before the graphics card gets it. */
  static prepare(game: Game, world: ValopurWorld): TraitorThings {
    const things = { torch: new Torch(world.surfaces), phone: new Phone(world.surfaces) };
    game.scene.add(things.torch.root, things.torch.pool, things.phone.root);
    return things;
  }

  constructor(
    game: Game,
    hero: Player,
    folk: Townsfolk,
    family: Family,
    world: ValopurWorld,
    things: TraitorThings,
    screen: Screen,
    cycling: Cycling,
  ) {
    super(game, 10);
    this.host = game;
    this.hero = hero;
    this.folk = folk;
    this.world = world;
    this.things = things;
    this.screen = screen;
    this.cycling = cycling;
    const crew = new TraitorCrew(game, world);
    this.crew = crew;
    const { letter } = this;
    const at = ([x, z]: Point) => new THREE.Vector3(x, 0, z);
    const on = ([x, z]: Point) => new THREE.Vector3(x, game.groundAt(x, z), z);
    const mark = (step: number) => on(MISSIONS[this.index].steps[step].at);
    this.kalu = folk.find("goon2", at([12.5, 34.5]));
    this.majhi = folk.find("majhi", at([81.4, -48.6]));
    const teaman = folk.find("dokandar", at([27, -0.2]));
    const party: Party = { mitu: family.mitu, kalu: this.kalu, teaman, crew };
    const bodies: Record<Suspect, Character> = { kalu: this.kalu, teaman, ironman: crew.ironman };
    this.asks = SUSPECTS.map(
      (who) =>
        new AskScene(
          game, hero, screen, letter, folk, cycling, who, bodies[who], crew,
          () => this.step === ASK && !this.asked.has(who),
          () => this.heard(who),
        ),
    );
    const { torch, phone } = things;
    this.spot = new SpotScene(
      game, hero, screen, mark(WATCH), letter, folk, cycling, crew, torch, phone, HOME, () => this.daybreak(),
    );
    this.failed = new RetryScene(game, hero, screen, on(HOME.at), HOME.turned, cycling, () => this.again());
    this.sentry = new Sentry(crew.montu, torch, game.world, (x, z) => game.groundAt(x, z));
    this.calls = new Calls(game, screen, hero);
    const mother = folk.find("apa1", at([-49.7, 25.2]));
    const neighbour = folk.find("apa2", at([-6.2, 49.6]));
    this.parts = [
      new SuspectScene(game, hero, screen, mark(MEET), letter, folk, cycling, party, neighbour),
      null,
      new TrapScene(game, hero, screen, mark(TRAP), letter, folk, cycling, party, HOME, () => this.nightFalls(), [mother, this.majhi]),
      this.spot,
      new FaceScene(game, hero, screen, mark(FACE), letter, folk, cycling, party),
    ];
  }

  override get scenes(): ShopVisit[] {
    return [...super.scenes, ...this.asks, this.failed];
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
    return this.news?.text ?? null;
  }

  private tell(text: string, seconds = TELLS): void {
    this.news = { text, left: seconds };
  }

  // ---- the steps ----

  override update(): void {
    super.update();
    for (const scene of this.asks) {
      scene.asleep = this.step !== ASK;
      scene.marker.visible = !scene.asleep && !this.screen.view.film && scene.called;
    }
  }

  protected begin(step: number): void {
    const { crew, screen, folk, majhi } = this;
    const guide = useGuide.getState();
    void this.load();
    this.news = null;
    this.watchEnds();
    crew.show();
    screen.set({ sneak: null });
    guide.setSigns(null);
    this.setNight(step === WATCH);
    if (step !== ASK) this.release();
    if (step === WATCH) folk.goToBed();
    if (step === ASK) {
      this.asked.clear();
      this.signs();
      folk.hide(majhi);
      this.waits(this.kalu, MEETINGS.kalu.call.guest, 1.1);
      void this.load().then(() => {
        if (this.step === ASK && !this.asked.has("ironman")) this.keeper();
      });
      return guide.stop(); // he decides himself where to go first
    }
    if (step === WATCH) {
      this.empty.clear();
      this.signs();
      guide.stop();
      this.tell("তিন জায়গার চিহ্ন ম্যাপে আছে। লুকিয়ে দেখো কোথায় টর্চ হাতে লোক আসে", 9);
      return void this.load().then(() => this.watchBegins());
    }
    this.showWay();
  }

  protected during(step: number): void {
    this.crew.hideFar();
    if (step === ASK && this.asked.size === SUSPECTS.length && this.asks.every((scene) => !scene.running))
      useMissions.getState().advance();
  }

  protected end(): void {
    this.news = null;
    this.watchEnds();
    this.setNight(false);
    this.release();
    this.crew.show();
    this.screen.set({ sneak: null });
    useGuide.getState().setSigns(null);
  }

  /** The red signs on the map: those whom he has not asked, or places where he has not been. */
  private signs(): void {
    const { letter, step } = this;
    const left =
      step === ASK
        ? SUSPECTS.filter((who) => !this.asked.has(who)).map((who) => MEETINGS[who])
        : SPOTS.filter((spot) => !this.empty.has(spot)).map((spot) => ({ at: LOOKOUTS[spot].at, place: LOOKOUTS[spot].name }));
    useGuide.getState().setSigns(left.map(({ at, place }) => ({ letter, at, place })));
  }

  // ---- the three ----

  private heard(who: Suspect): void {
    this.asked.add(who);
    this.signs();
    if (who === "kalu") {
      this.folk.keep(this.kalu, false);
      this.folk.bringHome(this.majhi);
    }
    if (who === "ironman") this.keeper();
    this.tell(`${bangla(this.asked.size)}/${bangla(SUSPECTS.length)} জনের কথা শোনা হয়েছে`, 4);
  }

  /** The ironmonger stands before his shop. */
  private keeper(): void {
    const { crew } = this;
    const { guest, hero } = MEETINGS.ironman.call;
    crew.show(crew.ironman);
    crew.stand(crew.ironman, [...guest, wayTo({ x: guest[0], z: guest[1] }, { x: hero[0], z: hero[1] })]);
  }

  /** Somebody of the village waits at another place than usual. */
  private waits(who: Character, [x, z]: Point, turned: number): void {
    const { folk, host } = this;
    folk.call(who);
    folk.keep(who, true);
    who.root.position.set(x, host.groundAt(x, z), z);
    who.root.rotation.y = turned;
    who.going = 0;
    who.play("idle", 0);
  }

  /** Kalu and the boatman live their own lives again. */
  private release(): void {
    this.folk.keep(this.kalu, false);
    for (const who of [this.kalu, this.majhi]) this.folk.bringHome(who);
  }

  // ---- the night ----

  /** Here the traitor has sent the man of Moti Sardar. */
  private get place(): Spot {
    return (useMissions.getState().trap ?? FIRST_TRAP)[TRAITOR];
  }

  private setNight(on: boolean): void {
    if (on === this.world.night) return;
    this.world.setHour(on ? "night" : "day");
    this.folk.setNight(on);
  }

  /** Behind the black picture after the trap is laid. */
  private async nightFalls(): Promise<void> {
    await this.crew.load();
    this.setNight(true);
    this.parkAtHome();
    await this.host.welcome();
  }

  private parkAtHome(): void {
    this.cycling.parkAt(...SHANTO_CYCLE);
  }

  /** Behind the black picture after the night. */
  private async daybreak(): Promise<void> {
    this.setNight(false);
    this.parkAtHome();
    await this.host.welcome();
  }

  private watchBegins(): void {
    if (this.step !== WATCH) return;
    this.crew.show(this.crew.montu);
    this.sentry.guard(LOOKOUTS[this.place]);
  }

  private watchEnds(): void {
    this.sentry.leave();
    this.calls.stop();
  }

  /** Behind a black picture: he begins once more at some distance; what he knows already he still knows. */
  private again(): void {
    const { failed, cycling, sentry } = this;
    const { start, cycle } = LOOKOUTS[this.place];
    cycling.parkAt(...cycle);
    failed.stage.at.set(start[0], this.host.groundAt(...start), start[1]);
    const [x, z] = LOOKOUTS[this.place].at;
    failed.turned = wayTo(failed.stage.at, { x, z });
    sentry.guard(LOOKOUTS[this.place]);
  }

  /** At a place where nobody has come he knows that this one has kept silent. */
  private looksRound(): void {
    const { x, z } = this.hero.root.position;
    for (const spot of SPOTS) {
      const { at } = LOOKOUTS[spot];
      if (spot === this.place || this.empty.has(spot) || Math.hypot(at[0] - x, at[1] - z) > EMPTY) continue;
      this.empty.add(spot);
      this.signs();
      this.calls.say(SAYS.nobody, "calm");
      this.tell(`${LOOKOUTS[spot].name}: এখানে কেউ আসেনি`, 5);
    }
  }

  finish(dt: number, free: boolean): void {
    if (this.news && (this.news.left -= dt) <= 0) this.news = null;
    const { step, sentry, hero, screen, cycling, calls, before } = this;
    if (step !== WATCH) return;
    const at = hero.root.position;
    if (free) this.host.filmLight = this.world.indoors(at.x, at.z) ? 1 : MOONLIGHT;
    if (free) calls.finish(dt);
    const pace = dt > 0 ? Math.min(12, before.distanceTo(at) / dt) : 0;
    before.copy(at);
    if (this.spot.running) return;
    const plays = free && sentry.on;
    if (plays) this.looksRound();
    if (plays || this.failed.running) sentry.update(dt, { at, pace, rides: cycling.busy });
    sentry.finish();
    if (!plays) return;
    const near = sentry.gap(at) < WARY;
    screen.set({ sneak: near ? this.meter() : null });
    if (sentry.notices >= 1) return this.isCaught();
    if (sentry.seen < 1) return;
    this.watchEnds();
    this.news = null;
    screen.set({ sneak: null });
    this.spot.found = this.place;
  }

  private meter(): { notices: number; seen: number } {
    const [notices, seen] = [Math.round(this.sentry.notices * 10), Math.round(this.sentry.seen * 10)];
    const now = this.screen.view.sneak;
    return now?.notices === notices && now.seen === seen ? now : { notices, seen };
  }

  private isCaught(): void {
    const { sentry, failed, screen, calls } = this;
    calls.stop();
    sentry.stare(this.hero.root.position);
    screen.set({ sneak: null });
    failed.wanted = CAUGHT;
    failed.cry = SAYS.who;
  }

  dispose(): void {
    for (const thing of Object.values(this.things)) thing.dispose();
  }
}
