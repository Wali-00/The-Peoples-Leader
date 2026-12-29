import * as THREE from "three";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import type { Point } from "../../world/valopur/plan";
import type { Cycling } from "../Cycling";
import type { Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { useMissions } from "../missionStore";
import { type Story, until, wait } from "../story";
import { TalkScene } from "./TalkScene";
import { SAYS } from "./roofLines";

const DOOR: Point = [-23.45, -51.6];
const HERO: Point = [-25.3, -51.9];
const MITU: Point = [-23.9, -52.1];
const TEACHER: Point = [-26.55, -51.35];
/** Afterwards he stands before the school. */
const OUTSIDE: Point = [-17.2, -53.4];
const WEST = -Math.PI / 2;
/** The hole in the roof, for eyes that look up. */
const SKY = new THREE.Vector3(-24.2, 4.4, -54);
/** The class room is darker than the street. */
const INSIDE = 1.75;

/** Mission ঝ, first step: sun falls through the broken roof on wet books, and Shanto promises a new one. */
export class RuinScene extends TalkScene {
  readonly name = "ruin";
  override readonly ridesIn = true;
  private readonly mitu: Character;
  private readonly teacher: Character;
  private readonly cycling: Cycling;

  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    mark: THREE.Vector3,
    letter: string,
    folk: Townsfolk,
    cycling: Cycling,
    mitu: Character,
    teacher: Character,
  ) {
    super(game, hero, screen, mark, letter, folk, [
      { body: mitu, seated: false },
      { body: teacher, seated: false },
    ]);
    this.cycling = cycling;
    this.mitu = mitu;
    this.teacher = teacher;
    this.marker.reach = 1.6;
    this.stage.room = 4;
    this.axis.set(0, 0, -1);
  }

  hint(at: THREE.Vector3): string | null {
    const near = this.tmp.subVectors(at, this.marker.root.position).length() < 12;
    return near && this.marker.shown ? "মাস্টার মশাই ভেতরে আছেন। লাল চিহ্নে দাঁড়াও" : null;
  }

  protected override halt(): void {
    if (this.cycling.busy) this.cycling.halt();
    else super.halt();
  }

  protected override settle(): void {
    if (this.cycling.busy) this.cycling.alight();
  }

  protected override portrait(who: Character, other: Character, seconds?: number, fov?: number): void {
    super.portrait(who, other, seconds, fov, who === this.teacher ? 1.05 : INSIDE);
  }

  protected *visit(): Story {
    const { hero, mitu, teacher, film, screen } = this;
    yield* this.open();
    this.put(hero, DOOR, WEST);
    this.put(mitu, MITU, WEST);
    this.put(teacher, TEACHER, 0.9);
    this.look(teacher, SKY);
    this.look(mitu, SKY);
    this.fold(mitu);
    this.fold(teacher);
    this.feel("sad", teacher, mitu);
    this.feel("worried", hero);
    // first the sky where the roof should be, then the room below it
    film.shoot([-27.6, 1.5, -57.0], [-27.4, 1.55, -56.8], [-24.0, 3.3, -53.4], 62, 5);
    yield* wait(0.4);
    screen.set({ black: false });
    yield* wait(2.6);
    film.shoot([-27.9, 2.35, -56.9], [-27.75, 2.3, -56.6], [-24.6, 0.95, -51.9], 58, 7, 1.15);
    this.send(hero, HERO);
    yield* until(() => !this.walks(hero));
    this.look(hero, SKY);
    yield* wait(0.9);
    this.face(hero, teacher);
    this.face(teacher, hero);
    this.look(mitu, teacher);

    yield* this.tell(teacher, hero, SAYS.ruin, "sad");
    yield* this.tell(teacher, hero, SAYS.wait, "worried");
    this.look(mitu, hero);
    yield* this.tell(hero, teacher, SAYS.ours, "calm");
    this.face(mitu, hero);
    this.feel("surprised", teacher);
    if (useMissions.getState().promise === "roof") {
      this.face(hero, mitu);
      yield* this.tell(mitu, hero, SAYS.promised, "happy");
    }
    this.face(hero, mitu);
    yield* this.tell(mitu, hero, SAYS.money, "worried");
    yield* this.tell(hero, mitu, SAYS.ask, "calm");
    this.feel("happy", teacher, hero);
    yield* this.tell(mitu, hero, SAYS.ledger, "happy");
    yield* wait(0.3);
    yield* this.close(OUTSIDE, -WEST);
  }
}
