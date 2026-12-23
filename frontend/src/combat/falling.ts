import type * as THREE from "three";
import type { ClipName } from "../engine/AssetLoader";

/** One way to die: its animation and how the body lands. */
export interface Death {
  clip: ClipName;
  /** Seconds into the animation when the body hits the ground. */
  landsAt: number;
  /** Where the head ends up, in metres: + in front of him, - behind him. */
  reach: number;
}

/** Everyone gets his own way to fall. Numbers were measured from the Mixamo files. */
export const DEATHS = {
  /** Staggers, then drops flat on his back. */
  backward: { clip: "death_backward", landsAt: 2.12, reach: -1.4 },
  /** Knees give way, he sinks down backwards. */
  headshot: { clip: "death_headshot", landsAt: 1.55, reach: -0.8 },
  /** Bends over, falls on his knees, then on his face. */
  forward: { clip: "death_forward", landsAt: 2.1, reach: 1.7 },
  /** Holds his stomach and rolls over forwards. */
  front: { clip: "death_front", landsAt: 1.95, reach: 1.5 },
} satisfies Record<string, Death>;

/** Death animations play this much faster. */
export const DEATH_SPEED = 1.25;

/**
 * Which way a dying man should face so that he falls into free space: not
 * through the one who hit him, and not on top of someone already lying there.
 * Backward falls go straight away from the attacker, forward falls go past him.
 */
export function fallFacing(
  from: THREE.Vector3,
  attacker: THREE.Vector3,
  death: Death,
  taken: THREE.Vector3[],
): number {
  const toAttacker = Math.atan2(attacker.x - from.x, attacker.z - from.z);
  let best = toAttacker;
  let bestCost = Infinity;
  for (let step = 0; step <= 8; step++) {
    for (const side of [1, -1]) {
      const facing = toAttacker + side * step * 0.3;
      let cost = step * 0.12;
      for (let part = 0.25; part <= 1; part += 0.25) {
        const x = from.x + Math.sin(facing) * death.reach * part;
        const z = from.z + Math.cos(facing) * death.reach * part;
        for (const p of taken)
          cost += Math.max(0, 0.75 - Math.hypot(p.x - x, p.z - z)) * 2;
      }
      if (cost < bestCost - 1e-6) {
        bestCost = cost;
        best = facing;
      }
    }
  }
  return best;
}
