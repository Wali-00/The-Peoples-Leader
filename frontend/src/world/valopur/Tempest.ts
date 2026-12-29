import * as THREE from "three";
import { AudioManager } from "../../audio/AudioManager";
import { wind } from "../wind";
import { Flood } from "./Flood";
import { Lightning } from "./Lightning";
import { Rain } from "./Rain";

/** In the rain one sees so far, in metres. */
export const SIGHT = { near: 6, far: 120 };
/** How hard the storm blows, and how much quicker the plants move. */
const GALE = { force: 4.2, quick: 1.9 };

/** The night of the storm: rain, wind, lightning, and the river that comes over its banks. */
export class Tempest {
  readonly flood: Flood;
  readonly lightning = new Lightning();
  /** A lantern that lights rain and water: where it is, and how strong. */
  readonly lamp = { value: new THREE.Vector4() };
  /** One stands under a roof: rain and wind are not so loud, 0..1. */
  sheltered = 0;
  /** A film decides when lightning comes. */
  directed = false;
  private readonly rain: Rain;
  private raging = false;
  /** Rain by day, without storm and flood, 0..1. */
  private falls = 0;

  constructor(fog: THREE.Fog, roofs: THREE.Texture) {
    this.flood = new Flood(fog, this.lightning.flash, this.lamp);
    this.rain = new Rain({ value: roofs }, this.lightning.flash, this.lamp);
  }

  get parts(): THREE.Object3D[] {
    return [this.flood.mesh, this.rain.root];
  }

  get on(): boolean {
    return this.raging;
  }

  set on(on: boolean) {
    this.falls = 0;
    this.raging = on;
    this.rain.root.visible = on;
    this.flood.on = on;
    wind.uForce.value = on ? GALE.force : 1;
    this.sheltered = 0;
    this.directed = false;
    this.lamp.value.w = 0;
    this.lightning.stop();
    if (on) AudioManager.get().prepareEffects(["thunder", "bump", "sheet"]);
    if (!on) this.sound(0, 0);
  }

  /** A shower on a grey day: 0 = it is dry, 1 = heavy rain. */
  set shower(amount: number) {
    if (this.raging || amount === this.falls) return;
    this.falls = amount;
    this.rain.root.visible = amount > 0;
    this.sheltered = 0;
    if (amount === 0) this.sound(0, 0);
  }

  /** How wet this weather makes the land in the end, 0..1. */
  get wets(): number {
    return this.raging ? 1 : this.falls * 0.9;
  }

  /** Seconds that the wind goes on by. */
  windTime(dt: number): number {
    return this.raging ? dt * GALE.quick : dt;
  }

  update(dt: number, eye: THREE.Vector3): void {
    if (!this.raging) {
      if (this.falls === 0) return;
      this.rain.update(dt, eye, this.falls, true);
      if (dt > 0) this.sound(this.falls * (0.55 - this.sheltered * 0.2), 0);
      return;
    }
    this.lightning.update(dt, this.directed);
    this.rain.update(dt, eye, 1);
    this.flood.update(dt, SIGHT.far);
    const dull = 1 - this.sheltered * 0.55;
    if (dt > 0) this.sound(0.62 * dull, 0.4 * dull);
  }

  private sound(rain: number, gale: number): void {
    AudioManager.get().playWeather("rain.mp3", rain);
    AudioManager.get().playWeather("wind.mp3", gale);
  }

  dispose(): void {
    this.on = false;
    this.flood.dispose();
    this.rain.dispose();
  }
}
