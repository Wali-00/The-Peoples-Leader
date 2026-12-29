import type * as THREE from "three";
import type { CollisionWorld } from "../engine/Collision";
import type { Mood } from "../engine/Mood";
import type { GraphicsProfile } from "../game/SettingsManager";
import type { DustSystem } from "./DustSystem";

/** A part of the world the hero can walk in. The Game runs one at a time. */
export interface Place {
  readonly dust: DustSystem;
  addTo(scene: THREE.Scene): void;
  /** The player has chosen another graphics level. */
  setQuality(quality: GraphicsProfile): void;
  /** Just before the first picture, while nobody is there yet. eye = the camera. */
  prepare?(eye: THREE.Vector3): void;
  /** Tells the game what is solid. */
  addWalls(world: CollisionWorld): void;
  /** Sharp shadows follow this point. */
  focus(point: THREE.Vector3): void;
  update(dt: number, camera: THREE.Camera): void;
  /** Height of the ground. feet = how high somebody is now: he may be upstairs. */
  ground(x: number, z: number, feet?: number): number;
  /** The same for a foot: with every single step of the stairs. */
  footing?(x: number, z: number, feet: number): number;
  /** Lowest height for the camera, e.g. above tall crops. */
  lowest(x: number, z: number, feet?: number): number;
  /** How deep the water is, 0 on land, and the height of its surface. */
  depth?(x: number, z: number): number;
  readonly surface?: number;
  /** Who is near the hero, he first: cloth on a line gives way to them. */
  passBy?(people: readonly THREE.Vector3[]): void;
  /** Somebody moves in the water. */
  ripple?(x: number, z: number, strength: number): void;
  /** How bright the picture must be for an eye at this point. */
  exposure(eye: THREE.Vector3): number;
  /** Colours of the picture and light in the air for an eye at this point. */
  mood?(eye: THREE.Vector3): Mood;
  /** False where feet raise no dust, e.g. on a floor. */
  dusty(x: number, z: number): boolean;
  dispose(): void;
}
