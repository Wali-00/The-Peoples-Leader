import * as THREE from "three";
import { AudioManager } from "../audio/AudioManager";
import type { CollisionWorld } from "../engine/Collision";
import type { Input } from "../engine/Input";
import type { Player } from "../entities/Player";
import type { Tricycle } from "../world/bazaar/vehicles";
import { type Build, CycleDrive, type Land } from "./CycleDrive";
import { pedalVan, sitOnSaddle } from "./missions/onVan";

/** A van that Shanto can drive. */
export interface Hauled {
  readonly root: THREE.Object3D;
  readonly body: Tricycle;
  /** Its load takes part in every bend. */
  sway(lean: number, loose: number, time: number): void;
}

/** How deep the mud is somewhere, 0..1. */
export interface Mud {
  at(x: number, z: number): number;
}

/** The hind wheels of the van are so far behind its middle. */
const AXLE = 0.38;
const VAN: Build = {
  base: 1.9,
  pace: { ride: 3.7, quick: 5.8, back: 0.8 },
  pull: 1.5,
  shaky: 0,
  room: [
    [2.02, 0.28],
    [1.2, 0.4],
    [0, 0.62],
    [-0.75, 0.55],
    [-1.9, 0.45],
  ],
};
/** Two who sit on its edges let their legs hang down there: how far before the hind wheels, and how wide. */
const LEGS: [number, number] = [0.39, 0.85];
/** What makes the load restless: bends, holes in the road, and speed alone. */
const RESTLESS = { bend: 0.42, mud: 1.15, fast: 0.32, brake: 0.05 };
/** From here on each of them counts: m/s² to the side, and m/s in the mud and on the road. */
const CALM = { press: 0.9, mud: 1.7, pace: 3.9 };
/** In one second the load gets so much calmer by itself. */
const SETTLES = 0.3;
/** Somebody holds the sheets from behind. */
const HELD = 0.72;

/** Shanto drives a van with a load: W and S, A and D steer, Shift is quicker. Fast bends and mud shake the load. */
export class Hauling {
  /** 0 = the tin lies still, 1 = a sheet falls. */
  loose = 0;
  /** Speed alone makes the load restless, too, not only bends and holes. */
  rushes = true;
  /** Seconds since the player has moved the camera himself. */
  private looked = 9;
  private readonly van: Hauled;
  private readonly hero: Player;
  private readonly mud: Mud;
  private readonly drive: CycleDrive;
  /** The van as the wheels feel it: the origin is between the hind wheels. */
  private readonly chassis = new THREE.Object3D();
  private rolled = 0;
  private lean = 0;
  private before = 0;
  private time = 0;
  private splashes = 0;
  private heavy = 1;

  /** riders = somebody sits on both of its edges. */
  constructor(van: Hauled, hero: Player, world: CollisionWorld, land: Land, mud: Mud, others: (at: THREE.Vector3, radius: number) => void, riders = false) {
    this.van = van;
    this.hero = hero;
    this.mud = mud;
    const wheels = {
      root: this.chassis,
      roll: (metres: number) => {
        this.rolled += metres;
        van.body.roll(this.rolled);
      },
      steer: () => {
        // its fork does not turn
      },
    };
    this.drive = new CycleDrive(wheels, world, land, others, riders ? { ...VAN, room: [...VAN.room, LEGS] } : VAN);
  }

  get speed(): number {
    return this.drive.speed;
  }

  /** The van stands here with a calm load. helped = somebody holds the sheets. */
  begin(helped: boolean): void {
    const { root } = this.van;
    this.heavy = helped ? HELD : 1;
    this.chassis.rotation.copy(root.rotation);
    this.chassis.position.copy(root.localToWorld(new THREE.Vector3(0, 0, -AXLE)));
    this.halt();
  }

  halt(): void {
    const { drive } = this;
    drive.speed = drive.turned = drive.lean = 0;
    this.loose = this.before = 0;
  }

