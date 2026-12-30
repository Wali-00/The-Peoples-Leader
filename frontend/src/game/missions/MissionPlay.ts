import type { Game } from "../../engine/Game";
import type { ShopVisit } from "../ShopVisit";
import { useGuide } from "../guideStore";
import { stepOf, useMissions } from "../missionStore";
import { MISSIONS } from "./missions";

/** One mission as it is played: its scenes, and what changes in the village meanwhile. */
export abstract class MissionPlay {
  /** Position of this mission in MISSIONS. */
  protected readonly index: number;
  /** The scene of each step; null = nothing of its own happens there. */
  protected abstract readonly parts: (ShopVisit | null)[];
  /** The step that was prepared last; null = this mission is not on. */
  protected step: number | null = null;
  private readonly game: Game;

  constructor(game: Game, index: number) {
    this.game = game;
    this.index = index;
  }

  get letter(): string {
    return MISSIONS[this.index].letter;
  }

  get scenes(): ShopVisit[] {
    return this.parts.filter((scene) => scene !== null);
  }

  /** He fights: meanwhile he cannot sit down or ride away. */
  get fights(): boolean {
    return false;
  }

  /** Words of help that are true wherever he is, also on his bicycle; null = none now. */
  get hint(): string | null {
    return null;
  }

  /** After he has lost: the fight once more, from its beginning. */
  tryAgain(): void {
    // most missions have no fight
  }

  /** What helps somebody who has lost. */
  get advice(): string {
    return "আগে ব্লক করো, তারপর সুযোগ বুঝে লাথি মারো।";
  }

  /** Every frame, before any mission goes on: one that is over tidies up. */
  close(): void {
    const { now, over } = useMissions.getState();
    if (this.step === null || (now === this.index && !over)) return;
    this.step = null;
    this.end();
  }

  /** Every frame: brings everything into the state of the present step. */
  update(): void {
    const { now, step, over } = useMissions.getState();
    if (now === this.index && !over) {
      this.game.mission = now + 1;
      if (step !== this.step) {
        this.step = step;
        this.begin(step);
      }
      this.during(step);
    }
    for (const scene of this.scenes) scene.asleep = this.step === null;
    this.parts.forEach((scene, i) => {
      if (!scene) return;
      const wanted = i === this.step;
      scene.asleep = !wanted;
      scene.marker.visible = wanted && !scene.running && scene.called;
    });
  }

  /** A step begins, or the game begins in the middle of it. */
  protected abstract begin(step: number): void;

  /** Every frame of a step. */
  protected abstract during(step: number): void;

  /** The mission is over, or the player has chosen another one. */
  protected abstract end(): void;

  /** After everybody moved. free = he walks or rides and is not in a shop. */
  abstract finish(dt: number, free: boolean): void;

  abstract dispose(): void;

  /** The map shows the way to the present step. */
  protected showWay(): void {
    const { at, place } = stepOf(useMissions.getState())!;
    useGuide.getState().lead({ name: place, icon: this.letter, at });
  }
}
