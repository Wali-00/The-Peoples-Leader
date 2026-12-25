import * as THREE from "three";
import type { CollisionWorld } from "../engine/Collision";
import { type Bicycle, WHEELBASE } from "../world/valopur/Bicycle";
import type { Land } from "./CycleDrive";

/** So far it tips over, in radians: half of it stays above the water. */
const FALLEN = 0.88;
/** Where the water is deep it does not sink further than this below the surface. */
const DRAUGHT = 0.3;
/** It rolls on into the water until the front wheel is so deep. */
const DEEPEST = 0.8;
/** So much lower the front wheel hangs only over an edge. */
const EDGE = 0.85;
/** On the bank it needs so much room, and may stand so much aslope from wheel to wheel. */
const ROOM: [along: number, radius: number][] = [
  [WHEELBASE, 0.35],
  [0.55, 0.5],
  [0, 0.35],
];
const LEVEL = 0.12;
/** So low below the fields the bank may be. */
const HIGH = -0.25;

/** The bicycle after it has rolled into the pond or the river: it lies there until it is fetched. */
export class CycleBath {
  /** It lies in the water. */
  wet = false;
  private speed = 0;
  private side = 1;
  private time = 0;
  /** The last dry place it has rolled over. */
  private readonly shore = new THREE.Vector3();
  private readonly tmp = new THREE.Vector3();
  private readonly bike: Bicycle;
  private readonly land: Land;
  private readonly world: CollisionWorld;

  constructor(bike: Bicycle, land: Land, world: CollisionWorld) {
    this.bike = bike;
    this.land = land;
    this.world = world;
    this.shore.copy(bike.root.position);
  }

  /** Call while he rides: remembers where it was dry. */
  remember(): void {
    const { x, y, z } = this.bike.root.position;
    if (this.land.depth(x, z) === 0 && y > HIGH) this.shore.set(x, y, z);
  }

  /** It tips over and stays in the water. lean = to which side it leans already. */
  fall(speed: number, lean: number): void {
    this.wet = true;
    this.speed = speed;
    this.side = lean < 0 ? -1 : 1;
    this.time = 0;
  }

  /** It rolls a last bit, falls on its side and then moves with the little waves. */
  update(dt: number): void {
    if (!this.wet) return;
    this.time += dt;
    const { land, tmp } = this;
    const { root } = this.bike;
    const { position, rotation } = root;
    this.along(WHEELBASE, tmp);
    // over the edge of the jetty the hind wheel follows the front wheel
    const hangs = this.bed(position.x, position.z) - this.bed(tmp.x, tmp.z) > EDGE;
    if (hangs || land.depth(tmp.x, tmp.z) < DEEPEST) {
      const metres = Math.max(this.speed, hangs ? 1.6 : 0) * dt;
      position.x += Math.sin(rotation.y) * metres;
      position.z += Math.cos(rotation.y) * metres;
      this.bike.roll(metres);
    }
    this.speed *= Math.exp(-3.4 * dt);
    const hind = this.bed(position.x, position.z);
    this.along(WHEELBASE, tmp);
    const front = this.bed(tmp.x, tmp.z);
    const waves = Math.sin(this.time * 1.7);
    position.y = THREE.MathUtils.damp(position.y, hind + waves * 0.008, 6, dt);
    const pitch = Math.atan2(hind - front, WHEELBASE);
    rotation.x = THREE.MathUtils.damp(rotation.x, pitch, 5, dt);
    const tips = THREE.MathUtils.smoothstep(this.time, 0.1, 1) ** 1.6;
    rotation.z = THREE.MathUtils.damp(
      rotation.z,
      -this.side * tips * (FALLEN + waves * 0.012),
      9,
      dt,
    );
    this.bike.steer(this.side * tips * 0.55);
  }

  /** The bottom, or in deep water the height at which it stays. */
  private bed(x: number, z: number): number {
    const ground = this.land.ground(x, z, this.bike.root.position.y + 0.3);
    return Math.max(ground, this.land.surface - DRAUGHT);
  }

  /** A point on its middle line, so many metres before the hind wheel. */
  private along(metres: number, out: THREE.Vector3): void {
    const { position, rotation } = this.bike.root;
    out.set(
      position.x + Math.sin(rotation.y) * metres,
      position.y,
      position.z + Math.cos(rotation.y) * metres,
    );
  }

  /** The nearest dry place for somebody on foot, or null. */
  dryNear(at: THREE.Vector3): THREE.Vector3 | null {
    const p = new THREE.Vector3();
    for (const [x, z] of rings(at.x, at.z, 0.6, 9)) {
      p.set(x, this.land.ground(x, z, at.y + 1.2), z);
      if (this.land.depth(x, z) > 0 || this.world.depth(p, 0.3) > 0.04) continue;
      return p;
    }
    return null;
  }

  /** Puts it on its stand on the bank, close to where it rolled into the water. */
  fetch(): void {
    const { root } = this.bike;
    const { shore } = this;
    let turn = root.rotation.y + Math.PI;
    let place = shore;
    for (const [x, z] of rings(shore.x, shore.z, 0, 14)) {
      const free = this.freeTurn(x, z);
      if (free === null) continue;
      turn = free;
      place = new THREE.Vector3(x, 0, z);
      break;
    }
    const y = this.land.ground(place.x, place.z, shore.y + 0.3);
    root.position.set(place.x, y, place.z);
    root.rotation.set(0, turn, 0);
    this.along(WHEELBASE, this.tmp);
    const front = this.land.ground(this.tmp.x, this.tmp.z, y + 0.3);
    root.rotation.x = -Math.atan2(front - y, WHEELBASE);
    this.bike.steer(0);
    this.bike.park(1);
    root.updateMatrixWorld(true);
    this.wet = false;
  }

  /** The way it may look here, best with the water behind it; null = no room for it. */
  private freeTurn(x: number, z: number): number | null {
    const { land, world, tmp } = this;
    const y = land.ground(x, z, this.shore.y + 0.3);
    if (y < HIGH) return null;
    let best: number | null = null;
    let most = -Infinity;
    for (let i = 0; i < 12; i++) {
      const turn = (i / 12) * Math.PI * 2;
      const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
      const fits = ROOM.every(([along, radius]) => {
        tmp.set(x + sin * along, y, z + cos * along);
        return (
          land.depth(tmp.x, tmp.z) === 0 &&
          !land.closed(tmp.x, tmp.z) &&
          !land.onRoad(tmp.z) &&
          Math.abs(land.ground(tmp.x, tmp.z, y + 0.3) - y) < LEVEL &&
          world.depth(tmp, radius) < 0.02
        );
      });
      if (!fits) continue;
      let dry = 0;
      while (dry < 6 && land.depth(x + sin * dry, z + cos * dry) === 0) dry += 0.5;
      if (dry <= most) continue;
      most = dry;
      best = turn;
    }
    return best;
  }
}

/** Points round a place, the nearest ones first. */
function* rings(x: number, z: number, from: number, to: number): Generator<[number, number]> {
  for (let far = from; far < to; far += 0.4) {
    const n = far === 0 ? 1 : 20;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      yield [x + Math.sin(a) * far, z + Math.cos(a) * far];
    }
  }
}