  /** Every frame while he drives. brakes = the player has nothing to say. */
  update(dt: number, input: Input, brakes: boolean): void {
    const { drive, chassis, van } = this;
    const down = (...keys: string[]) => keys.some((key) => input.isDown(key));
    const { y: headed } = chassis.rotation;
    drive.update(dt, {
      ahead: down("KeyW", "ArrowUp") && !brakes,
      back: down("KeyS", "ArrowDown") && !brakes,
      turn: Number(down("KeyA", "ArrowLeft")) - Number(down("KeyD", "ArrowRight")),
      quick: down("ShiftLeft", "ShiftRight"),
    });
    if (brakes) drive.brake(dt);
    chassis.updateMatrixWorld(true);
    van.root.position.copy(chassis.localToWorld(new THREE.Vector3(0, 0, AXLE)));
    van.root.rotation.copy(chassis.rotation);
    van.root.updateMatrixWorld(true);
    if (dt > 0) this.shake(dt, (chassis.rotation.y - headed) / dt);
  }

  /** How the load takes it. turning = radians in one second. */
  private shake(dt: number, turning: number): void {
    const { drive, van, chassis, mud } = this;
    const pace = Math.abs(drive.speed);
    this.time += dt;
    const wheel = (x: number, z: number) => {
      const p = chassis.localToWorld(new THREE.Vector3(x, 0, z));
      return mud.at(p.x, p.z);
    };
    const [left, right, front] = [wheel(0.52, 0), wheel(-0.52, 0), wheel(0, VAN.base)];
    const deep = Math.max(left, right, front);
    const press = turning * drive.speed;
    const slows = Math.max(0, (this.before - pace) / dt - 3);
    this.before = pace;
    const wild =
      Math.max(0, Math.abs(press) - CALM.press) * RESTLESS.bend +
      deep * Math.max(0, pace - CALM.mud) * RESTLESS.mud +
      (this.rushes ? Math.max(0, pace - CALM.pace) * RESTLESS.fast : 0) +
      Math.min(4, slows) * RESTLESS.brake;
    this.loose = THREE.MathUtils.clamp(this.loose + (wild * this.heavy - SETTLES) * dt, 0, 1);
    // in the mud one wheel is lower than the other
    const roll = (right - left) * 0.05 * Math.min(1, pace) - press * 0.012;
    this.lean = THREE.MathUtils.damp(this.lean, roll + Math.sin(this.time * 9) * deep * Math.min(1, pace / 3) * 0.03, 8, dt);
    van.root.rotation.z = this.lean * 0.6;
    van.sway(this.lean + Math.sin(this.time * 7.3) * this.loose * 0.05, this.loose, this.time);
    this.splashes -= dt;
    if (deep > 0.4 && pace > 0.7 && this.splashes <= 0) {
      this.splashes = 0.55;
      AudioManager.get().playEffect("wade.mp3", Math.min(0.5, 0.15 + pace * 0.09));
    }
  }

  /** To which side a sheet falls: away from the bend. */
  get side(): 1 | -1 {
    return this.lean >= 0 ? -1 : 1;
  }

  /** The camera goes round with the van, and after a while looks ahead again. */
  camera(dt: number, rig: { yaw: number }, input: Input, headed: number): void {
    const { x, y } = input.mouseDelta();
    this.looked = Math.abs(x) + Math.abs(y) > 0 ? 0 : this.looked + dt;
    const { y: way } = this.van.root.rotation;
    rig.yaw += way - headed;
    if (this.looked < 1.6 || this.drive.speed < 0.5) return;
    const off = way + Math.PI - rig.yaw;
    const calm = Math.min(1, (this.looked - 1.6) / 1.5) * 1.2;
    rig.yaw += Math.atan2(Math.sin(off), Math.cos(off)) * (1 - Math.exp(-calm * dt));
  }

  /** After the animation: he sits on the saddle and pedals. */
  finish(): void {
    const { hero, van, drive } = this;
    const pace = Math.abs(drive.speed);
    sitOnSaddle(hero, van.body, 0.17 + pace * 0.015);
    pedalVan(hero, van.body);
    AudioManager.get().playNearby("van.mp3", Math.min(1, pace / 3) * 0.4);
  }
}
