import * as THREE from "three";
import type { Character, FaceShape } from "./Character";

/**
 * What somebody feels, as his face shows it. More than 1 is a strong expression;
 * less than 0 turns a shape round: brows go up instead of down, and the corners of
 * the mouth lift instead of falling.
 */
const MOODS = {
  calm: {},
  happy: { frown: -1.5, wide: 0.12, blink: 0.14 },
  laughing: { frown: -1.3, wide: 0.55, jawOpen: 0.2, blink: 0.24, browDown: -0.5 },
  curious: { browDown: -1.5, frown: -0.6 },
  surprised: { browDown: -2, jawOpen: 0.3, frown: -0.2, blink: -0.25 },
  worried: { browSad: 1.7, frown: 0.7 },
  sad: { browSad: 1.8, frown: 1.5, blink: 0.2 },
  angry: { browDown: 1.8, sneer: 0.7, frown: 0.7, blink: 0.12 },
  doubtful: { browDown: 1.1, pucker: 0.3, frown: 0.5, blink: 0.2 },
  /** His eyes begin to close. */
  fading: { browSad: 0.9, blink: 0.5, jawOpen: 0.06 },
  asleep: { blink: 1.1, jawOpen: 0.05 },
  scornful: { sneer: 1.3, browDown: 0.8, frown: 0.4, blink: 0.15 },
} satisfies Record<string, Partial<Record<FaceShape, number>>>;

export type Mood = keyof typeof MOODS;

/** The mouth while somebody speaks: how far open, and from -1 (round) to 1 (wide). */
export interface Voice {
  open: number;
  shape: number;
}

const between = (a: number, b: number) => a + Math.random() * (b - a);

/** Moves a mouth like somebody who talks, for people whose words nobody hears. */
export class Murmur {
  private readonly voice: Voice = { open: 0, shape: 0 };
  private time = 0;
  private long = 0.2;
  private loud = 0;
  /** Syllables until he takes breath. */
  private left = 6;

  next(dt: number): Voice {
    this.time += dt;
    if (this.time > this.long) {
      this.time = 0;
      const breath = this.left-- <= 0;
      if (breath) this.left = Math.round(between(4, 11));
      this.long = breath ? between(0.25, 0.6) : between(0.12, 0.23);
      this.loud = breath ? 0 : between(0.35, 1);
      this.voice.shape = between(-1, 1);
    }
    this.voice.open = this.loud * Math.sin((this.time / this.long) * Math.PI);
    return this.voice;
  }
}

/** The face of somebody: his mood, his mouth while he speaks, and the small things in between. */
export class Face {
  private readonly body: Character;
  private readonly now = new Map<FaceShape, number>();
  private feeling: Mood = "calm";
  private strength = 1;
  private time = Math.random() * 100;

  constructor(body: Character) {
    this.body = body;
  }

  get mood(): Mood {
    return this.feeling;
  }

  /** Nobody shows the same mood twice in quite the same way. */
  feel(mood: Mood, strength = between(0.65, 1.1)): void {
    if (mood === this.feeling) return;
    this.feeling = mood;
    this.strength = strength;
  }

  update(dt: number, voice: Voice | null): void {
    this.time += dt;
    const t = this.time;
    const want: Partial<Record<FaceShape, number>> = MOODS[this.feeling];
    const of = (shape: FaceShape) => (want[shape] ?? 0) * this.strength;
    // brows and corners of the mouth never keep quite still
    const flicker = Math.sin(t * 0.9) * Math.sin(t * 0.37 + 1) * 0.35;
    const open = voice?.open ?? 0;
    const shape = voice?.shape ?? 0;
    this.go("browDown", of("browDown") + flicker - open * open * 0.55, 7, dt);
    this.go("browSad", of("browSad") + Math.max(0, -flicker) * 0.5, 5, dt);
    this.go("frown", of("frown") * (1 - open * 0.4) + flicker * 0.3, 5, dt);
    this.go("sneer", of("sneer") * (1 - open * 0.3), 5, dt);
    this.go("jawOpen", of("jawOpen") + open * 0.5, 26, dt);
    this.go("wide", of("wide") + Math.max(0, shape) * open * 0.55, 22, dt);
    this.go("pucker", of("pucker") + Math.max(0, -shape) * open * 0.65, 22, dt);
    this.body.squint = THREE.MathUtils.damp(this.body.squint, of("blink"), 4, dt);
  }

  /** The face without any expression, e.g. when a film is over. */
  clear(): void {
    for (const shape of this.now.keys()) this.body.setFace(shape, 0);
    this.now.clear();
    this.body.squint = 0;
    this.feeling = "calm";
  }

  private go(shape: FaceShape, to: number, quick: number, dt: number): void {
    const value = THREE.MathUtils.damp(this.now.get(shape) ?? 0, to, quick, dt);
    this.now.set(shape, value);
    this.body.setFace(shape, value);
  }
}
