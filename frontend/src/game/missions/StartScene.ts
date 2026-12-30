import * as THREE from "three";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import type { Point } from "../../world/valopur/plan";
import type { Cycling } from "../Cycling";
import type { Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { type Story, until, wait } from "../story";
import type { PollCrew } from "./PollCrew";
import { TalkScene } from "./TalkScene";
import { SAYS } from "./pollLines";

/** Before the van: where Kalu and Raju wait, and where Shanto comes to them. */
export const WAIT: { kalu: Point; raju: Point } = { kalu: [26.7, 10.8], raju: [26.5, 12.1] };
const HERO: { from: Point; at: Point } = { from: [21.7, 10.7], at: [24.8, 10.9] };

/** Mission ঢ, first step: the van with the loudspeaker is ready, and Kalu wants to speak into it. */
export class StartScene extends TalkScene {
  readonly name = "canvass";
  override readonly ridesIn = true;
  private readonly crew: PollCrew;
  private readonly kalu: Character;
  private readonly cycling: Cycling;

  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    mark: THREE.Vector3,
    letter: string,
    folk: Townsfolk,
    cycling: Cycling,
    crew: PollCrew,
    kalu: Character,
  ) {
    super(game, hero, screen, mark, letter, folk, [
      { body: kalu, seated: false, stays: true },
      { body: crew.raju, seated: false, stranger: true },
    ]);
    this.crew = crew;
    this.kalu = kalu;
    this.cycling = cycling;
    this.stage.at.set(25.6, 0, 11);
    this.stage.room = 4;
    this.axis.set(0, 0, -1);
  }

  hint(at: THREE.Vector3): string | null {
    const near = this.tmp.subVectors(at, this.marker.root.position).length() < 9;
    return near && this.marker.shown ? "প্রচারের ভ্যানের সামনে লাল চিহ্নের কাছে যাও" : null;
  }

  protected override halt(): void {
    if (this.cycling.busy) this.cycling.halt();
    else super.halt();
  }

  protected override settle(): void {
    if (this.cycling.busy) this.cycling.parkAt(20.2, 12.4, -Math.PI / 2);
  }

  protected *visit(): Story {
    const { hero, kalu, crew, screen, film, folk } = this;
    const { raju } = crew;
    yield* this.open();
    yield* until(() => crew.loaded);
    folk.clearRoad(true);
    this.put(kalu, WAIT.kalu, -Math.PI / 2);
    this.put(raju, WAIT.raju, -Math.PI / 2);
    this.put(hero, HERO.from, Math.PI / 2);
    for (const who of [kalu, raju]) this.face(who, hero);
    this.look(hero, kalu);
    this.feel("happy", hero, kalu, raju);
    this.fold(raju);
    // the van with the banner is behind them
    film.shoot([21.7, 2.0, 7.0], [22.4, 1.9, 7.3], [27.6, 1.35, 11.2], 46, 5);
    this.send(hero, HERO.at);
    yield* wait(0.3);
    screen.set({ black: false });
    yield* until(() => !this.walks(hero));
    this.face(hero, kalu);
    yield* wait(0.3);
    yield* this.tell(kalu, hero, SAYS.mic, "happy");
    this.look(hero, raju);
    this.look(kalu, raju);
    yield* this.tell(raju, hero, SAYS.sweets, "happy");
    this.look(kalu, hero);
    yield* this.tell(hero, kalu, SAYS.listen, "calm");
    yield* this.close([24, 10.9], Math.PI / 2);
  }

  protected override tidy(): void {
    this.folk.clearRoad(false);
  }
}
