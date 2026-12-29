import * as THREE from "three";
import type { Character } from "../../entities/Character";
import { axes } from "./body";

/** Hips above what somebody sits on, and ankles above what he stands on, for one of 1.77 m. */
const HIPS = 0.04;
const ANKLE = 0.09;

/** Where the feet are on a sloping roof, seen from the seat: metres lower, and metres ahead. */
export interface Slope {
  drop: number;
  ahead: number;
}

/** Somebody sits on a sloping roof with his knees up, and his feet stand further down on it. */
export function sitOnRoof(body: Character, [x, y, z, turned]: [number, number, number, number], slope: Slope): void {
  const { root, pose, height } = body;
  const size = height / 1.77;
  root.rotation.set(0, turned, 0);
  // too far away for anybody to see how he sits
  if (body.resting) {
    root.position.set(x, y - slope.drop, z);
    return;
  }
  root.updateMatrixWorld(true);
  const hips = pose.worldPosition("Hips", new THREE.Vector3()).sub(root.position);
  root.position.set(x, y + HIPS * size, z).sub(hips);
  root.updateMatrixWorld(true);
  const { ahead, right } = axes(turned);
  for (const [side, s] of [["Right", 1], ["Left", -1]] as const) {
    const foot = new THREE.Vector3(x, y - slope.drop + ANKLE * size, z)
      .addScaledVector(ahead, slope.ahead)
      .addScaledVector(right, s * 0.12 * size);
    pose.step(side, foot, ahead.clone().addScaledVector(right, s * 0.15).setY(0.7).normalize(), 1);
    pose.aimFoot(side, ahead.clone().addScaledVector(right, s * 0.12).setY(-slope.drop / slope.ahead).normalize(), 1);
  }
}
