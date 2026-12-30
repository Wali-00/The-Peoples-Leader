import type * as THREE from "three";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import type { Point } from "../../world/valopur/plan";
import type { Cycling } from "../Cycling";
import type { Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { type Story, until, wait } from "../story";
import { SOUTH } from "../villagers";
import type { ChoiceCrew } from "./ChoiceCrew";
import { TalkScene } from "./TalkScene";
import { SAYS } from "./choiceLines";

/** The secretary on his chair, and Shanto at the end of his table. */
const SECRETARY: Point = [30.4, -39.22];
const FROM: Point = [32.2, -37.2];
const HERO: Point = [32.05, -38.75];

/** Mission ত, first step: the money of the year is enough for one work only. */
export class FundsScene extends TalkScene {
  readonly name = "funds";
  override readonly ridesIn = true;
  private readonly crew: ChoiceCrew;
  private readonly cycling: Cycling;
  /** Those who sit in the office on other days. */
  private readonly usual: Character[];

  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    mark: THREE.Vector3,
    letter: string,
    folk: Townsfolk,
    cycling: Cycling,
    crew: ChoiceCrew,
    usual: Character[],
  ) {
    super(game, hero, screen, mark, letter, folk, [{ body: crew.secretary, seated: true, stranger: true }]);
    this.crew = crew;
    this.cycling = cycling;
    this.usual = usual;
    this.stage.room = 3.4;
    this.axis.set(-1, 0, 0);
  }

  hint(at: THREE.Vector3): string | null {
    const near = this.tmp.subVectors(at, this.marker.root.position).length() < 9;
    return near && this.marker.shown ? "সচিব সাহেবের ঘরে লাল চিহ্নের কাছে যাও" : null;
  }

  protected override halt(): void {
    if (this.cycling.busy) this.cycling.halt();
    else super.halt();
  }

  protected override settle(): void {
    if (this.cycling.busy) this.cycling.parkAt(38.4, -28.6, 1.4);
  }

  protected *visit(): Story {
    const { hero, film, screen, crew, folk } = this;
    const { secretary } = crew;
    yield* this.open();
    yield* until(() => crew.loaded);
    crew.show(secretary);
    for (const body of this.usual) folk.hide(body);
    this.put(secretary, SECRETARY, SOUTH);
    secretary.play("sit", 0);
    this.lies(secretary);
    this.put(hero, FROM, Math.PI);
    this.look(secretary, hero);
    this.look(hero, secretary);
    this.feel("calm", hero, secretary);
    film.shoot([28.9, 2.1, -36.1], [29.0, 2.05, -36.25], [31.2, 1.5, -39], 50, 5);
    this.send(hero, HERO);
    yield* wait(0.3);
    screen.set({ black: false });
    yield* until(() => !this.walks(hero));
    this.face(hero, secretary);
    yield* wait(0.2);
    film.shoot([31.35, 1.83, -37.95], [31.3, 1.82, -38.0], [30.42, 1.68, -39.1], 33, 60);
    yield* wait(0.15);
    yield* film.say(secretary, SAYS.budget);
    this.feel("calm", hero);
    film.shoot([30.9, 2.12, -37.85], [30.95, 2.12, -37.9], [32.02, 2.0, -38.75], 32, 5, 1.25);
    yield* wait(0.15);
    yield* film.say(hero, SAYS.see);
    yield* wait(0.3);
    yield* this.close([32, -36.6], 0);
  }

  protected override tidy(): void {
    const { crew, folk } = this;
    this.stands(crew.secretary);
    crew.show();
    for (const body of this.usual) folk.bringHome(body);
  }
}
