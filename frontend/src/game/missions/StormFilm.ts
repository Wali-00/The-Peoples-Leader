import * as THREE from "three";
import type { Character } from "../../entities/Character";
import type { Lantern } from "../../world/props/Lantern";
import type { Tempest } from "../../world/valopur/Tempest";
import { Action } from "./FilmScene";
import { TalkScene } from "./TalkScene";
import { axes, eyesOf } from "./body";
import { carryBefore } from "./gestures";

/** In the films of the storm the camera needs so much more light. */
export const NIGHT = 1.12;
const WARM = "#ffc089";
/** What a lantern does to the rain round it. */
const GLOW = 1.1;

/** What the films of the storm need besides their people. */
export interface StormLight {
  /** The one real lamp of the night. */
  key: THREE.PointLight;
  tempest: Tempest;
  /** For somebody's hand. */
  lantern: Lantern;
}

/** A film in the night of the storm: somebody holds a lantern, and faces are lit. */
export abstract class StormFilm extends TalkScene {
  protected abstract readonly light: StormLight;
  private bearer: Character | null = null;
  private readonly raised = new Action();
  private strong = 0;
  private time = 0;

  /** He holds the lantern up in his right hand; null = nobody does. */
  protected carries(who: Character | null): void {
    this.bearer = who;
    this.raised.on = who !== null;
    this.raised.far = who ? 0.75 : 0;
    const { lantern } = this.light;
    lantern.root.visible = lantern.burning = who !== null;
  }

  protected override portrait(who: Character, other: Character, seconds = 5, fov = 29, bright = NIGHT): void {
    super.portrait(who, other, seconds, fov, bright);
    this.lightFace(who, 1.15);
  }

  protected override pair(who: Character, other: Character, far?: number, fov?: number, seconds?: number): void {
    super.pair(who, other, far, fov, seconds, NIGHT);
    const middle = eyesOf(who).lerp(eyesOf(other), 0.5);
    middle.y += 0.35;
    this.lightAt(middle.addScaledVector(this.axis, 0.7), 1.5);
  }

  /** A warm light before somebody's face, on the side of the camera. */
  protected lightFace(who: Character, strength: number, color = WARM): void {
    const { ahead } = axes(who.root.rotation.y);
    const at = eyesOf(who).addScaledVector(ahead, 0.95).addScaledVector(this.axis, 0.45);
    at.y += 0.14;
    this.lightAt(at, strength, color);
  }

  /** The lanterns are too small for the eye of a camera; this is the light they should give. */
  protected lightAt(at: THREE.Vector3, strength: number, color = WARM): void {
    const { key } = this.light;
    key.color.set(color);
    key.parent!.worldToLocal(key.position.copy(at));
    this.strong = strength;
  }

  protected dark(): void {
    this.strong = 0;
  }

  protected override tidy(): void {
    this.carries(null);
    this.dark();
    this.light.key.intensity = 0;
    this.light.tempest.lamp.value.w = 0;
    this.light.tempest.directed = false;
  }

  protected override hands(dt: number): void {
    const { bearer, light } = this;
    this.time += dt;
    const flicker = 1 + Math.sin(this.time * 9.7) * 0.04 + Math.sin(this.time * 17.3) * 0.03;
    light.key.intensity = this.strong * flicker;
    if (!bearer) return;
    const at = carryBefore(bearer, this.raised.update(dt, 3));
    light.lantern.hang(at, bearer.root.rotation.y);
    light.lantern.root.rotation.z = Math.sin(this.time * 2.6) * 0.09;
    light.tempest.lamp.value.set(at.x, at.y - 0.25, at.z, GLOW * flicker);
  }
}
