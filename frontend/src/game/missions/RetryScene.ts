import type * as THREE from "three";
import type { Game } from "../../engine/Game";
import type { Player } from "../../entities/Player";
import type { Cycling } from "../Cycling";
import { type Failure, ShopVisit, type Screen } from "../ShopVisit";
import { AudioManager } from "../../audio/AudioManager";
import { type Story, until, wait } from "../story";
import type { Line } from "./Film";

/**
 * Something has gone wrong in a mission without a fight, e.g. the evening has come too early.
 * The screen says why, and the player begins this part once more.
 */
export class RetryScene extends ShopVisit {
  readonly name = "retry";
  override readonly ridesIn = true;
  /** He has failed, and this is why. */
  wanted: Failure | null = null;
  /** What somebody calls out just then. */
  cry: Line | null = null;
  /** The way he looks when he begins again; his place then is that of the stage. */
  turned: number;
  private readonly cycling: Cycling;
  /** Puts everything back to the beginning, behind a black picture. */
  private readonly again: () => void;
  private retry = false;

  /** at = where he begins again; turned = the way he looks there. */
  constructor(game: Game, hero: Player, screen: Screen, at: THREE.Vector3, turned: number, cycling: Cycling, again: () => void) {
    super(game, hero, screen, at);
    this.turned = turned;
    this.cycling = cycling;
    this.again = again;
    this.stage.room = 0;
    this.marker.visible = false;
  }

  hint(): string | null {
    return null;
  }

  protected override starts(): boolean {
    return this.wanted !== null;
  }

  override answer(): void {
    this.retry = true;
  }

  protected *visit(): Story {
    const { hero, screen, cycling } = this;
    const failed = this.wanted;
    const { cry } = this;
    this.wanted = this.cry = null;
    this.retry = false;
    this.holdsHero = true;
    screen.set({ part: "busy", shop: this.name, hint: null });
    if (cycling.busy) cycling.halt();
    else hero.stand(0, null, false);
    if (cry) {
      AudioManager.get().playVoice(cry.file!);
      screen.set({ line: { name: cry.name, text: cry.text } });
    }
    yield* wait(cry ? cry.length + 0.2 : 0.7);
    screen.set({ part: "menu", failed, line: null });
    yield* until(() => this.retry);
    screen.set({ part: "busy", failed: null, black: true });
    yield* wait(0.55);
    this.again();
    hero.root.position.copy(this.stage.at);
    hero.root.rotation.y = this.turned;
    hero.compose();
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
