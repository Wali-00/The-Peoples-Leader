import * as THREE from "three";
import type { Character } from "../entities/Character";

/** The way from one point to another, as an angle for rotation.y. */
export const wayTo = (
  from: { x: number; z: number },
  to: { x: number; z: number },
): number => Math.atan2(to.x - from.x, to.z - from.z);

/** Turns somebody a little further towards an angle. quick = how fast. */
export function turn(
  body: Character,
  to: number,
  dt: number,
  quick = 4,
): void {
  const { rotation } = body.root;
  const off = Math.atan2(Math.sin(to - rotation.y), Math.cos(to - rotation.y));
  rotation.y += off * (1 - Math.exp(-quick * dt));
}

/** Goes straight ahead. */
export function step(body: Character, metres: number): void {
  const { position, rotation } = body.root;
  position.x += Math.sin(rotation.y) * metres;
  position.z += Math.cos(rotation.y) * metres;
}

/**
 * Walks or runs straight ahead, or comes to a stand (pace 0). Nobody starts or stops
 * at once. onPath = somebody else moves him, e.g. along a path.
 */
export function walk(
  body: Character,
  pace: number,
  dt: number,
  onPath = false,
  how: "walk" | "sneak" = "walk",
): void {
  const quick = pace > body.going ? 3.5 : 6;
  body.going = THREE.MathUtils.damp(body.going, pace, quick, dt);
  if (body.going < 0.03 && pace === 0) body.going = 0;
  body.stride(body.going, dt, "idle", 0.3, how);
  if (!onPath) step(body, body.going * dt);
}

/** Moves bodies apart that stand in each other. */
export function keepApart(bodies: Character[], room: number): void {
  for (let i = 0; i < bodies.length; i++)
    for (let k = i + 1; k < bodies.length; k++) {
      const a = bodies[i].root.position;
      const b = bodies[k].root.position;
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const d = Math.hypot(dx, dz);
      if (d >= room || d < 1e-4) continue;
      const push = (room - d) / 2 / d;
      a.x -= dx * push;
      a.z -= dz * push;
      b.x += dx * push;
      b.z += dz * push;
    }
}

/** Loudness of a sound at a distance: 1 beside the ear, 0 from `far` metres on. */
export const loudness = (
  ear: THREE.Vector3,
  at: THREE.Vector3,
  far: number,
): number => Math.max(0, 1 - ear.distanceTo(at) / far) ** 2;
