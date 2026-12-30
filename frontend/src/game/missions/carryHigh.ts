import * as THREE from "three";
import type { Character } from "../../entities/Character";
import type { Placard } from "../../world/props/Placard";
import { axes } from "./body";

const UP = new THREE.Vector3(0, 1, 0);

/** His right fist goes up in the air. weight 0 = the arm hangs down as usual. */
export function raiseFist(who: Character, weight: number): void {
  if (weight < 0.02) return;
  const { pose, root } = who;
  const { ahead, right } = axes(root.rotation.y);
  const scale = who.height / 1.7;
  const wrist = pose
    .worldPosition("RightArm", new THREE.Vector3())
    .addScaledVector(ahead, 0.17 * scale)
    .addScaledVector(right, 0.12 * scale)
    .addScaledVector(UP, 0.44 * scale);
  pose.reach("Right", wrist, right.clone().addScaledVector(ahead, 0.35).setY(-0.2).normalize(), weight);
  pose.aimHand("Right", { fingers: UP.clone().addScaledVector(ahead, 0.1), palm: right.clone().negate() }, weight);
  pose.curlFingers("Right", 0.95, weight);
}

/** He holds the stick of a placard before his right shoulder; lifted: 0..1, higher while everybody shouts. */
export function carryPlacard(who: Character, placard: Placard, lifted: number, sway: number): void {
  const { pose, root } = who;
  const { ahead, right } = axes(root.rotation.y);
  const scale = who.height / 1.7;
  const wrist = pose
    .worldPosition("RightArm", new THREE.Vector3())
    .addScaledVector(ahead, 0.31 * scale)
    .addScaledVector(right, 0.06 * scale)
    .addScaledVector(UP, (-0.07 + 0.16 * lifted) * scale);
  pose.reach("Right", wrist, right.clone().multiplyScalar(0.75).setY(-0.65).normalize(), 1);
  // the stick runs through his fist from the little finger to the thumb
  const fingers = ahead.clone().multiplyScalar(0.55).addScaledVector(right, -0.8).setY(0.12).normalize();
  const palm = right.clone().multiplyScalar(-0.55).addScaledVector(ahead, -0.8).normalize();
  pose.aimHand("Right", { fingers, palm }, 1);
  pose.curlFingers("Right", 0.84, 1);
  root.updateMatrixWorld(true);
  const at = pose.worldPosition("RightHandIndex2", new THREE.Vector3());
  at.lerp(pose.worldPosition("RightHandRing2", new THREE.Vector3()), 0.5).addScaledVector(palm, 0.014);
  placard.root.position.copy(at);
  placard.root.rotation.set(0.05 + sway * 0.05, root.rotation.y, sway * 0.07, "YXZ");
}

/** His right arm swings back and throws: at = 0..1 through the whole movement, the stone leaves at 0.55. */
export function throwArm(who: Character, at: number): void {
  if (at <= 0 || at >= 1) return;
  const { pose, root } = who;
  const { ahead, right } = axes(root.rotation.y);
  const shoulder = pose.worldPosition("RightArm", new THREE.Vector3());
  const back = shoulder.clone().addScaledVector(ahead, -0.26).addScaledVector(right, 0.24).addScaledVector(UP, 0.26);
  const out = shoulder.clone().addScaledVector(ahead, 0.46).addScaledVector(UP, 0.2);
  const low = shoulder.clone().addScaledVector(ahead, 0.3).addScaledVector(right, -0.05).addScaledVector(UP, -0.35);
  const wrist = at < 0.45 ? back : at < 0.62 ? back.lerp(out, (at - 0.45) / 0.17) : out.lerp(low, (at - 0.62) / 0.38);
  const weight = THREE.MathUtils.smoothstep(at, 0, 0.3) * (1 - THREE.MathUtils.smoothstep(at, 0.75, 1));
  pose.reach("Right", wrist, right.clone().multiplyScalar(0.8).setY(-0.5).normalize(), weight);
  pose.curlFingers("Right", at < 0.55 ? 0.8 : 0.25, weight);
}
