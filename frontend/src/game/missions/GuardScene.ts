import type * as THREE from "three";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import type { Point } from "../../world/valopur/plan";
import type { Cycling } from "../Cycling";
import type { Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { type Story, until, wait } from "../story";
import { TalkScene } from "./TalkScene";
import type { VoteCrew } from "./VoteCrew";
import { HERO_START, MEN_START } from "./VoteFight";
import { PARKING } from "./VoteScene";
import { TEACHER } from "./vote";
import { SAYS } from "./voteLines";

const [EAST, WEST] = [Math.PI / 2, -Math.PI / 2];
const HERO: Point = [HERO_START[0], HERO_START[1]];
/** Raju comes running from the gate. */
const RAJU: { from: Point; at: Point } = { from: [9.5, -56.2], at: [-0.1, -57.9] };
const KALU: Point = [-2.2, -59.3];
/** Moti Sardar and his men come onto the field. */
const SARDAR: { from: Point; at: Point } = { from: [13.2, -56.0], at: [8, -56.2] };
const MEN_FROM: Point[] = [[11.8, -56.3], [12.4, -54.6], [11.4, -57.6]];
const MEN_AT: Point[] = [[6.3, -56.9], [6.6, -55], [6.7, -58.5]];
/** During the fight he watches from the gate. */
export const WATCHES: [number, number, number] = [12.9, -52.7, WEST];

/** Mission ণ, third step: shortly before the end Moti Sardar wants to have the ballot box. */
export class GuardScene extends TalkScene {
  readonly name = "guard";
  override readonly ridesIn = true;
  private readonly cycling: Cycling;
  private readonly crew: VoteCrew;
  private readonly teacher: Character;
  private readonly kalu: Character;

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
    kalu: Character,
  ) {
    super(game, hero, screen, mark, letter, folk, [
      { body: teacher, seated: false, stays: true },
      { body: kalu, seated: false, stays: true },
      ...[crew.raju, crew.sardar, ...crew.men].map((body) => ({ body, seated: false, stranger: true })),
    ]);
    this.cycling = cycling;
    this.crew = crew;
    this.teacher = teacher;
    this.kalu = kalu;
    this.stage.at.set(2, 0, -58);
    this.stage.room = 12;
    this.axis.set(0, 0, 1);
  }

  hint(at: THREE.Vector3): string | null {
    const near = this.tmp.subVectors(at, this.marker.root.position).length() < 9;
    return near && this.marker.shown ? "ভোটের বাক্সের কাছে লাল চিহ্নের কাছে দাঁড়াও" : null;
  }

  protected override halt(): void {
    if (this.cycling.busy) this.cycling.halt();
    else super.halt();
  }

  protected override settle(): void {
    if (this.cycling.busy) this.cycling.parkAt(...PARKING);
  }

  protected *visit(): Story {
    const { hero, crew, kalu, teacher, film, screen } = this;
    const { raju, sardar, men } = crew;
    yield* this.open();
    yield* until(() => crew.loaded);
    crew.show(raju, sardar, ...men);
    this.put(teacher, TEACHER, EAST);
    this.put(hero, HERO, EAST);
    this.put(kalu, KALU, EAST);
    this.put(raju, RAJU.from, WEST);
    this.put(sardar, SARDAR.from, WEST);
    men.forEach((man, i) => {
      crew.line(man, [...MEN_FROM[i], WEST]);
      this.put(man, MEN_FROM[i], WEST);
      this.still(man);
      this.look(man, hero);
    });
    for (const one of [hero, kalu, teacher]) this.look(one, raju);
    this.look(raju, hero);
    this.feel("calm", hero, kalu);
    this.feel("worried", raju, teacher);
    film.shoot([-4.4, 2.3, -55.4], [-4.1, 2.2, -55.6], [2.6, 1, -57.6], 46, 5);
    this.send(raju, RAJU.at, 3.6);
    yield* wait(0.3);
    screen.set({ black: false });
    yield* until(() => !this.walks(raju));
    this.face(raju, hero);
    this.face(hero, raju);
    yield* wait(0.15);
    yield* this.tell(raju, hero, SAYS.coming, "worried");

    // they come over the field
    this.send(raju, [-2.3, -60.3]);
    this.look(raju, sardar);
    this.face(hero, sardar);
    this.face(kalu, sardar);
    this.feel("angry", hero, kalu, sardar, ...men);
    this.send(sardar, SARDAR.at, 1.5);
    men.forEach((man, i) => this.send(man, MEN_AT[i], 1.6));
    film.shoot([1.6, 1.7, -60.1], [2, 1.65, -59.8], [9.4, 1.2, -55.9], 30, 5, 1.15);
    yield* until(() => !this.walks(sardar));
    yield* this.tell(sardar, hero, SAYS.river, "angry");
    yield* this.tell(kalu, sardar, SAYS.guard, "angry");
    this.face(raju, sardar);
    film.shoot([-4.3, 2, -58.6], [-4.2, 1.95, -58.5], [4, 1.05, -57], 46, 3);
    men.forEach((man, i) => this.send(man, [MEN_START[i][0] + 0.3, MEN_START[i][1]], 2.6));
    yield* wait(1.3);
    yield* this.close(HERO, EAST);
  }

  protected override tidy(): void {
    // the fight puts everybody into his place
  }
}
