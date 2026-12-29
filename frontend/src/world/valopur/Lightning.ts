import * as THREE from "three";
import { AudioManager } from "../../audio/AudioManager";

/** Seconds between two flashes. */
const PAUSE = { least: 5, most: 13 };
/** A flash is several short ones: seconds after its beginning, and how bright each is. */
const PULSES: [at: number, bright: number][] = [
  [0, 0.7],
  [0.09, 1],
  [0.3, 0.55],
];

/** Lightning lights the whole land for a moment; a little later one hears the thunder. */
export class Lightning {
  /** How bright it is just now, 0..1. */
  readonly flash = { value: 0 };
  /** Where the bolt stands in the sky: its direction, a number for its shape, and how far away the storm is (0..1). */
  readonly bolt = { value: new THREE.Vector3(0, 1, 0.5) };
  private age = 9;
  private strong = 1;
  private next = 4;
  /** Seconds until the thunder is heard; null = it was heard already. */
  private rolls: number | null = null;

  /** A film wants one just now. toward = in this direction (radians); far = seconds until the thunder. */
  strike(toward = Math.random() * Math.PI * 2, far = 0.5 + Math.random() * 2.2): void {
    this.age = 0;
    this.strong = THREE.MathUtils.clamp(1.15 - far * 0.25, 0.35, 1);
    this.bolt.value.set(toward, 1 + Math.random() * 50, Math.min(1, far / 2.7));
    this.rolls = far;
    this.next = PAUSE.least + Math.random() * (PAUSE.most - PAUSE.least);
  }

  /** quiet = no new flash by itself, e.g. while a film decides. */
  update(dt: number, quiet: boolean): void {
    if (!quiet) this.next -= dt;
    if (this.next <= 0) this.strike();
    this.age += dt;
    let bright = 0;
    for (const [at, high] of PULSES)
      if (this.age >= at) bright = Math.max(bright, high * Math.exp(-(this.age - at) * 11));
    this.flash.value = bright < 0.004 ? 0 : bright * this.strong;
    if (this.rolls === null) return;
    this.rolls -= dt;
    if (this.rolls > 0) return;
    this.rolls = null;
    AudioManager.get().playEffect("thunder.mp3", 0.35 + 0.5 * this.strong, 0.12);
  }

  stop(): void {
    this.flash.value = 0;
    this.age = 9;
    this.rolls = null;
  }
}
