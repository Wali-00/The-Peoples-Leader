import type * as THREE from "three";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import type { Point } from "../../world/valopur/plan";
import type { Cycling } from "../Cycling";
import type { Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { useMissions } from "../missionStore";
import { type Story, until, wait } from "../story";
import { NORTH, SOUTH } from "../villagers";
import type { SirCrew } from "./SirCrew";
import { TalkScene } from "./TalkScene";
import { type ElectionSymbol, SIGNERS } from "./nomination";
import { SAYS } from "./sirLines";

/** The secretary on his chair, and Shanto at the end of his table. */
const SECRETARY: Point = [30.4, -39.22];
const FROM: Point = [32.2, -37.2];
const HERO: Point = [32.05, -38.75];
/** Moti Sardar comes in from the veranda. */
const DOOR: Point = [31.35, -33.1];
const SARDAR: Point = [31.85, -35.95];
/** Shanto turns round to him here. */
const FACING: Point = [32.05, -37.55];

/** Mission ড, last step: Shanto hands in the form, takes his symbol, and Moti Sardar wants the same chair. */
export class OfficeScene extends TalkScene {
  readonly name = "office";
  override readonly ridesIn = true;
  private readonly crew: SirCrew;
  private readonly cycling: Cycling;
  /** Those who sit in the office on other days. */
  private readonly usual: Character[];
  /** Behind the black picture: only these are there. */
  private readonly alone: () => void;
  private chosen: ElectionSymbol | null = null;

  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    mark: THREE.Vector3,
    letter: string,
    folk: Townsfolk,
    cycling: Cycling,
    crew: SirCrew,
    usual: Character[],
    alone: () => void,
  ) {
    super(game, hero, screen, mark, letter, folk, [
      { body: crew.secretary, seated: true, stranger: true },
      { body: crew.sardar, seated: false, stranger: true },
    ]);
    this.crew = crew;
    this.cycling = cycling;
    this.usual = usual;
    this.alone = alone;
    this.stage.room = 3.4;
    this.axis.set(-1, 0, 0);
  }

  hint(at: THREE.Vector3): string | null {
    const near = this.tmp.subVectors(at, this.marker.root.position).length() < 9;
    return near && this.marker.shown ? "ফরম জমা দিতে সচিব সাহেবের ঘরে লাল চিহ্নের কাছে যাও" : null;
  }

  protected override halt(): void {
    if (this.cycling.busy) this.cycling.halt();
    else super.halt();
  }

  protected override settle(): void {
    if (this.cycling.busy) this.cycling.parkAt(38.4, -28.6, 1.4);
  }

  override elect(symbol: ElectionSymbol): void {
    if (this.screen.view.form?.choosing) this.chosen = symbol;
  }

  protected *visit(): Story {
    const { hero, film, screen, crew, folk } = this;
    const { secretary, sardar } = crew;
    yield* this.open();
    yield* until(() => crew.loaded);
    this.alone();
    for (const body of this.usual) folk.hide(body);
    this.put(secretary, SECRETARY, SOUTH);
    secretary.play("sit", 0);
    this.lies(secretary);
    this.put(sardar, DOOR, NORTH);
    this.put(hero, FROM, Math.PI);
    this.look(secretary, hero);
    this.look(hero, secretary);
    this.feel("doubtful", secretary);
    this.feel("calm", hero);
    film.shoot([28.9, 2.1, -36.1], [29.0, 2.05, -36.25], [31.2, 1.5, -39], 50, 5);
    this.send(hero, HERO);
    yield* wait(0.3);
    screen.set({ black: false });
    yield* until(() => !this.walks(hero));
    this.face(hero, secretary);
    yield* wait(0.3);
    film.shoot([31.35, 1.83, -37.95], [31.3, 1.82, -38.0], [30.42, 1.68, -39.1], 33, 60);
    yield* wait(0.2);
    yield* film.say(secretary, SAYS.symbol);
    // the form is on the right half of the picture
    film.shoot([31.35, 1.83, -37.95], [31.33, 1.83, -37.97], [30.76, 1.68, -39.36], 40, 60);
    yield* this.choose();
    yield* this.rival();
    yield* this.close([32, -36.6], 0);
  }

  /** The player takes his symbol on the form itself. */
  private *choose(): Story {
    const { screen } = this;
    this.chosen = null;
    screen.set({ part: "menu", form: { signed: SIGNERS, symbol: null, choosing: true } });
    yield* until(() => this.chosen !== null);
    const symbol = this.chosen!;
    useMissions.getState().elect(symbol);
    screen.set({ part: "busy", form: { signed: SIGNERS, symbol, choosing: false } });
    yield* wait(1.8);
    screen.set({ form: null });
  }

  private *rival(): Story {
    const { hero } = this;
    const { secretary, sardar } = this.crew;
    this.feel("scornful", sardar);
    this.film.shoot([28.95, 2.2, -36.2], [29.05, 2.15, -36.2], [32, 1.45, -36.35], 58, 5);
    this.send(sardar, SARDAR);
    this.look(secretary, sardar);
    this.look(sardar, hero);
    yield* wait(0.7);
    this.send(hero, FACING, 0.8);
    this.face(hero, sardar);
    yield* until(() => !this.walks(sardar));
    this.face(sardar, hero);
    this.feel("worried", secretary);
    yield* wait(0.35);
    yield* this.tell(sardar, hero, SAYS.seat, "scornful");
    yield* this.tell(hero, sardar, SAYS.people, "calm");
    this.portrait(sardar, hero, 3);
    this.feel("angry", sardar);
    yield* wait(1.3);
  }

  protected override tidy(): void {
    const { crew, folk, screen } = this;
    screen.set({ form: null });
    this.stands(crew.secretary);
    crew.show();
    for (const body of this.usual) folk.bringHome(body);
  }
}
