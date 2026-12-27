import type * as THREE from "three";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import type { Cycling } from "../Cycling";
import type { Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { FilmScene, type Other } from "./FilmScene";

/** So near to the signal he has to come with the bicycle. */
const REACH = 1.9;
/** On foot, Mitu is with him if she is not farther away than this. */
const TOGETHER = 14;

/** A film that begins when Shanto comes with Mitu, on the bicycle or on foot. */
export abstract class ArrivalScene extends FilmScene {
  override readonly ridesIn = true;
  protected readonly mitu: Character;
  protected readonly cycling: Cycling;
  /** Here the bicycle stands during the film: its hind wheel, and the way it looks. */
  protected abstract readonly parking: [x: number, z: number, turned: number];

  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    mark: THREE.Vector3,
    letter: string,
    folk: Townsfolk,
    mitu: Character,
    cycling: Cycling,
    others: Other[] = [],
  ) {
    super(game, hero, screen, mark, letter, folk, [
      { body: mitu, seated: false, stays: true },
      ...others,
    ]);
    this.mitu = mitu;
    this.cycling = cycling;
    this.marker.reach = REACH;
  }

  override get called(): boolean {
    const near = this.mitu.root.position.distanceTo(this.hero.root.position) < TOGETHER;
    return this.cycling.pillion.carries(this.mitu) || (near && !this.cycling.busy);
  }

  protected override halt(): void {
    if (this.cycling.busy) this.cycling.halt();
    else super.halt();
  }

  protected override settle(): void {
    this.cycling.parkAt(...this.parking);
  }
}
