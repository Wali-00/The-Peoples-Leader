import type * as THREE from "three";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import type { WorkSite } from "../../world/props/WorkSite";
import type { BambooBridge } from "../../world/valopur/BambooBridge";
import type { Point } from "../../world/valopur/plan";
import type { Cycling } from "../Cycling";
import type { Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { useMissions } from "../missionStore";
import { type Story, until, wait } from "../story";
import type { ChoiceCrew } from "./ChoiceCrew";
import type { Crowd } from "./Crowd";
import { TalkScene } from "./TalkScene";
import { type Work, offersFor } from "./choice";
import { SAYS } from "./choiceLines";

const [NORTH, SOUTH, EAST, WEST] = [Math.PI, 0, Math.PI / 2, -Math.PI / 2];
/** Everybody before the office of the Union Parishad. */
const HERO: { from: Point; at: Point } = { from: [36.4, -31.1], at: [36.4, -29.7] };
const RAHIM: Point = [35.5, -27.5];
const MOTHER: Point = [37.2, -27.45];
const KALU: Point = [38.7, -28.9];
const SECRETARY: Point = [34.2, -29.1];
/** The villagers behind them. */
const HEARERS: Point[] = [[34.3, -26.6], [36.3, -26.2], [38.3, -26.4], [39.5, -27.3], [33.2, -27.7]];

/** Where the work begins, and who stands there in the last picture. */
interface Site {
  board: [x: number, z: number, turned: number];
  hero: [x: number, z: number, turned: number];
  parking: [x: number, z: number, turned: number];
  people: Point[];
  from: [x: number, y: number, z: number];
  look: [x: number, y: number, z: number];
}
/** The boards look to the south, where the sun is. */
export const SITES: Record<Work, Site> = {
  bridge: {
    board: [70.6, -14.9, SOUTH],
    hero: [71.5, -12.7, NORTH],
    parking: [66.2, -15.4, 0.6],
    people: [[70.2, -12.5], [73, -12.9], [68.7, -13], [69.2, -11.7], [73.9, -13.8]],
    from: [66.7, 2.3, -8.4],
    look: [71.4, 1.05, -13.6],
  },
  road: {
    board: [26.7, -91, SOUTH],
    hero: [27.1, -88.7, NORTH],
    parking: [19.2, -84.6, 0.2],
    people: [[25.7, -88.6], [28.6, -89], [24.4, -89.4], [24.8, -87.8], [29.4, -90]],
    from: [22.4, 2.3, -84.6],
    look: [27, 1.05, -90],
  },
};

/** Mission ত, last step: he decides what is built first, and the others have to wait. */
export class DecideScene extends TalkScene {
  readonly name = "decide";
  override readonly ridesIn = true;
  private readonly cycling: Cycling;
  private readonly crew: ChoiceCrew;
  private readonly rahim: Character;
  private readonly mother: Character;
  private readonly kalu: Character;
  private readonly villagers: Character[];
  private readonly crowd: Crowd;
  private readonly bridge: BambooBridge;
  private readonly site: WorkSite;
  private chosen: Work | null = null;

  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    mark: THREE.Vector3,
    letter: string,
    folk: Townsfolk,
    cycling: Cycling,
    crew: ChoiceCrew,
    people: { rahim: Character; mother: Character; kalu: Character },
    villagers: Character[],
    crowd: Crowd,
    bridge: BambooBridge,
    site: WorkSite,
  ) {
    const { rahim, mother, kalu } = people;
    super(game, hero, screen, mark, letter, folk, [
      ...[rahim, mother, kalu].map((body) => ({ body, seated: false })),
      { body: crew.secretary, seated: false, stranger: true },
    ]);
    this.cycling = cycling;
    this.crew = crew;
    this.rahim = rahim;
    this.mother = mother;
    this.kalu = kalu;
    this.villagers = villagers;
    this.crowd = crowd;
    this.bridge = bridge;
    this.site = site;
    this.stage.at.set(36.5, 0, -28.4);
    this.stage.room = 6;
    this.axis.set(-1, 0, 0);
  }

  hint(at: THREE.Vector3): string | null {
    const near = this.tmp.subVectors(at, this.marker.root.position).length() < 12;
    return near && this.marker.shown ? "সবাই তোমার কথার অপেক্ষায়। লাল চিহ্নের কাছে যাও" : null;
  }

  protected override halt(): void {
    if (this.cycling.busy) this.cycling.halt();
    else super.halt();
  }

  protected override settle(): void {
    if (this.cycling.busy) this.cycling.parkAt(42.6, -27.4, 1.4);
  }

  override answer(i: number): void {
    const { offers } = this.screen.view;
    if (offers) this.chosen = offers[i].work;
  }

  // ---- the story ----

  protected *visit(): Story {
    const { crew } = this;
    yield* this.open();
    yield* until(() => crew.loaded);
    yield* this.asks();
    const work = this.chosen!;
    useMissions.getState().startWork(work);
    yield* this.tells(work);
    yield* this.pass("এক সপ্তাহ পরে", () => this.toSite(work));
    yield* this.begins(work);
    const [x, z, turned] = SITES[work].hero;
    yield* this.close([x, z], turned);
  }

  private *asks(): Story {
    const { hero, rahim, mother, kalu, crew, crowd, villagers, film, screen } = this;
    const { secretary } = crew;
    crew.show(secretary);
    crowd.gather(villagers.map((body, i) => [body, HEARERS[i]]), HERO.at);
    this.put(hero, HERO.from, SOUTH);
    this.put(rahim, RAHIM, NORTH);
    this.put(mother, MOTHER, NORTH);
    this.put(kalu, KALU, WEST);
    this.put(secretary, SECRETARY, EAST);
    for (const who of [rahim, mother, kalu, secretary]) this.face(who, hero);
    this.look(hero, rahim);
    this.feel("curious", rahim, mother);
    this.feel("calm", hero, kalu, secretary);
    film.shoot([31.6, 2.35, -24.6], [31.9, 2.3, -24.8], [36.6, 1.15, -28.8], 48, 6, 1.1);
    this.send(hero, HERO.at);
    yield* wait(0.3);
    screen.set({ black: false });
    yield* until(() => !this.walks(hero));
    yield* wait(0.5);
    // the picture stays on him while the player thinks
    film.shoot([35.75, 1.75, -27.95], [35.8, 1.75, -28.0], [36.4, 1.28, -29.7], 40, 8);
    this.chosen = null;
    screen.set({ part: "menu", offers: offersFor(useMissions.getState()) });
    yield* until(() => this.chosen !== null);
    screen.set({ part: "busy", offers: null });
  }

  /** He says it, and the one who has to wait answers. */
  private *tells(work: Work): Story {
    const { hero, rahim, mother, crowd } = this;
    const bridge = work === "bridge";
    const [glad, waits] = bridge ? [mother, rahim] : [rahim, mother];
    this.face(hero, glad);
    this.feel("calm", hero);
    yield* this.tell(hero, glad, bridge ? SAYS.bridge : SAYS.road);
    this.feel("happy", glad);
    this.feel("sad", waits);
    crowd.applaud(3.5);
    this.film.shoot([33.3, 2.0, -30.9], [33.5, 1.95, -30.8], [36.9, 1.25, -27.2], 44, 4, 1.35);
    yield* wait(2.1);
    this.face(hero, waits);
    this.portrait(waits, hero, 5, 29, 1.4);
    yield* wait(0.3);
    this.feel("calm", waits);
    yield* this.film.say(waits, bridge ? SAYS.later : SAYS.wait);
    yield* wait(0.5);
  }

  // ---- the first day of the work ----

  /** Behind the black picture everybody goes there. */
  private toSite(work: Work): void {
    const { hero, rahim, mother, kalu, crew, crowd, villagers, bridge, site, cycling } = this;
    const { board, hero: [x, z, turned], parking, people } = SITES[work];
    crew.show();
    bridge.hole = false;
    site.stand(work, board, hero.ground(board[0], board[1]));
    cycling.parkAt(...parking);
    this.put(hero, [x, z], turned);
    const [bx, bz] = board;
    crowd.gather(villagers.slice(0, 3).map((body, i) => [body, people[i + 2]]), [bx, bz]);
    for (const body of villagers.slice(3)) this.folk.bringHome(body);
    this.put(work === "bridge" ? mother : rahim, people[0], NORTH);
    this.put(kalu, people[1], NORTH);
    this.folk.hide(work === "bridge" ? rahim : mother);
    this.stage.at.set(bx, 0, bz + 1.5);
    this.looksAtBoard([hero, kalu, work === "bridge" ? mother : rahim], board);
  }

  private looksAtBoard(who: Character[], [x, z]: readonly number[]): void {
    const at = this.on([x, z]);
    at.y += 1.5;
    for (const one of who) this.face(one, at);
    this.feel("happy", ...who);
  }

  private *begins(work: Work): Story {
    const { film, screen, crowd } = this;
    const { from: [x, y, z], look } = SITES[work];
    film.shoot([x, y, z], [x + 0.6, y - 0.1, z - 0.5], look, 44, 5);
    screen.set({ black: false });
    yield* wait(0.8);
    crowd.applaud(4);
    yield* wait(3.4);
  }

  protected override tidy(): void {
    this.crowd.dismiss();
    this.crew.show();
    this.stage.at.set(36.5, 0, -28.4);
    this.screen.set({ offers: null });
  }
}
