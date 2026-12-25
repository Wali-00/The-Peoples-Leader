import * as THREE from "three";
import type { Game } from "../engine/Game";
import type { Player } from "../entities/Player";
import { MissionMarker } from "../world/MissionMarker";
import type { Story } from "./story";

/** Shops with a menu. */
export type ShopName = "salon" | "cloth" | "shoes" | "tea";

/** What the screen shows while he walks through the bazaar and visits a shop. */
export interface VisitView {
  /** walk = the player moves him; menu = he chooses; work = he is being served. */
  part: "walk" | "busy" | "menu" | "work";
  /** The shop he is in, null in the street. */
  shop: ShopName | null;
  hint: string | null;
  black: boolean;
}

/** The screen of the village: a visit changes a part of the view. */
export interface Screen {
  readonly view: VisitView;
  set(change: Partial<VisitView>): void;
}

/**
 * One service in a shop: Shanto steps on the red signal, the story of the visit
 * runs, and in the end he walks away again.
 */
export abstract class ShopVisit {
  abstract readonly name: ShopName;
  readonly marker: MissionMarker;
  holdsHero = false;
  holdsCamera = false;
  protected readonly game: Game;
  protected readonly hero: Player;
  protected readonly screen: Screen;
  /** What the player has pressed in the menu. */
  protected choice: "buy" | "leave" | null = null;
  protected readonly tmp = new THREE.Vector3();
  private story: Story | null = null;

  constructor(game: Game, hero: Player, screen: Screen, mark: THREE.Vector3) {
    this.game = game;
    this.hero = hero;
    this.screen = screen;
    this.marker = new MissionMarker(mark);
    game.scene.add(this.marker.root);
  }

  /** The visit from the first step to the last. */
  protected abstract visit(): Story;

  /** After everybody moved: faces, hands and the camera. */
  abstract finish(dt: number): void;

  /** Words of help for somebody at this place, or null if he is not near. */
  abstract hint(at: THREE.Vector3): string | null;

  /** True while the visit runs. free = he is not in another shop. */
  update(dt: number, free: boolean): boolean {
    this.marker.update(dt);
    if (!this.story && free && this.marker.entered(this.hero.root.position)) {
      document.exitPointerLock?.();
      this.story = this.visit();
    }
    if (this.story?.next(dt).done) this.story = null;
    return this.story !== null;
  }

  pay(): void {
    if (this.screen.view.part === "menu") this.choice = "buy";
  }

  leave(): void {
    if (this.screen.view.part === "menu") this.choice = "leave";
  }

  /** The player drags the picture: radians. */
  abstract turnCamera(by: number): void;

  /** He walks slowly to a point nearby while the picture turns black. */
  protected *walkTo(to: THREE.Vector3): Story {
    const { hero } = this;
    const from = hero.root.position.clone();
    const seconds = Math.max(0.5, from.distanceTo(to) / 1.25);
    const facing = Math.atan2(to.x - from.x, to.z - from.z);
    hero.play("walk", 0.2);
    hero.setAnimationSpeed(0.75);
    for (let t = 0; t < seconds; t += yield) {
      hero.root.position.lerpVectors(from, to, t / seconds);
      this.turnHero(facing, 0.12);
      if (t > seconds - 0.4) this.screen.set({ black: true });
    }
  }

  protected turnHero(to: number, share: number): void {
    const { rotation } = this.hero.root;
    const off = to - rotation.y;
    rotation.y += Math.atan2(Math.sin(off), Math.cos(off)) * share;
  }

  dispose(): void {
    this.marker.dispose();
  }
}
