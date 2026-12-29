import * as THREE from "three";
import type { CollisionWorld } from "../engine/Collision";
import { WHEELBASE } from "../world/valopur/Bicycle";

/** What the player wants the bicycle to do. */
export interface Steering {
  ahead: boolean;
  back: boolean;
  /** 1 = to the left, -1 = to the right. */
  turn: number;
  quick: boolean;
}

/** What the wheels roll on. */
export interface Land {
  ground(x: number, z: number, feet: number): number;
  depth(x: number, z: number): number;
  /** Height of the surface of all water. */
  readonly surface: number;
  /** The middle of the traffic. */
  onRoad(z: number): boolean;
  /** In a house or on its steps there is no way for a bicycle. */
  closed(x: number, z: number): boolean;
  /** How well it rolls here: 1 on a road, less in grass and fields. */
  rolls(x: number, z: number): number;
}

/** Something with wheels. Its hind wheels touch the ground at its origin, and it rolls towards +Z. */
export interface Rolling {
  readonly root: THREE.Object3D;
  roll(metres: number): void;
  steer(angle: number): void;
}

/** What one kind of cycle can do. */
export interface Build {
  /** Metres from the hind wheel to the front wheel. */
  base: number;
  /** Metres per second. */
  pace: { ride: number; quick: number; back: number };
  /** Faster by so much in one second. */
  pull: number;
  /** Slow on two wheels nobody goes quite straight; 0 = it has three. */
  shaky: number;
  /** Round these points it and its rider take up room: metres before the hind wheel. */
  room: [along: number, radius: number][];
}

const BICYCLE: Build = {
  base: WHEELBASE,
  pace: { ride: 5.4, quick: 8.6, back: 1 },
  pull: 2.6,
  shaky: 1,
  room: [
    [WHEELBASE + 0.12, 0.2],
    [0.72, 0.3],
    [0.05, 0.24],
  ],
};
/** Slower by so much in one second by itself, and with the brakes. */
const COAST = 0.55;
const BRAKE = 6;
/** The handlebar does not turn further, and in a bend nobody is pressed harder to the side. */
const MOST_TURN = 0.72;
const MOST_PRESS = 3.4;
/** He leans a little less than physics wants. */
const LEAN = 0.85;

/** It may touch things on both sides by so much. */
const SQUEEZE = 0.1;
/** So steep a bank it goes down; up again it always comes. Metres within `look` metres. */
const BANK = { down: 0.15, up: 0.32, look: 0.25 };
/** The tyre ends so far before the axle. */
const TYRE = 0.38;
/** Pushed backwards it stops at the water; riding ahead it rolls right in. */
const WADE = 0.22;
/** Water within so many metres ahead: this is a bank, he rolls down however steep it is. */
const SHORE = 3;
/** The water holds the wheels back. */
const DRAG = 2.4;
/** Never farther than this at once, in metres. */
const STRIDE = 0.12;

/** Moves the bicycle: speed, bends, walls, slopes and water. */
export class CycleDrive {
  /** Metres per second; negative = backwards. */
  speed = 0;
  /** How far the handlebar is turned to the left. */
  turned = 0;
  /** How far it leans to the left in a bend. */
  lean = 0;
  private readonly bike: Rolling;
  private readonly build: Build;
  private readonly world: CollisionWorld;
  private readonly land: Land;
  /** Pushes a point out of people and vehicles. */
  private readonly others: (at: THREE.Vector3, radius: number) => void;
  private readonly at = new THREE.Vector3();
  private readonly out = new THREE.Vector3();
  private time = 0;

  constructor(
    bike: Rolling,
    world: CollisionWorld,
    land: Land,
    others: (at: THREE.Vector3, radius: number) => void,
    build: Build = BICYCLE,
  ) {
    this.build = build;
    this.bike = bike;
    this.world = world;
    this.land = land;
    this.others = others;
  }

