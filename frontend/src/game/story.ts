import type * as THREE from "three";

/**
 * A piece of story, written like a film script: one step after the other.
 * `yield` waits for the next frame and gives back the seconds that passed.
 */
export type Story = Generator<void, void, number>;

export function* wait(seconds: number): Story {
  while (seconds > 0) seconds -= yield;
}

export function* until(done: () => boolean): Story {
  while (!done()) yield;
}

/** Waits for something, but not forever. */
export function* untilOr(done: () => boolean, seconds: number): Story {
  while (!done() && seconds > 0) seconds -= yield;
}

/** Runs the story inside the game. The Game asks it every frame. */
export interface Director {
  /** How fast time runs for everybody: 0 = the world stands still, 1 = normal. */
  readonly timeSpeed: number;
  /** True while the player cannot move Shanto himself. */
  readonly holdsHero: boolean;
  /** True while the story moves the camera, not the player. */
  readonly holdsCamera: boolean;
  /**
   * The story holds the hero, but the player may look around: the camera
   * circles round this point.
   */
  readonly looksAt?: THREE.Vector3 | null;
  /** A film or a visit to a shop runs. */
  readonly shows?: boolean;
  /** Before anybody moves. dt = real seconds. */
  update(dt: number): void;
  /** After everybody moved: faces, looks and the camera. */
  finish(dt: number): void;
}
