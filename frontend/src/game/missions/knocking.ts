import * as THREE from "three";
import type { Character } from "../../entities/Character";
import { BRICK, type TestBricks } from "../../world/props/TestBricks";
import { axes, elbowOut } from "./body";

const UP = new THREE.Vector3(0, 1, 0);
/** From the bones of a flat hand to its skin, and from the wrist to the middle of the palm. */
const PALM = { deep: 0.03, ahead: 0.085 };
/** The upper brick is lifted so high, and turned meanwhile. */
const LIFT = { high: 0.13, tilt: 0.4 };

/** He holds one brick on his left hand and knocks with the other one from above. lifted: 0 = they touch. */
export function holdBricks(who: Character, { lower, upper }: TestBricks, lifted: number, weight: number): void {
  if (weight < 0.02) return;
  const { pose, root } = who;
  const { ahead, right } = axes(root.rotation.y);
  const at = pose.worldPosition("Spine2", new THREE.Vector3()).addScaledVector(ahead, 0.33);
  at.y -= 0.1;
  lower.position.copy(at);
  lower.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, UP, ahead.clone().negate()));

  const over = at.clone();
  over.y += BRICK.high + 0.002 + lifted * LIFT.high;
  upper.position.copy(over);
  upper.quaternion
    .copy(lower.quaternion)
    .multiply(new THREE.Quaternion().setFromAxisAngle(UP, 0.35))
    .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), lifted * LIFT.tilt));

  // the left hand lies flat under the lower brick
  const under = right.clone().multiplyScalar(0.8).addScaledVector(ahead, 0.6).normalize();
  const left = at.clone().addScaledVector(under, -PALM.ahead);
  left.y -= BRICK.high / 2 + PALM.deep;
  pose.reach("Left", left, elbowOut(who, "Left"), weight);
  pose.aimHand("Left", { fingers: under, palm: UP }, weight);
  pose.curlFingers("Left", 0.04, weight);

  // the right one holds the upper brick from above, its fingers go over the far edge
  const fingers = ahead.clone().addScaledVector(right, -0.25).normalize();
  const top = over.clone().addScaledVector(fingers, -PALM.ahead - 0.015);
  top.y += BRICK.high / 2 + PALM.deep + 0.006;
  pose.reach("Right", top, elbowOut(who, "Right"), weight);
  pose.aimHand("Right", { fingers, palm: UP.clone().negate() }, weight);
  pose.curlFingers("Right", 0.4, weight);
}

/** When the two blows of a test come, in seconds, and how long it takes. */
export const BLOWS = [0.34, 0.78];
export const TEST = 1.15;

/** How far the upper brick is lifted at this moment of a test. */
export function lifted(time: number): number {
  if (time <= 0 || time >= TEST) return 0.55;
  const last = BLOWS.filter((blow) => blow <= time).pop();
  const next = BLOWS.find((blow) => blow > time);
  // it goes up softly and comes down quickly
  const down = next === undefined ? 1 : Math.min(1, (next - time) / 0.09);
  const up = last === undefined ? 0.55 + 0.45 * Math.min(1, time / 0.2) : Math.min(next === undefined ? 0.55 : 1, (time - last) / 0.22);
  return Math.min(down, up);
}
