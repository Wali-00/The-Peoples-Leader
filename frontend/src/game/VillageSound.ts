import * as THREE from "three";
import { AudioManager } from "../audio/AudioManager";
import type { Animals, Voice } from "../world/valopur/animals/Animals";
import { type Rect, insideBanks } from "../world/valopur/plan";
import { loudness } from "./steer";

/** Loops in public/audio/music: people in the bazaar; birds and wind everywhere else. */
const BAZAAR = "bazaar-day.mp3";
const VILLAGE = "village-day.mp3";
/** Crickets, a frog, a dog far away. */
const NIGHT = "village-night.mp3";
/** Only a few people are in the bazaar at night. */
const LATE = 0.3;
/** Small waves at the bank, in public/audio/sfx. */
const WAVES = "bank.mp3";

/** The rows of shops at the main road, the lane to the north, and the vegetable market. */
const CROWDED: Rect[] = [
  [-33, -4, 42, 19],
  [11, -22, 22, 0],
  [-22, -27, 12, -6],
];
/** Outside, the voices of the bazaar are lost after so many metres. */
const FADE = 16;
/** The waves are heard so far from the water. */
const SHORE = 11;
/** In a house or a shop everything outside is this loud. */
const INDOORS = 0.55;

/** What an animal lets hear: files, how far one hears it, how loud, seconds between two calls. */
interface Call {
  files: string[];
  far: number;
  loud: number;
  wait: [min: number, max: number];
}
const CALLS: Record<Voice, Call> = {
  cow: { files: ["cow-1.mp3", "cow-2.mp3"], far: 46, loud: 0.6, wait: [9, 22] },
  goat: { files: ["goat-1.mp3", "goat-2.mp3"], far: 32, loud: 0.5, wait: [6, 15] },
  hen: { files: ["hen-1.mp3", "hen-2.mp3"], far: 17, loud: 0.42, wait: [4, 10] },
  rooster: { files: ["rooster.mp3"], far: 60, loud: 0.5, wait: [24, 55] },
  duck: { files: ["duck-1.mp3", "duck-2.mp3"], far: 34, loud: 0.45, wait: [6, 16] },
};
const VOICES = Object.keys(CALLS) as Voice[];

const between = ([min, max]: [number, number]) => min + Math.random() * (max - min);

/** Every place of ভালোপুর has its own sound; it changes slowly while Shanto walks on. */
export class VillageSound {
  private readonly animals: Animals;
  private readonly indoors: (x: number, z: number) => boolean;
  /** In a storm one hears nothing but rain and wind. */
  private readonly drowned: () => boolean;
  /** 1 = in the middle of the bazaar, 0 = far away from it. */
  private bazaar = 0;
  private shore = 0;
  /** 1 = under the sky, less in a house. */
  private open = 1;
  private started = false;
  /** Seconds until the next call of each kind of animal. */
  private readonly next = new Map<Voice, number>();

  constructor(animals: Animals, indoors: (x: number, z: number) => boolean, drowned: () => boolean) {
    this.drowned = drowned;
    this.animals = animals;
    this.indoors = indoors;
    for (const voice of VOICES) this.next.set(voice, between(CALLS[voice].wait) / 2);
  }

  /** ear = where Shanto is. */
  update(dt: number, ear: THREE.Vector3): void {
    const { x, z } = ear;
    const quick = this.started ? 1 - Math.exp(-1.8 * dt) : 1;
    this.started = true;
    this.bazaar += (crowd(x, z) - this.bazaar) * quick;
    this.shore += (waves(x, z) - this.shore) * quick;
    this.open += ((this.indoors(x, z) ? INDOORS : 1) - this.open) * quick;
    const { bazaar, shore, open } = this;
    const audio = AudioManager.get();
    const { night } = this.animals;
    if (this.drowned()) return this.dispose();
    const outside = (1 - bazaar) * open;
    audio.playPlace(BAZAAR, bazaar * open * (night ? LATE : 1));
    audio.playPlace(VILLAGE, night ? 0 : outside);
    audio.playPlace(NIGHT, night ? Math.max(outside, open * 0.35) : 0);
    audio.playNearby(WAVES, shore * (1 - bazaar * 0.8) * open * 0.5);
    if (!night) for (const voice of VOICES) this.call(voice, dt, ear);
  }

  private call(voice: Voice, dt: number, ear: THREE.Vector3): void {
    const left = this.next.get(voice)! - dt;
    this.next.set(voice, left);
    if (left > 0) return;
    const { files, far, loud, wait } = CALLS[voice];
    const near = this.animals.voices(voice).filter((at) => at.distanceTo(ear) < far);
    if (near.length === 0) {
      this.next.set(voice, 2);
      return;
    }
    this.next.set(voice, between(wait));
    const at = near[Math.floor(Math.random() * near.length)];
    const volume = loudness(ear, at, far) * loud * (1 - this.bazaar) * this.open;
    const file = files[Math.floor(Math.random() * files.length)];
    if (volume > 0.015) AudioManager.get().playEffect(file, volume);
  }

  /** Nothing is heard any more. */
  dispose(): void {
    const audio = AudioManager.get();
    audio.playPlace(BAZAAR, 0);
    audio.playPlace(VILLAGE, 0);
    audio.playPlace(NIGHT, 0);
    audio.playNearby(WAVES, 0);
  }
}

/** How much one hears of the people of the bazaar: 1 between the shops, 0 far from them. */
export function crowd(x: number, z: number): number {
  const away = Math.min(
    ...CROWDED.map(([x0, z0, x1, z1]) =>
      Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1)),
    ),
  );
  return 1 - THREE.MathUtils.smoothstep(away, 1, FADE);
}

/** How much one hears of the waves of pond, canal and river. */
export function waves(x: number, z: number): number {
  return THREE.MathUtils.smoothstep(insideBanks(x, z), -SHORE, 1);
}