  /** Gives back by how much it has turned, in radians. */
  update(dt: number, want: Steering): number {
    // fast, or with few pictures a second, it goes in small steps, not through a wall
    const steps = Math.max(1, Math.ceil((Math.abs(this.speed) * dt) / STRIDE));
    let turned = 0;
    for (let i = 0; i < steps; i++) turned += this.go(dt / steps, want);
    return turned;
  }

  private go(dt: number, want: Steering): number {
    const { position, rotation } = this.bike.root;
    const before = { x: position.x, z: position.z, y: rotation.y };
    const deep = this.deepest();
    this.push(dt, want);
    // faster means wider bends
    const v = Math.abs(this.speed);
    const most = Math.min(MOST_TURN, Math.atan((MOST_PRESS * this.build.base) / Math.max(0.5, v * v)));
    this.time += dt;
    const shaky = v > 0.2 && this.speed > 0 ? this.build.shaky * Math.max(0, 1 - v / 2.6) : 0;
    const sway = Math.sin(this.time * 4.1) * 0.05 * shaky;
    const quick = want.turn === 0 ? 5 : 3.6;
    this.turned = THREE.MathUtils.damp(this.turned, want.turn * most + sway, quick, dt);
    const turning = (this.speed * Math.tan(this.turned)) / this.build.base;
    rotation.y += turning * dt;
    const metres = this.speed * dt;
    position.x += Math.sin(rotation.y) * metres;
    position.z += Math.cos(rotation.y) * metres;
    this.bump(Math.abs(metres));
    const stuck = this.deepest() > Math.max(SQUEEZE, deep + 0.005);
    if (stuck || !this.rollsOn()) {
      position.x = before.x;
      position.z = before.z;
      rotation.y = before.y;
      this.speed = 0;
    }
    const gone =
      (position.x - before.x) * Math.sin(rotation.y) +
      (position.z - before.z) * Math.cos(rotation.y);
    this.bike.roll(gone);
    this.bike.steer(this.turned);
    const bend = Math.atan((this.speed * turning) / 9.8) * LEAN;
    this.lean = THREE.MathUtils.damp(this.lean, bend + sway * 0.5, 6, dt);
    this.settle(dt);
    return rotation.y - before.y;
  }

  private push(dt: number, { ahead, back, quick }: Steering): void {
    this.speed *= Math.exp(-this.wet * DRAG * dt);
    const { x, z } = this.bike.root.position;
    // uphill is hard work
    const slope = -this.bike.root.rotation.x;
    const ease = this.land.rolls(x, z) * THREE.MathUtils.clamp(1 - slope * 2.2, 0.45, 1.25);
    if (ahead && this.speed > -0.05) {
      const top = (quick ? this.build.pace.quick : this.build.pace.ride) * ease;
      // it takes a moment to get going, and the last bit of speed takes longest
      const pull = this.build.pull * Math.min(1, (top - this.speed) / 1.2);
      this.speed += (pull > 0 ? pull : -COAST) * dt;
      return;
    }
    if (back && this.speed < 0.12) {
      this.speed = THREE.MathUtils.damp(this.speed, -this.build.pace.back * ease, 4, dt);
      return;
    }
    const slower = (back || (ahead && this.speed < 0) ? BRAKE : COAST + (1 - ease) * 2) * dt;
    this.speed -= Math.sign(this.speed) * Math.min(Math.abs(this.speed), slower);
    // the feet end a slow roll
    if (!ahead && Math.abs(this.speed) < 0.25) this.speed = THREE.MathUtils.damp(this.speed, 0, 6, dt);
    if (Math.abs(this.speed) < 0.02) this.speed = 0;
  }

  /** Brings it to a stand. */
  brake(dt: number): void {
    this.speed -= Math.sign(this.speed) * Math.min(Math.abs(this.speed), BRAKE * 0.7 * dt);
  }

