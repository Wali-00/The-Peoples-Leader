import type * as THREE from "three";
import type { Game } from "../../engine/Game";
import type { Player } from "../../entities/Player";
import type { Resting } from "../Resting";
import { ShopVisit, type Screen } from "../ShopVisit";
import type { Story } from "../story";

/** The red signal beside his bed: there the day ends. How he lies down is told in Resting. */
export class BedScene extends ShopVisit {
  readonly name = "bed";
  private readonly rest: Resting;
  private readonly words: string;

  /** words = what the screen says when he comes near. */
  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    mark: THREE.Vector3,
    letter: string,
    rest: Resting,
    words = "আজকের দিন শেষ। ঘুমাতে বিছানার পাশে লাল চিহ্নের কাছে যাও",
  ) {
    super(game, hero, screen, mark, letter);
    this.rest = rest;
    this.words = words;
  }

  hint(at: THREE.Vector3): string | null {
    const near = this.tmp.subVectors(at, this.marker.root.position).length() < 7;
    return near && this.marker.shown ? this.words : null;
  }

  /** He lies down by himself, as if the player had pressed Q. */
  protected override starts(): boolean {
    if (super.starts()) this.rest.lieDownNow();
    return false;
  }

  protected *visit(): Story {
    // nothing of its own: see starts()
  }

  turnCamera(): void {
    // he keeps the usual camera
  }

  finish(): void {
    // Resting moves him
  }
}
