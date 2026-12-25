import type * as THREE from "three";
import { Vector3 } from "three";
import { noise, smoothstep } from "../world/layout";

export type Vec = [number, number, number];

/** The camera: from, to, looking from, looking to, and the lens. */
export interface Shot {
  start: number;
  from: Vec;
  to?: Vec;
  look: Vec;
  lookTo?: Vec;
  fov: number;
  fovTo?: number;
  /** Hand-held movement: 0 = on rails. */
  shake?: number;
  /** Move at a steady speed instead of easing in and out. */
  steady?: boolean;
}

/** Points the camera as the shot list says. Returns the point it looks at. */
export function aimCamera(
  camera: THREE.PerspectiveCamera,
  shots: Shot[],
  time: number,
  filmEnd: number,
): Vector3 {
  let i = 0;
  while (i < shots.length - 1 && time >= shots[i + 1].start - 1e-6) i++;
  const s = shots[i];
  const end = shots[i + 1]?.start ?? filmEnd;
  let k = Math.min(1, (time - s.start) / (end - s.start));
  if (!s.steady) k = smoothstep(0, 1, k);
  const from = new Vector3(...s.from).lerp(new Vector3(...(s.to ?? s.from)), k);
  const look = new Vector3(...s.look).lerp(
    new Vector3(...(s.lookTo ?? s.look)),
    k,
  );
  const hand = (s.shake ?? 0) * 0.011;
  const drift = (seed: number) =>
    (noise(time * 0.8 + seed, seed) - 0.5) * 2 +
    (noise(time * 2.3 + seed, seed * 2) - 0.5) * 0.6;
  camera.position.set(
    from.x + drift(11) * hand,
    from.y + drift(23) * hand,
    from.z + drift(37) * hand,
  );
  const far = from.distanceTo(look);
  look.x += drift(51) * hand * far * 0.5;
  look.y += drift(63) * hand * far * 0.5;
  camera.lookAt(look);
  camera.fov = s.fov + ((s.fovTo ?? s.fov) - s.fov) * k;
  camera.updateProjectionMatrix();
  return look;
}
