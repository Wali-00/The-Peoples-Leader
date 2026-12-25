import * as THREE from "three";
import type { CollisionWorld } from "../engine/Collision";
import type { Player } from "../entities/Player";
import type { Screen } from "./ShopVisit";
import { turn, wayTo } from "./steer";
import { type Story, wait } from "./story";

/** Standing, somebody needs so much room round him, and may touch things by so much. */
export const BODY = 0.3;
export const TOUCH = 0.04;

const tmp = new THREE.Vector3();

/** He walks to a point and turns round on the last steps. */
export function* walkTo(hero: Player, to: THREE.Vector3, facing: number): Story {
  const { position } = hero.root;
  for (let t = 0; t < 3; ) {
    const dt = yield;
    t += dt;
    const left = Math.hypot(to.x - position.x, to.z - position.z);
    if (left < 0.03) break;
    turn(hero, left > 0.35 ? wayTo(position, to) : facing, dt, 9);
    const pace = Math.min(1.6, 0.5 + left * 2.5);
    const go = Math.min(1, (pace * dt) / left);
    position.x += (to.x - position.x) * go;
    position.z += (to.z - position.z) * go;
    position.y = THREE.MathUtils.damp(position.y, hero.ground(position.x, position.z), 14, dt);
    hero.stride(pace * 0.8, dt);
  }
  position.copy(to);
}

/** He turns on the spot, with small steps. */
export function* turnRound(hero: Player, facing: number): Story {
  for (let t = 0; t < 1.2; ) {
    const dt = yield;
    t += dt;
    const { y } = hero.root.rotation;
    const off = Math.atan2(Math.sin(facing - y), Math.cos(facing - y));
    if (Math.abs(off) < 0.06) break;
    turn(hero, facing, dt, 9);
    hero.stride(Math.min(0.5, Math.abs(off) * 0.5), dt);
  }
  hero.root.rotation.y = facing;
}

/** What nobody has to watch happens while the screen is black for a moment. */
export function* blink(screen: Screen, change: () => void): Story {
  screen.set({ black: true });
  yield* wait(0.4);
  change();
  yield* wait(0.15);
  screen.set({ black: false });
}

/** Nothing stands between two points. */
export function wayIsFree(world: CollisionWorld, from: THREE.Vector3, to: THREE.Vector3): boolean {
  const steps = Math.ceil(from.distanceTo(to) / 0.15);
  for (let i = 1; i <= steps; i++) {
    tmp.lerpVectors(from, to, i / steps);
    const { x, z } = tmp;
    world.resolve(tmp, 0.2);
    if (Math.hypot(tmp.x - x, tmp.z - z) > 0.1) return false;
  }
  return true;
}

/** The nearest place round a point where he has room to stand and where he can go from `start`. */
export function roomNear(
  hero: Player,
  world: CollisionWorld,
  at: THREE.Vector3,
  start: THREE.Vector3,
): THREE.Vector3 | null {
  const p = new THREE.Vector3();
  for (let far = 0.35; far < 1.5; far += 0.1)
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      p.set(at.x + Math.sin(a) * far, at.y, at.z + Math.cos(a) * far);
      p.y = hero.ground(p.x, p.z);
      if (Math.abs(p.y - at.y) > 0.3 || world.depth(p, BODY) > TOUCH) continue;
      if (wayIsFree(world, start, p)) return p;
    }
  return null;
}
