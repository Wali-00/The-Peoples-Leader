import type * as THREE from "three";
import type { Game } from "../../engine/Game";
import type { Player } from "../../entities/Player";
import type { Cycling } from "../Cycling";
import { ShopVisit, type Screen } from "../ShopVisit";
import { type Story, until, wait } from "../story";

/** Mission চ: the evening has come before everybody was called. The player begins once more. */
export class LateScene extends ShopVisit {
  readonly name = "late";
  override readonly ridesIn = true;
  /** The time is over. */
  wanted = false;
  private readonly cycling: Cycling;
  /** Puts everything back to noon, behind a black picture. */
  private readonly again: () => void;
  private retry = false;

  /** at = where he begins again. */
  constructor(game: Game, hero: Player, screen: Screen, at: THREE.Vector3, cycling: Cycling, again: () => void) {
    super(game, hero, screen, at);
    this.cycling = cycling;
    this.again = again;
    this.stage.room = 0;
    this.marker.visible = false;
  }

  hint(): string | null {
    return null;
  }

  protected override starts(): boolean {
    return this.wanted;
  }

  override answer(): void {
    this.retry = true;
  }

  protected *visit(): Story {
    const { hero, screen, cycling } = this;
    this.wanted = this.retry = false;
    this.holdsHero = true;
    screen.set({ part: "busy", shop: this.name, hint: null });
    if (cycling.busy) cycling.halt();
    else hero.stand(0, null, false);
    yield* wait(0.7);
    screen.set({ part: "menu", late: true });
    yield* until(() => this.retry);
    screen.set({ part: "busy", late: false, black: true });
    yield* wait(0.55);
    this.again();
    hero.root.position.copy(this.stage.at);
    hero.root.rotation.y = Math.PI;
    hero.stand(0, null, false);
    this.game.cameraBehindHero();
    yield* wait(0.3);
    screen.set({ black: false, part: "walk", shop: null });
    this.holdsHero = false;
  }

  turnCamera(): void {
    // the picture stands still
  }

  finish(): void {
    // nobody plays here
  }
}