  /** A point on its middle line, so many metres before the hind wheel. */
  private along(metres: number, out: THREE.Vector3): THREE.Vector3 {
    const { position, rotation } = this.bike.root;
    return out.set(
      position.x + Math.sin(rotation.y) * metres,
      position.y,
      position.z + Math.cos(rotation.y) * metres,
    );
  }

  private deepest(): number {
    return Math.max(
      ...this.build.room.map(([along, radius]) => this.world.depth(this.along(along, this.at), radius)),
    );
  }

  /** Walls, people and vehicles push it back, or turn it to the side. */
  private bump(metres: number): void {
    const { position, rotation } = this.bike.root;
    const { at, out } = this;
    let held = 0;
    let grazed = 0;
    for (const [along, radius] of this.build.room) {
      this.along(along, at);
      out.copy(at);
      this.world.resolve(out, radius);
      this.others(out, radius);
      const dx = out.x - at.x;
      const dz = out.z - at.z;
      if (Math.abs(dx) + Math.abs(dz) < 1e-5) continue;
      const [sin, cos] = [Math.sin(rotation.y), Math.cos(rotation.y)];
      const ahead = dx * sin + dz * cos;
      const left = dx * cos - dz * sin;
      position.x += sin * ahead;
      position.z += cos * ahead;
      if (ahead * this.speed < 0) held = Math.max(held, Math.abs(ahead));
      grazed = Math.max(grazed, Math.abs(left));
      if (along > 0.5) {
        rotation.y += THREE.MathUtils.clamp(left / along, -0.06, 0.06);
        continue;
      }
      position.x += cos * left;
      position.z -= sin * left;
      rotation.y -= THREE.MathUtils.clamp(left / this.build.base, -0.06, 0.06);
    }
    if (metres < 1e-5) return;
    this.speed *= 1 - Math.min(1, held / metres) * 0.7;
    this.speed *= 1 - Math.min(0.25, grazed * 4);
  }

  /** The wheel that goes first finds no steps, no steep bank and no deep water. */
  private rollsOn(): boolean {
    if (this.speed === 0) return true;
    const bank = this.speed > 0 && this.waterAhead();
    const way = Math.sign(this.speed);
    const wheel = this.speed > 0 ? this.build.base : 0;
    const { land } = this;
    const { y } = this.bike.root.position;
    const here = this.along(wheel, this.at);
    const low = land.ground(here.x, here.z, y + 0.3);
    const tyre = this.along(wheel + way * TYRE, this.at);
    if (land.closed(tyre.x, tyre.z)) return false;
    const next = this.along(wheel + way * BANK.look, this.at);
    const high = land.ground(next.x, next.z, y + 0.3);
    if (high - low > BANK.up) return false;
    if (bank) return true;
    return land.depth(next.x, next.z) < WADE && low - high < BANK.down;
  }

  private waterAhead(): boolean {
    for (let far = 0; far <= SHORE; far += 0.5) {
      const { x, z } = this.along(this.build.base + far, this.at);
      if (this.land.depth(x, z) > 0) return true;
    }
    return false;
  }

  /** How deep the front wheel is in the water, in metres. */
  get wet(): number {
    const { x, z } = this.along(this.build.base, this.at);
    const { land } = this;
    // on a bridge the wheel is above it
    const dry = land.ground(x, z, this.bike.root.position.y + 0.3) >= land.surface;
    return dry ? 0 : land.depth(x, z);
  }

  /** Both wheels stand on the ground. */
  private settle(dt: number): void {
    const { position, rotation } = this.bike.root;
    const { x, y, z } = position;
    const hind = this.land.ground(x, z, y + 0.3);
    const tip = this.along(this.build.base, this.at);
    const front = this.land.ground(tip.x, tip.z, y + 0.3);
    position.y = THREE.MathUtils.damp(y, hind, 16, dt);
    rotation.x = THREE.MathUtils.damp(rotation.x, -Math.atan2(front - hind, this.build.base), 12, dt);
  }
}
