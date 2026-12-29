import * as THREE from "three";
import { AudioManager } from "../../audio/AudioManager";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import { type ReliefGround, TABLE } from "../../world/props/ReliefGround";
import type { Point } from "../../world/valopur/plan";
import type { ValopurWorld } from "../../world/valopur/ValopurWorld";
import type { Cycling } from "../Cycling";
import type { Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { useMissions, WAYS, type Way } from "../missionStore";
import { type Story, until, wait } from "../story";
import { EAST, NORTH, SOUTH, WEST } from "../villagers";
import { Action } from "./FilmScene";
import type { Filming } from "./Filming";
import type { ReliefCrew } from "./ReliefCrew";
import { TalkScene } from "./TalkScene";
import { applaud, holdArm } from "./gestures";
import { SAYS } from "./reliefLines";

/** In front of the Union Parishad. */
const HERO: Point = [35.35, -27.3];
const FROM: Point = [33.2, -26.2];
const MITU: Point = [36.45, -27.15];
/** The chairman or the dealer comes out to him. */
const OPPOSITE: Point = [36.5, -28.4];
/** Before everybody: Shanto stands on the steps side, the village around. */
const CROWD: Point[] = [[33.9, -26.3], [34.7, -25.6], [35.8, -25.3], [37.0, -25.6], [37.9, -26.2]];
/** The table where the rice is given out, and the line in front of it. */
const [TX, TZ] = TABLE;
const SECRETARY: Point = [TX, TZ - 0.72];
const GRANNY: Point = [TX - 0.1, TZ + 0.85];
const HELPER: Point = [TX + 0.95, TZ + 0.75];
const VILLAGER: Point = [TX - 1.05, TZ + 1.0];
const LINE: Point[] = [[37.25, -27.35], [36.4, -27.25], [35.55, -27.3], [34.7, -27.15], [33.85, -27.2]];
/** Afterwards, where one sees the sky over the river. */
const LAST: { hero: Point; mitu: Point } = { hero: [41.3, -25.9], mitu: [40.2, -26.1] };
const RIVER = new THREE.Vector3(75, 14, -70);
/** Seconds until the clouds are there. */
const CLOUDS = 4;

/** What Shanto says, and who answers. */
const ANSWERS: Record<Way, keyof typeof SAYS> = { people: "everyone", chairman: "inform", dealer: "chance" };

/**
 * Mission ছ, last step: the player decides what happens with the proof. The rice comes back,
 * everybody gets his share, and in the evening dark clouds come up over the river.
 */
export class GiftScene extends TalkScene {
  readonly name = "gift";
  override readonly ridesIn = true;
  private readonly crew: ReliefCrew;
  private readonly mitu: Character;
  private readonly crowd: Character[];
  /** He stands there on other days. */
  private readonly usual: Character;
  private readonly cycling: Cycling;
  private readonly ground: ReliefGround;
  private readonly world: ValopurWorld;
  private readonly filming: Filming;
  private readonly claps = new Action();
  private readonly blesses = new Action();
  private answered: number | null = null;
  /** Clouds come up: 0..1. */
  private clouds = 0;
  private darkens = false;
  private time = 0;

  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    mark: THREE.Vector3,
    letter: string,
    folk: Townsfolk,
    cycling: Cycling,
    crew: ReliefCrew,
    mitu: Character,
    crowd: Character[],
    usual: Character,
    ground: ReliefGround,
    world: ValopurWorld,
    filming: Filming,
  ) {
    super(game, hero, screen, mark, letter, folk, [
      ...[mitu, ...crowd].map((body) => ({ body, seated: false })),
      ...[crew.granny, crew.villager, crew.secretary, crew.chairman, crew.dealer].map((body) => ({
        body,
        seated: false,
        stranger: true,
      })),
    ]);
    this.crew = crew;
    this.mitu = mitu;
    this.crowd = crowd;
    this.usual = usual;
    this.cycling = cycling;
    this.ground = ground;
    this.world = world;
    this.filming = filming;
    this.stage.at.set(37.5, 0, -27);
    this.stage.room = 7;
    this.axis.set(-0.2, 0, 1).normalize();
  }

  hint(at: THREE.Vector3): string | null {
    const near = this.tmp.subVectors(at, this.marker.root.position).length() < 12;
    return near && this.marker.shown ? "মিতু প্রমাণ নিয়ে অপেক্ষা করছে। লাল চিহ্নের কাছে যাও" : null;
  }

  override answer(i: number): void {
    if (this.screen.view.part === "menu") this.answered = i;
  }

  protected override halt(): void {
    if (this.cycling.busy) this.cycling.halt();
    else super.halt();
  }

  protected override settle(): void {
    this.cycling.parkAt(29.6, -26.2, 1.4);
  }

  protected *visit(): Story {
    const { crew, folk } = this;
    yield* this.open();
    void crew.load();
    yield* until(() => crew.loaded);
    folk.clearRoad(true);
    folk.hide(this.usual);
    const way = yield* this.decide();
    yield* this.told(way);
    yield* this.pass("বিকেলে", () => this.prepare());
    yield* this.gives();
    yield* this.darkSky();
    yield* this.close([39.6, -25.4], SOUTH);
  }

  /** Mitu asks him, and the player chooses. */
  private *decide(): Generator<void, Way, number> {
    const { hero, mitu, screen, film, filming } = this;
    this.crew.show();
    this.put(mitu, MITU, WEST);
    this.put(hero, FROM, 1.9);
    this.face(mitu, hero);
    this.look(hero, mitu);
    filming.carried = true;
    filming.atOnce();
    this.fold(mitu, true);
    this.feel("worried", mitu);
    this.feel("calm", hero);
    film.shoot([33.6, 1.8, -23.2], [33.8, 1.75, -23.5], [36.2, 1.35, -28.4], 46, 4);
    this.send(hero, HERO);
    yield* wait(0.3);
    screen.set({ black: false });
    yield* until(() => !this.walks(hero));
    this.face(hero, mitu);
    yield* wait(0.3);
    yield* this.tell(mitu, hero, SAYS.what, "worried");
    this.portrait(hero, mitu, 30);
    this.answered = null;
    screen.set({ part: "menu", answers: WAYS.map((way) => ({ text: SAYS[ANSWERS[way]].text, used: false })) });
    yield* until(() => this.answered !== null);
    screen.set({ part: "busy", answers: null });
    const way = WAYS[this.answered!];
    useMissions.getState().settle(way);
    yield* this.tell(hero, mitu, SAYS[ANSWERS[way]], "calm");
    this.feel("happy", mitu);
    yield* wait(0.5);
    screen.set({ black: true });
    yield* wait(0.5);
    return way;
  }

  /** What comes of it. */
  private *told(way: Way): Story {
    const { hero, mitu, crew, crowd, screen, film, filming } = this;
    const { chairman, dealer, villager, granny } = crew;
    const other = way === "dealer" ? dealer : chairman;
    crew.show(...(way === "people" ? [chairman, dealer, villager, granny] : [other]));
    this.put(hero, HERO, NORTH);
    this.put(mitu, [34.3, -27.6], 1.2);
    this.put(other, OPPOSITE, WEST);
    this.face(hero, other);
    this.face(other, hero);
    this.face(mitu, other);
    this.fold(other);
    this.feel("calm", hero, mitu);
    this.feel("worried", other);
    if (way === "people") {
      crowd.forEach((body, i) => {
        this.put(body, CROWD[i], NORTH);
        this.face(body, other);
        this.feel(i % 2 ? "angry" : "surprised", body);
      });
      this.put(granny, [38.4, -27.2], NORTH);
      this.put(villager, [38.7, -26.4], NORTH);
      this.put(dealer, [37.7, -29.3], SOUTH);
      for (const who of [granny, villager]) this.face(who, other);
      this.face(dealer, hero);
      this.feel("angry", villager);
      this.feel("sad", granny);
      this.feel("worried", dealer);
      this.fold(granny);
      this.fold(dealer);
      filming.target = null;
      film.shoot([33.2, 2.5, -22.4], [33.7, 2.3, -22.9], [36.4, 1.1, -28.2], 44, 5);
    } else this.pair(hero, other, 3.1, 38, 4);
    yield* wait(0.25);
    screen.set({ black: false });
    yield* wait(way === "people" ? 2.2 : 1.2);
    if (way === "people") yield* this.tell(chairman, hero, SAYS.nothing, "worried");
    else if (way === "chairman") yield* this.tell(chairman, hero, SAYS.good, "calm");
    else yield* this.tell(dealer, hero, SAYS.sorry, "sad");
    if (way === "people") {
      this.claps.on = true;
      this.feel("happy", ...crowd, villager, granny, hero, mitu);
      film.shoot([36.3, 2.0, -29.4], [36.2, 1.95, -29.2], [35.7, 1.35, -25.6], 48, 4);
      yield* wait(1.9);
    } else {
      this.feel("happy", hero);
      this.portrait(hero, other, 3);
      yield* wait(1.3);
    }
  }

  // ---- the rice ----

  /** Behind the black picture: the table, the bags and the line. */
  private prepare(): void {
    const { hero, mitu, crew, crowd, ground, world, claps, filming } = this;
    const { granny, villager, secretary, chairman, dealer } = crew;
    claps.stop();
    world.setLate(0.42);
    ground.show("gift");
    crew.show(granny, villager, secretary, chairman);
    this.unfold(dealer);
    this.put(secretary, SECRETARY, SOUTH);
    this.face(secretary, granny);
    this.put(chairman, [TX - 1.7, TZ - 0.6], SOUTH);
    this.face(chairman, granny);
    this.put(granny, GRANNY, NORTH);
    this.face(granny, secretary);
    this.put(hero, HELPER, WEST);
    this.face(hero, granny);
    this.put(villager, VILLAGER, EAST);
    this.face(villager, secretary);
    crowd.forEach((body, i) => {
      this.put(body, LINE[i], EAST);
      this.face(body, new THREE.Vector3(TX, 1.4, TZ + 0.9));
      this.feel("happy", body);
    });
    this.put(mitu, [TX - 2.4, TZ + 3.4], NORTH);
    this.face(mitu, granny);
    filming.target = granny;
    filming.atOnce();
    for (const who of [granny, chairman, crowd[0], crowd[2]]) this.fold(who);
    this.feel("calm", secretary, chairman);
    this.feel("happy", granny, villager, hero, mitu);
  }

  private *gives(): Story {
    const { hero, crew, crowd, film, screen } = this;
    const { granny, villager, secretary } = crew;
    // the whole line, and the bags behind it
    film.shoot([43.9, 2.7, -23.2], [43.2, 2.5, -23.6], [38.4, 0.85, -28.2], 46, 6);
    yield* wait(0.25);
    screen.set({ black: false });
    yield* wait(2.1);
    film.shoot([TX - 0.75, 1.75, TZ + 1.35], [TX - 0.65, 1.73, TZ + 1.2], [TX, 1.42, SECRETARY[1]], 32, 5);
    yield* wait(0.2);
    yield* film.say(secretary, SAYS.queue);

    // granny has her rice
    this.ground.gives = true;
    this.unfold(granny);
    this.face(granny, hero);
    this.pair(granny, hero, 2.4, 40, 4);
    this.blesses.on = true;
    yield* wait(1.3);
    this.portrait(granny, hero, 6, 28, 0.88);
    yield* wait(0.2);
    yield* film.say(granny, SAYS.alive);
    this.blesses.on = false;
    yield* wait(0.3);

    const kept = useMissions.getState().promise === "rice";
    for (const who of [...crowd, villager]) this.look(who, hero);
    this.face(villager, hero);
    this.look(hero, villager);
    film.shoot([39.75, 1.72, -26.7], [39.65, 1.7, -26.75], [38.1, 1.5, -27.5], 32, 5);
    yield* wait(0.3);
    yield* film.say(villager, kept ? SAYS.kept : SAYS.count);
    this.claps.on = true;
    AudioManager.get().playEffect("clap.mp3", 0.6);
    film.shoot([40.9, 2.1, -24.6], [40.6, 2.05, -24.7], [36.9, 1.2, -27.8], 42, 4);
    yield* wait(2.2);
    this.claps.on = false;
  }

  /** The evening is not going to be quiet. */
  private *darkSky(): Story {
    const { hero, mitu, film, screen, filming, crew } = this;
    screen.set({ black: true });
    yield* wait(0.5);
    this.claps.stop();
    crew.show(crew.secretary, crew.villager);
    filming.target = null;
    this.put(hero, LAST.hero, EAST);
    this.put(mitu, LAST.mitu, EAST);
    this.fold(mitu, true);
    this.face(mitu, hero);
    this.face(hero, mitu);
    this.feel("calm", mitu, hero);
    this.pair(hero, mitu, 2.7, 38, 4);
    yield* wait(0.2);
    this.darkens = true;
    screen.set({ black: false });
    yield* wait(1.2);
    for (const who of [mitu, hero]) this.face(who, RIVER);
    this.feel("worried", mitu);
    AudioManager.get().playEffect("thunder.mp3", 0.8);
    yield* wait(0.7);
    film.speak(mitu, SAYS.sky);
    yield* wait(1.1);
    // what they see: the sky above the river
    film.shoot([66.5, 2.4, -79], [66.9, 2.5, -79.2], [92, 8.5, -88], 52, 6);
    yield* wait(SAYS.sky.length - 0.9);
    film.silence();
    this.feel("worried", hero);
    film.shoot([42.6, 1.72, -27.3], [42.5, 1.71, -27.25], [41.3, 1.5, -25.95], 32, 5, 1.6);
    yield* wait(0.3);
    yield* film.say(hero, SAYS.storm);
    AudioManager.get().playEffect("thunder.mp3", 0.6);
    yield* wait(0.9);
  }

  protected override tidy(): void {
    this.claps.stop();
    this.blesses.stop();
    this.darkens = false;
    this.clouds = 0;
    this.filming.carried = false;
    this.ground.gives = false;
    this.crew.show();
    this.folk.clearRoad(false);
    this.folk.bringHome(this.usual);
  }

  protected override hands(dt: number): void {
    const { crew, crowd, hero, world } = this;
    this.time += dt;
    const claps = this.claps.update(dt);
    [...crowd, crew.villager].forEach((body, i) => {
      if (!body.resting) applaud(body, this.time * (0.9 + (i % 3) * 0.08) + i * 1.3, claps);
    });
    holdArm(crew.granny, hero, this.blesses.update(dt, 4));
    if (!this.darkens) return;
    this.clouds = Math.min(1, this.clouds + dt / CLOUDS);
    world.setStorm(this.clouds);
  }
}
