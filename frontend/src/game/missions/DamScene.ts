import * as THREE from "three";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import type { Point } from "../../world/valopur/plan";
import type { Cycling } from "../Cycling";
import type { Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { type Story, until, wait } from "../story";
import type { DamCrew } from "./DamCrew";
import { TalkScene } from "./TalkScene";
import { SAYS } from "./damLines";

const EAST = Math.PI / 2;
/** Here his bicycle stands meanwhile. */
const PARKING = [49.6, -114.6, 0.4] as const;
const HERO: { from: Point; at: Point } = { from: [54.0, -111.0], at: [56.7, -110.4] };
const RAHIM: Point = [57.9, -110.9];
const KALU: { from: Point; at: Point } = { from: [50.6, -112.9], at: [55.6, -108.9] };
const RAJU: { from: Point; at: Point } = { from: [50.4, -117.0], at: [56.6, -112.4] };

/** Mission দ, first step: the bank of the river is full of holes, and the night is near. */
export class DamScene extends TalkScene {
  readonly name = "dam";
  override readonly ridesIn = true;
  private readonly cycling: Cycling;
  private readonly crew: DamCrew;
  private readonly rahim: Character;
  private readonly kalu: Character;

  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    mark: THREE.Vector3,
    letter: string,
    folk: Townsfolk,
    cycling: Cycling,
    crew: DamCrew,
    rahim: Character,
    kalu: Character,
  ) {
    super(game, hero, screen, mark, letter, folk, [
      { body: rahim, seated: false, stays: true },
      { body: kalu, seated: false, stays: true },
      { body: crew.raju, seated: false, stranger: true },
    ]);
    this.cycling = cycling;
    this.crew = crew;
    this.rahim = rahim;
    this.kalu = kalu;
    this.stage.room = 6;
    this.axis.set(0, 0, 1);
  }

  hint(at: THREE.Vector3): string | null {
    const near = this.tmp.subVectors(at, this.marker.root.position).length() < 12;
    return near && this.marker.shown ? "রহিম চাচার কাছে যাও" : null;
  }

  protected override halt(): void {
    if (this.cycling.busy) this.cycling.halt();
    else super.halt();
  }

  protected override settle(): void {
    if (this.cycling.busy) this.cycling.parkAt(...PARKING);
  }

  protected *visit(): Story {
    const { hero, screen, film, crew, rahim, kalu } = this;
    const { raju } = crew;
    yield* this.open();
    yield* until(() => crew.loaded);
    crew.show(true);
    this.put(hero, HERO.from, EAST);
    this.put(rahim, RAHIM, -EAST);
    this.put(kalu, KALU.from, 0.8);
    this.put(raju, RAJU.from, 0.8);
    this.face(rahim, hero);
    this.look(hero, rahim);
    this.feel("worried", rahim, hero, kalu, raju);
    // the bank, the river behind it, and he who comes to it
    film.shoot([54.9, 2.3, -101.9], [55.1, 2.15, -102.4], [59.9, 0.3, -112.2], 46, 6);
    this.send(hero, HERO.at, 1.9);
    yield* wait(0.4);
    screen.set({ black: false });
    yield* until(() => !this.walks(hero));
    this.face(hero, rahim);
    yield* this.tell(rahim, hero, SAYS.crack, "worried");
    film.silence();
    // one of the holes
    this.look(hero, this.on([60.4, -108.6]));
    film.shoot([58.3, 0.95, -106.9], [58.5, 0.85, -107.1], [60.4, 0.25, -108.7], 40, 4);
    this.send(kalu, KALU.at, 2.2);
    this.send(raju, RAJU.at, 2.2);
    yield* wait(2);
    this.face(kalu, hero);
    this.face(raju, hero);
    this.face(hero, kalu);
    this.feel("angry", hero);
    yield* this.tell(hero, kalu, SAYS.bags, "angry");
    film.silence();
    yield* this.close([56.2, -111.6], -EAST);
  }
}
