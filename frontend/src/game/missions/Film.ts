import * as THREE from "three";
import { AudioManager } from "../../audio/AudioManager";
import voiceShapes from "../../cinematic/voiceShapes.json";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import { Face, type Mood, type Voice } from "../../entities/Face";
import { noise, smoothstep } from "../../world/layout";
import type { Screen } from "../ShopVisit";
import { type Story, wait } from "../story";

type Vec = [x: number, y: number, z: number];

/** Something that is said in a film, with its sound and the movements of the mouth. */
export interface Line {
  /** null = nobody has recorded it yet, only the words are shown. */
  file: string | null;
  shapes: keyof typeof voiceShapes | null;
  name: string;
  text: string;
  /** Seconds of the sound. */
  length: number;
}

interface Shot {
  from: THREE.Vector3;
  to: THREE.Vector3;
  look: THREE.Vector3;
  fov: number;
  length: number;
  light: number;
}

/** Tools for a short film that plays in the village itself: camera, voices and faces. */
export class Film {
  private readonly game: Game;
  private readonly screen: Screen;
  private readonly faces = new Map<Character, Face>();
  private shot: Shot | null = null;
  private shotTime = 0;
  private time = 0;
  private speaker: { who: Character | null; line: Line; time: number } | null = null;

  constructor(game: Game, screen: Screen, actors: Character[]) {
    this.game = game;
    this.screen = screen;
    for (const who of actors) this.faces.set(who, new Face(who));
  }

  /** A new picture; the camera glides from one point to the other. light: brighter for the shade. */
  shoot(from: Vec, to: Vec, look: Vec, fov: number, length: number, light = 1): void {
    const [a, b, c] = [from, to, look].map((p) => new THREE.Vector3(...p));
    this.shot = { from: a, to: b, look: c, fov, length, light };
    this.shotTime = 0;
  }

  feel(who: Character, mood: Mood): void {
    this.faces.get(who)!.feel(mood, 1);
  }

  /** Somebody begins to speak; the story goes on meanwhile. null = one hears only his voice, e.g. in a phone. */
  speak(who: Character | null, line: Line): void {
    if (line.file) AudioManager.get().playVoice(line.file);
    this.speaker = { who, line, time: 0 };
    this.screen.set({ line: { name: line.name, text: line.text } });
  }

  silence(): void {
    this.speaker = null;
    this.screen.set({ line: null });
  }

  /** Somebody speaks, and the others wait until he has finished. */
  *say(who: Character | null, line: Line): Story {
    this.speak(who, line);
    yield* wait(line.length + 0.15);
    this.silence();
  }

  moodOf(who: Character): Mood {
    return this.faces.get(who)!.mood;
  }

  /** How far his mouth is open while he speaks, null = he is silent. */
  heard(who: Character): number | null {
    return this.speaker?.who === who ? (this.voiceOf(who)?.open ?? 0) : null;
  }

  private voiceOf(who: Character): Voice | null {
    if (this.speaker?.who !== who) return null;
    const { shapes } = this.speaker.line;
    if (!shapes) return null;
    const { open, shape } = voiceShapes[shapes];
    const i = Math.floor(this.speaker.time * 30);
    return { open: (open[i] ?? 0) / 100, shape: (shape[i] ?? 0) / 100 };
  }

  /** After everybody moved: faces and the camera. */
  finish(dt: number): void {
    this.time += dt;
    for (const [who, face] of this.faces) face.update(dt, this.voiceOf(who));
    if (this.speaker) this.speaker.time += dt;
    const { shot, game } = this;
    if (!shot) return;
    this.shotTime += dt;
    const k = smoothstep(0, 1, this.shotTime / shot.length);
    // a camera in the hand of somebody never stands quite still
    const drift = (seed: number) => (noise(this.time * 0.8 + seed, seed) - 0.5) * 0.012;
    game.camera.position.lerpVectors(shot.from, shot.to, k);
    game.camera.position.x += drift(11);
    game.camera.position.y += drift(23);
    game.camera.lookAt(shot.look);
    game.setLens(shot.fov);
    game.filmLight = shot.light;
    game.focusPicture(shot.look);
  }

  /** The film is over: everybody has his usual face again. */
  end(): void {
    this.shot = null;
    this.game.filmLight = 1;
    this.silence();
    for (const face of this.faces.values()) face.clear();
  }
}
