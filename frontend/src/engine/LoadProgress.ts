import * as THREE from "three";

/** Downloading takes most of the time; the rest is the work of the graphics card. */
const FILES = 0.72;

/**
 * How far a new part of the game is, from 0 to 1, for the loading bar. It counts the
 * files that three.js downloads and never goes back, even when new files are found.
 */
export class LoadProgress {
  private now = 0;
  private stopped = false;
  private readonly show: (part: number) => void;

  /** expected = about how many files this part needs. */
  constructor(expected: number, show: (part: number) => void) {
    this.show = show;
    let first = -1;
    THREE.DefaultLoadingManager.onProgress = (_, loaded, total) => {
      // the manager counts on from the parts before
      if (first < 0) first = loaded - 1;
      const all = Math.max(expected, total - first);
      this.goTo((FILES * (loaded - first)) / all);
    };
  }

  /** The files are there; part = how far the graphics card is, 0..1. */
  readonly prepare = (part: number): void => {
    this.goTo(FILES + (1 - FILES) * part);
  };

  private goTo(part: number): void {
    if (this.stopped || part <= this.now) return;
    this.now = Math.min(1, part);
    this.show(this.now);
  }

  stop(): void {
    if (this.stopped) return;
    this.stopped = true;
    THREE.DefaultLoadingManager.onProgress = () => {};
  }
}
