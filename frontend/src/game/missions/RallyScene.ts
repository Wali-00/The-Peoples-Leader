import * as THREE from "three";
import { AudioManager } from "../../audio/AudioManager";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import { CHAIRS, type MeetingGround } from "../../world/props/MeetingGround";
import type { Point } from "../../world/valopur/plan";
import type { Cycling } from "../Cycling";
import type { Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { useMissions } from "../missionStore";
import { type Story, until, wait } from "../story";
import { NORTH, SOUTH } from "../villagers";
import { Audience } from "./Audience";
import type { Filming } from "./Filming";
import type { MpCrew } from "./MpCrew";
import { TalkScene } from "./TalkScene";
import { type Asker, type Question, questions } from "./mp";
import { SAYS } from "./mpLines";

/** Who speaks stands here, behind the microphone; the others wait beside it. */
const SPEAKER: Point = [-4, -65.22];
const ASIDE: Point = [-2.3, -65.9];
const RAJU: Point = [-1.2, -66.2];
const MITU: Point = [0.75, -62.9];
/** On the first bench. */
const SEATS: Record<Asker, number> = { rahim: 0, majhi: 2, granny: 3 };

export interface RallyCast {
  teacher: Character;
  rahim: Character;
  majhi: Character;
  kalu: Character;
  mitu: Character;
}

/** Mission ন, first step: the candidate stands before his village, and three people want an account. */
export class RallyScene extends TalkScene {
  readonly name = "rally";
  override readonly ridesIn = true;
  private readonly cycling: Cycling;
  private readonly crew: MpCrew;
  private readonly people: RallyCast;
  private readonly ground: MeetingGround;
  private readonly audience: Audience;
  private readonly filming: Filming;
  private answered: number | null = null;
  private murmur = 0;

  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    mark: THREE.Vector3,
    letter: string,
    folk: Townsfolk,
    cycling: Cycling,
    crew: MpCrew,
    people: RallyCast,
    ground: MeetingGround,
    filming: Filming,
  ) {
    super(game, hero, screen, mark, letter, folk, [
      ...Object.values(people).map((body: Character) => ({ body, seated: false })),
      ...[crew.raju, crew.granny].map((body) => ({ body, seated: false, stranger: true })),
    ]);
    this.cycling = cycling;
    this.crew = crew;
    this.people = people;
    this.ground = ground;
    this.filming = filming;
    this.audience = new Audience(folk, ground);
    this.stage.at.set(-4, 0, -61);
    this.stage.room = 11;
    this.marker.reach = 1.9;
  }

  hint(at: THREE.Vector3): string | null {
    const near = this.tmp.subVectors(at, this.marker.root.position).length() < 12;
    return near && this.marker.shown ? "সবাই তোমার কথা শুনতে এসেছে। লাল চিহ্নের কাছে যাও" : null;
  }

  override answer(i: number): void {
    if (this.screen.view.part === "menu") this.answered = i;
  }

  protected override halt(): void {
    if (this.cycling.busy) this.cycling.halt();
    else super.halt();
  }

  protected override settle(): void {
    if (this.cycling.busy) this.cycling.parkAt(13.6, -54.4, 2.2);
  }

  protected *visit(): Story {
    const { hero, crew, film, screen, people } = this;
    yield* this.open();
    yield* until(() => crew.loaded);
    this.prepare();
    this.murmur = 0.5;
    film.shoot([-9.2, 3.0, -51.6], [-7.9, 2.75, -52.8], [-3.9, 1.3, -64], 46, 5);
    yield* wait(0.3);
    screen.set({ black: false });
    yield* wait(1.9);
    this.murmur = 0.1;
    this.atMicrophone();
    yield* wait(0.25);
    yield* film.say(people.kalu, SAYS.dear);
    this.applause();
    this.put(people.kalu, ASIDE, SOUTH - 0.3);
    this.look(people.kalu, hero);
    this.put(hero, SPEAKER, SOUTH);
    this.look(hero, null);
    this.feel("happy", hero);
    this.sees(hero);
    film.shoot([-2.5, 1.78, -67.0], [-2.7, 1.76, -66.8], [-4.6, 0.95, -58.5], 48, 3);
    yield* wait(1.7);
    this.audience.claps.on = false;
    this.feel("calm", hero);
    this.atMicrophone();
    yield* wait(0.4);
    yield* film.say(hero, SAYS.account);
    let honest = 0;
    for (const question of questions(useMissions.getState())) if (yield* this.asks(question)) honest++;
    useMissions.getState().answerFor(honest);
    this.applause();
    this.feel("happy", hero);
    film.shoot([-3.2, 2.7, -53.4], [-3.6, 2.45, -54.6], [-4.1, 1.25, -63.4], 42, 4);
    yield* wait(2.4);
    yield* this.close([10.6, -56], 1.2);
  }

  /** Behind the black picture everybody takes his place. */
  private prepare(): void {
    const { hero, people, crew, audience, filming, ground } = this;
    const { teacher, rahim, majhi, kalu, mitu } = people;
    crew.show(crew.raju, crew.granny);
    audience.gather();
    this.sit(teacher, CHAIRS[0], SOUTH);
    for (const [who, seat] of [[rahim, SEATS.rahim], [majhi, SEATS.majhi], [crew.granny, SEATS.granny]] as const)
      this.sit(who, ground.seat(0, seat), NORTH);
    this.put(kalu, SPEAKER, SOUTH);
    this.put(hero, ASIDE, SOUTH - 0.3);
    this.put(crew.raju, RAJU, SOUTH - 0.3);
    this.put(mitu, MITU, -2.1);
    this.fold(crew.raju);
    filming.carried = true;
    this.feel("happy", kalu, crew.raju, mitu, teacher, rahim, majhi);
    this.feel("calm", hero, crew.granny);
    this.sees(kalu);
    filming.atOnce();
  }

  /** Everybody looks at the one who speaks. */
  private sees(who: Character): void {
    const { hero, people, crew } = this;
    const { teacher, rahim, majhi, kalu, mitu } = people;
    for (const one of [hero, teacher, rahim, majhi, kalu, mitu, crew.raju, crew.granny]) if (one !== who) this.look(one, who);
    this.look(who, new THREE.Vector3(-4, 1.2, -58));
    this.audience.target = new THREE.Vector3(SPEAKER[0], 1.55, SPEAKER[1]);
    this.filming.target = who;
  }

  /** The face of the one who speaks. */
  private atMicrophone(seconds = 6): void {
    this.film.shoot([-3.1, 1.72, -63.1], [-3.2, 1.7, -63.25], [-4.0, 1.5, -65.2], 32, seconds);
  }

  /** Somebody on the first bench wants to know something. True if Shanto has told the plain truth. */
  private *asks({ who, ask, answers }: Question): Generator<void, boolean, number> {
    const { film, screen, hero, people, crew, ground } = this;
    const body = who === "granny" ? crew.granny : people[who];
    const [x, z] = ground.seat(0, SEATS[who]);
    this.look(hero, body);
    this.feel("doubtful", body);
    film.shoot([x + 0.75, 1.5, z - 2.3], [x + 0.68, 1.47, z - 2.15], [x, 1.02, z], 34, 20);
    yield* wait(0.8);
    this.answered = null;
    // the true words do not always stand in the same place
    const first = SEATS[who] % 3;
    const order = answers.map((_, i) => (i + first) % answers.length);
    screen.set({ part: "menu", ask, answers: order.map((i) => ({ text: answers[i], used: false })) });
    yield* until(() => this.answered !== null);
    screen.set({ part: "busy", ask: null, answers: null });
    const said = order[this.answered!];
    const honest = said === 0;
    this.feel(honest ? "happy" : "sad", body);
    if (honest) this.applause();
    else this.murmur = 0.8;
    yield* wait(1.9);
    this.audience.claps.on = false;
    this.murmur = 0.1;
    return honest;
  }

  private applause(): void {
    this.audience.claps.on = true;
    AudioManager.get().playEffect("clap.mp3", 0.7);
  }

  protected override tidy(): void {
    const { audience, filming, people, crew } = this;
    this.murmur = 0;
    AudioManager.get().playNearby("murmur.mp3", 0);
    filming.carried = false;
    for (const who of [people.teacher, people.rahim, people.majhi, crew.granny]) this.stands(who);
    // Rahim sits at home, too
    for (const who of [people.teacher, people.majhi, crew.granny]) who.play("idle", 0);
    audience.dismiss();
  }

  protected override hands(dt: number): void {
    this.audience.finish(dt);
    this.filming.finish(dt);
    AudioManager.get().playNearby("murmur.mp3", this.murmur);
  }
}
