import * as THREE from "three";
import type { Character } from "../../entities/Character";
import { axes, elbowOut } from "./body";

const UP = new THREE.Vector3(0, 1, 0);
/** The middle of the bag lies so far before his belly, and so far below it are his hands. */
const AHEAD = 0.35;
const UNDER = 0.125;

/**
 * He carries a bag of sand across both hands before his belly.
 * weight: 0 = it still lies at `rest`, 1 = he has it.
 */
export function carrySack(who: Character, sack: THREE.Object3D, weight: number, rest: THREE.Vector3 | null = null): void {
  sack.visible = weight > 0;
  if (weight <= 0) return;
  const { pose, root } = who;
  root.updateMatrixWorld(true);
  const { ahead, right } = axes(root.rotation.y);
  const at = pose.worldPosition("Spine1", new THREE.Vector3()).addScaledVector(ahead, AHEAD);
  at.y += 0.02;
  sack.position.copy(at);
  if (rest && weight < 1) {
    sack.position.lerpVectors(rest, at, weight);
    // over the edge of the heap
    sack.position.y += Math.sin(weight * Math.PI) * 0.16;
  }
  sack.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(ahead, right.clone().negate(), UP));
  const hold = THREE.MathUtils.smoothstep(weight, 0, 0.6);
  for (const [side, way] of [["Right", 1], ["Left", -1]] as const) {
    const fingers = ahead.clone().addScaledVector(right, -way * 0.35).normalize();
    const wrist = at.clone().addScaledVector(right, way * 0.17).addScaledVector(ahead, -0.09);
    wrist.y -= UNDER;
    pose.reach(side, wrist, elbowOut(who, side), hold);
    pose.aimHand(side, { fingers, palm: UP }, hold);
    pose.curlFingers(side, 0.12, hold);
  }
}
