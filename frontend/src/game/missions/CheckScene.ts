import type * as THREE from "three";
import { AudioManager } from "../../audio/AudioManager";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import type { VotePlace } from "../../world/props/VotePlace";
import type { Point } from "../../world/valopur/plan";
import type { Cycling } from "../Cycling";
import type { Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { useMissions } from "../missionStore";
import { type Story, until, wait } from "../story";
import { TalkScene } from "./TalkScene";
import type { VoteCrew } from "./VoteCrew";
import { PARKING } from "./VoteScene";
import { FRONT, TEACHER, VOTERS, inLine } from "./vote";
import { SAYS } from "./voteLines";

const [EAST, WEST] = [Math.PI / 2, -Math.PI / 2];
/** Shanto stands beside the teacher and looks at the list. */
const HERO: Point = [-5.5, -61.3];
/** With his ballot a voter goes to the booth; the picture does not show him there any more. */
const TO_BOOTH: Point[] = [[-3.45, -63.5], [-3.4, -65.2]];
/** A false voter runs away over the field. */
const AWAY: Point[] = [[-3.7, -60.3], [2.5, -58.6], [10, -55]];
const RUNS = 3.4;
const [LETS, STOPS] = [0, 1];
const ANSWERS = ["ঠিক আছে, ব্যালট দিন", "থামুন! এটা জাল ভোট"];

/** Mission ণ, second step: the player compares seven voters with the list, and finds the false ones. */
export class CheckScene extends TalkScene {
  readonly name = "voters";
  override readonly ridesIn = true;
  private readonly cycling: Cycling;
  private readonly crew: VoteCrew;
  private readonly teacher: Character;
  private readonly ground: VotePlace;
  private readonly voters: Character[];
  /** Behind the black picture: the line of the villagers makes room for that of the film. */
  private readonly alone: () => void;
  private answered: number | null = null;
  private murmur = 0;
  /** Those who go away, and the points before them. */
  private readonly ways = new Map<Character, { points: Point[]; pace: number }>();

  /** villagers = those of QUEUE. */
  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    mark: THREE.Vector3,
    letter: string,
    folk: Townsfolk,
    cycling: Cycling,
    crew: VoteCrew,
    teacher: Character,
    villagers: Character[],
    ground: VotePlace,
    alone: () => void,
  ) {
    const voters = VOTERS.map(({ body }) => ("man" in body ? crew.men[body.man] : villagers[body.villager]));
    super(game, hero, screen, mark, letter, folk, [
      { body: teacher, seated: false, stays: true },
      ...voters.map((body, i) => ({ body, seated: false, stranger: "man" in VOTERS[i].body })),
    ]);
    this.cycling = cycling;
    this.crew = crew;
    this.teacher = teacher;
    this.ground = ground;
    this.voters = voters;
    this.alone = alone;
    this.stage.at.set(-3.4, 0, -62.5);
    this.stage.room = 9;
    this.axis.set(0, 0, 1);
  }

  hint(at: THREE.Vector3): string | null {
    const near = this.tmp.subVectors(at, this.marker.root.position).length() < 9;
    return near && this.marker.shown ? "মাস্টার মশাইয়ের পাশে গিয়ে ভোটার তালিকা দেখো" : null;
  }

  override answer(i: number): void {
    if (this.screen.view.voter) this.answered = i;
  }

  protected override halt(): void {
    if (this.cycling.busy) this.cycling.halt();
    else super.halt();
  }

  protected override settle(): void {
    if (this.cycling.busy) this.cycling.parkAt(...PARKING);
  }

  protected *visit(): Story {
    const { hero, teacher, crew, voters, film, screen, ground } = this;
    yield* this.open();
    yield* until(() => crew.loaded);
    this.alone();
    crew.show(...crew.men);
    for (const man of crew.men) crew.line(man, [0, -62, WEST]);
    voters.forEach((one, i) => {
      this.put(one, inLine(i), WEST);
      this.look(one, teacher);
      this.still(one);
    });
    this.put(teacher, TEACHER, EAST);
    this.put(hero, HERO, EAST);
    this.fold(hero);
    this.feel("calm", hero, teacher, ...voters);
    film.shoot([-7.4, 2.6, -58.8], [-7.2, 2.5, -59.1], [-1.6, 0.9, -62.2], 48, 5);
    yield* wait(0.3);
    screen.set({ black: false });
    yield* wait(1.6);
    let caught = 0;
    for (let i = 0; i < voters.length; i++) {
      if (yield* this.check(i, caught === 0)) caught++;
      ground.fill(0.45 + (0.3 * (i + 1)) / voters.length);
    }
    useMissions.getState().catchFalse(caught);
    yield* wait(0.8);
    this.tellNote(null);
    yield* this.pass("বিকেল চারটা, ভোট শেষের পথে", () => {});
    yield* this.close([-1.2, -56.4], EAST);
  }

  /** One voter comes to the table. True = he was false, and the player has found out. */
  private *check(i: number, first: boolean): Generator<void, boolean, number> {
    const { voters, screen, film, teacher, hero } = this;
    const who = voters[i];
    const { entry, real } = VOTERS[i];
    // everybody moves up
    for (let k = i; k < voters.length; k++) this.send(voters[k], k === i ? FRONT : inLine(k - i - 1));
    if (i > 0) yield* wait(0.5);
    const eyes = who.height * 0.93;
    film.shoot([-5.1, eyes + 0.05, -61.3], [-5.05, eyes + 0.04, -61.36], [FRONT[0], eyes - 0.1, FRONT[1] + 0.12], 38, 60, 1.25);
    yield* until(() => !this.walks(who));
    this.face(who, teacher);
    this.look(teacher, who);
    this.look(hero, who);
    yield* wait(0.25);
    this.answered = null;
    screen.set({
      part: "menu",
      voter: entry,
      ask: "মুখ আর তালিকা মিলছে?",
      answers: ANSWERS.map((text) => ({ text, used: false })),
    });
    yield* until(() => this.answered !== null);
    this.tellNote(null);
    const stopped = this.answered === STOPS;
    screen.set({ part: "busy", voter: null, ask: null, answers: null });
    if (real && stopped) {
      this.feel("sad", who);
      this.murmur = 0.5;
      yield* this.tell(teacher, who, SAYS.real, "calm");
      this.murmur = 0;
    }
    if (real || this.answered === LETS) {
      if (!real) {
        this.feel("scornful", who);
        AudioManager.get().playEffect("bump.mp3", 0.3);
        yield* wait(0.5);
      }
      if (!real) this.tellNote("ভুল হয়ে গেল! একটা জাল ভোট ঢুকে গেছে");
      else if (!stopped) this.tellNote("ঠিক! উনি আসল ভোটার");
      this.leaves(who, TO_BOOTH);
      return false;
    }
    this.feel("surprised", who);
    this.look(who, hero);
    if (first) yield* this.tell(who, hero, SAYS.caught, "worried");
    else yield* wait(0.7);
    this.tellNote("জাল ভোটার ধরা পড়েছে");
    this.leaves(who, AWAY, RUNS);
    return true;
  }

  private tellNote(note: string | null): void {
    this.screen.set({ hint: note });
  }

  private leaves(who: Character, points: Point[], pace = 1.3): void {
    this.look(who, null);
    this.ways.set(who, { points: [...points], pace });
  }

  override update(dt: number, free: boolean): boolean {
    const runs = super.update(dt, free);
    for (const [who, { points, pace }] of this.ways) {
      if (this.walks(who)) continue;
      const next = points.shift();
      if (next) this.send(who, next, pace);
      else {
        this.ways.delete(who);
        this.vanish(who);
      }
    }
    return runs;
  }

  /** The picture does not show him any more. */
  private vanish(who: Character): void {
    const { crew, folk, voters } = this;
    const man = crew.men.find((one) => one === who);
    if (man) crew.leave(man);
    else if (voters.includes(who)) folk.hide(who);
  }

  protected override tidy(): void {
    this.murmur = 0;
    this.ways.clear();
    AudioManager.get().playNearby("murmur.mp3", 0);
    this.crew.show();
    this.tellNote(null);
    this.screen.set({ voter: null });
  }

  protected override hands(): void {
    AudioManager.get().playNearby("murmur.mp3", this.murmur);
  }
}
