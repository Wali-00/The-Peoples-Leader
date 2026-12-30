import type * as THREE from "three";
import { AudioManager } from "../../audio/AudioManager";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import type { Garland } from "../../world/props/Garland";
import type { TallySheet } from "../../world/props/TallySheet";
import type { Point } from "../../world/valopur/plan";
import type { Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { useMissions } from "../missionStore";
import { type Story, until, wait } from "../story";
import type { Crowd } from "./Crowd";
import { Action } from "./FilmScene";
import { TalkScene } from "./TalkScene";
import type { VoteCrew } from "./VoteCrew";
import type { VoteFight } from "./VoteFight";
import { eyesOf } from "./body";
import { applaud, readPage } from "./gestures";
import { TEACHER as AT_TABLE, tally } from "./vote";
import { SAYS } from "./voteLines";

const [EAST, WEST] = [Math.PI / 2, -Math.PI / 2];
const TEACHER: Point = [-3.7, -62.1];
const HERO: Point = [-1.6, -62.7];
const MITU: Point = [-1.5, -63.95];
const KALU: Point = [-0.5, -63.2];
const RAJU: Point = [-0.55, -62.2];
/** Moti Sardar and his men stand by themselves. */
const SARDAR: Point = [-1.6, -60.7];
/** To the winner he comes from the west: there his face is in the light. */
const FACES: Point = [-2.85, -62.35];
/** Shanto speaks to the village from here, and Mitu is beside him. */
const SPEAKS: Point = [-2.6, -64.6];
const BESIDE: Point = [-2.2, -65.5];
const MEN: Point[] = [[-0.3, -60.9], [-0.7, -59.6], [0.7, -60.1]];
/** Seconds in which the votes are counted on the screen. */
const COUNTS = 5;

/** Everybody who plays here beside the crew. */
export interface ResultCast {
  teacher: Character;
  kalu: Character;
  mitu: Character;
}

/** Mission ণ, the end: in the evening the teacher reads the result, and Shanto is the new chairman. */
export class ResultScene extends TalkScene {
  readonly name = "result";
  private readonly crew: VoteCrew;
  private readonly people: ResultCast;
  private readonly fight: VoteFight;
  private readonly crowd: Crowd;
  private readonly sheet: TallySheet;
  private readonly garland: Garland;
  /** Behind the black picture: it is evening, and the village has come. */
  private readonly evening: () => void;
  private readonly reads = new Action();
  private crowned = false;
  private murmur = 0;
  private time = 0;

  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    mark: THREE.Vector3,
    letter: string,
    folk: Townsfolk,
    crew: VoteCrew,
    people: ResultCast,
    fight: VoteFight,
    crowd: Crowd,
    { sheet, garland }: { sheet: TallySheet; garland: Garland },
    evening: () => void,
  ) {
    super(game, hero, screen, mark, letter, folk, [
      { body: people.teacher, seated: false },
      { body: people.kalu, seated: false },
      { body: people.mitu, seated: false },
      ...[crew.raju, crew.sardar, ...crew.men].map((body) => ({ body, seated: false, stranger: true })),
    ]);
    this.crew = crew;
    this.people = people;
    this.fight = fight;
    this.crowd = crowd;
    this.sheet = sheet;
    this.garland = garland;
    this.evening = evening;
    this.stage.at.set(-1, 0, -62);
    this.stage.room = 9;
    this.axis.set(0, 0, 1);
  }

  /** It begins by itself when the last one has fallen. */
  override get called(): boolean {
    return false;
  }

  protected override starts(): boolean {
    return this.fight.won;
  }

  hint(): string | null {
    return null;
  }

  protected *visit(): Story {
    const { hero, crew, people, film, screen, crowd } = this;
    const { teacher, kalu, mitu } = people;
    const { raju, sardar, men } = crew;
    yield* this.open();
    this.fight.end();
    hero.health.refill();
    yield* this.pass("সন্ধ্যায়, ভোট গোনা শেষে", this.evening);
    crew.show(raju, sardar, ...men);
    this.put(teacher, TEACHER, EAST);
    this.put(hero, HERO, WEST);
    this.put(mitu, MITU, WEST);
    this.put(kalu, KALU, WEST);
    this.put(raju, RAJU, WEST);
    this.put(sardar, SARDAR, WEST);
    men.forEach((man, i) => {
      crew.line(man, [...MEN[i], WEST]);
      this.put(man, MEN[i], WEST);
      this.look(man, teacher);
      this.still(man);
    });
    for (const one of [hero, mitu, kalu, raju, sardar]) this.look(one, teacher);
    this.look(teacher, hero);
    this.still(teacher);
    this.fold(mitu);
    this.fold(kalu);
    this.feel("worried", mitu, raju, kalu);
    this.feel("calm", hero, teacher);
    this.feel("scornful", sardar);
    this.feel("sad", ...men);
    this.reads.on = true;
    crowd.target = this.on(TEACHER).setY(1.6);
    this.murmur = 0.45;
    film.shoot([-6.1, 2.4, -58.9], [-5.6, 2.25, -59.4], [-0.6, 1.05, -62.3], 46, COUNTS + 2);
    yield* wait(0.3);
    screen.set({ black: false });
    yield* wait(0.8);
    // the votes of all three are counted
    screen.set({ tally: tally(useMissions.getState()) });
    yield* wait(COUNTS);
    this.murmur = 0.1;
    this.portrait(teacher, hero, SAYS.result.length + 1, 32);
    this.feel("happy", teacher);
    yield* wait(0.2);
    yield* film.say(teacher, SAYS.result);
    screen.set({ tally: null });
    yield* this.cheer();
    yield* this.loser();
    yield* this.speech();
    yield* this.close([3.6, -57.4], EAST);
  }

  /** The whole field claps, and Shanto wears a garland. */
  private *cheer(): Story {
    const { hero, film, people, crew } = this;
    const { mitu, kalu, teacher } = people;
    this.reads.on = false;
    this.crowned = true;
    this.unfold(mitu);
    this.unfold(kalu);
    this.feel("happy", hero, mitu, kalu, crew.raju, teacher);
    this.feel("angry", crew.sardar);
    for (const one of [mitu, kalu, crew.raju, teacher]) this.look(one, hero);
    this.crowd.target = this.on(HERO).setY(1.6);
    this.applause(4.4);
    this.put(teacher, AT_TABLE, EAST);
    film.shoot([-3.5, 1.72, -61.0], [-3.25, 1.7, -61.15], [-1.4, 1.42, -62.9], 40, 4);
    yield* wait(2.4);
    film.shoot([-5.7, 3, -66.2], [-5.4, 2.9, -65.9], [-0.4, 1.0, -62.6], 48, 4);
    yield* wait(2.2);
  }

  /** Moti Sardar does not take it well. */
  private *loser(): Story {
    const { hero, crew, film } = this;
    const { sardar, men } = crew;
    this.put(sardar, FACES, EAST);
    this.face(sardar, hero);
    this.face(hero, sardar);
    this.feel("calm", hero);
    yield* wait(0.4);
    this.feel("angry", sardar);
    this.portrait(sardar, hero, SAYS.notOver.length + 1, 29, 1.35);
    yield* wait(0.22);
    yield* film.say(sardar, SAYS.notOver);
    for (const one of [sardar, ...men]) this.look(one, null);
    // they go off to the south, where nobody stands
    men.forEach((one, i) => this.send(one, [MEN[i][0] + 5, -55.1 - i * 0.7], 1.45));
    this.send(sardar, [0.6, -54], 1.45);
    film.shoot([-4.3, 2.1, -64.0], [-4.2, 2.1, -63.9], [-0.2, 1.05, -60], 46, 4);
    yield* wait(2.3);
  }

  private *speech(): Story {
    const { hero, people, crew, film } = this;
    const { mitu, kalu } = people;
    this.axis.set(-1, 0, 0);
    this.face(mitu, hero);
    this.face(hero, mitu);
    this.feel("happy", hero);
    yield* wait(0.2);
    yield* this.tell(mitu, hero, SAYS.sir, "happy");
    // now he speaks to all of them
    this.put(hero, SPEAKS, EAST);
    this.put(mitu, BESIDE, EAST);
    this.face(hero, this.on([0.4, -61.6]));
    for (const one of [mitu, kalu, crew.raju]) this.face(one, hero);
    film.shoot([-1, 1.62, -63.35], [-1.1, 1.62, -63.4], [-2.6, 1.5, -64.55], 36, 6, 1.45);
    yield* wait(0.35);
    yield* film.say(hero, SAYS.yours);
    this.applause(3);
    film.shoot([3.7, 2.3, -60.7], [4.3, 2.6, -60.2], [-1.4, 1.05, -64.3], 46, 4);
    yield* until(() => this.crowd.claps.far > 0.5);
    yield* wait(2.7);
  }

  private applause(seconds: number): void {
    this.murmur = 0;
    this.crowd.applaud(seconds);
    AudioManager.get().playEffect("clap.mp3", 0.7);
  }

  protected override tidy(): void {
    this.murmur = 0;
    AudioManager.get().playNearby("murmur.mp3", 0);
    this.reads.stop();
    this.crowned = false;
    this.garland.hide();
    this.sheet.root.visible = false;
    this.axis.set(0, 0, 1);
    this.screen.set({ tally: null });
  }

  protected override hands(dt: number): void {
    const { sheet, garland, hero, people } = this;
    AudioManager.get().playNearby("murmur.mp3", this.murmur);
    const far = this.reads.update(dt, 6);
    sheet.root.visible = far > 0.3;
    if (far > 0.02) readPage(people.teacher, sheet.root, sheet.size, eyesOf(people.teacher), far);
    this.time += dt;
    const claps = this.crowd.claps.far;
    if (claps > 0.02)
      [people.mitu, people.kalu, this.crew.raju].forEach((one, i) => applaud(one, this.time * 0.95 + i * 0.6, claps));
    if (this.crowned) garland.wear(hero);
  }
}
