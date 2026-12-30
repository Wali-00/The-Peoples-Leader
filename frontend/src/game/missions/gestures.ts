import * as THREE from "three";
import type { Character } from "../../entities/Character";
import type { Side } from "../../entities/pose";
import { axes } from "./body";
import { grasp } from "./holding";

/** সালাম: his right hand beside his forehead. */
export function greet(who: Character, weight: number): void {
  if (weight < 0.02) return;
  const { pose, root } = who;
  const { ahead, right } = axes(root.rotation.y);
  const hand = pose
    .worldPosition("Head", new THREE.Vector3())
    .addScaledVector(ahead, 0.13)
    .addScaledVector(right, 0.15);
  hand.y += 0.06;
  pose.reach("Right", hand, right.clone().multiplyScalar(0.8).setY(-0.6).normalize(), weight);
  pose.aimHand(
    "Right",
    {
      fingers: right.clone().multiplyScalar(-0.45).setY(0.9),
      palm: ahead.clone().multiplyScalar(-0.6).addScaledVector(right, -0.6),
    },
    weight,
  );
  pose.curlFingers("Right", 0.1, weight);
}

/** He holds the page in both hands in front of him. Gives back where it is. */
export function readPage(
  who: Character,
  page: THREE.Mesh,
  size: { wide: number; high: number },
  eyes: THREE.Vector3,
  weight: number,
): THREE.Vector3 {
  const { ahead, right } = axes(who.root.rotation.y);
  const at = eyes.clone().addScaledVector(ahead, 0.36);
  at.y -= 0.3;
  page.position.copy(at);
  page.lookAt(eyes);
  page.updateMatrixWorld(true);
  const front = new THREE.Vector3(0, 0, 1).applyQuaternion(page.quaternion);
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(page.quaternion);
  // his fingers lie behind it, the thumbs in front, below the middle of each side
  for (const [side, way] of [["Right", 1], ["Left", -1]] as const) {
    const out = right.clone().multiplyScalar(way);
    const edge = at.clone().addScaledVector(out, size.wide / 2 + 0.008);
    edge.addScaledVector(up, -size.high * 0.24).addScaledVector(front, -0.001);
    const into = out.clone().multiplyScalar(-0.9).addScaledVector(up, 0.42).normalize();
    const elbow = out.clone().multiplyScalar(0.7).setY(-0.7).normalize();
    grasp(who, side, { at: edge, into, front }, elbow, weight, 0.003);
  }
  return at;
}

/** An open hand on the shoulder of somebody who stands in front of him. */
export function touchShoulder(who: Character, side: Side, other: Character, weight: number): void {
  if (weight < 0.02) return;
  const { ahead, right } = axes(who.root.rotation.y);
  const out = right.clone().multiplyScalar(side === "Left" ? -1 : 1);
  // the shoulder that is on the side of his hand
  const near = side === "Left" ? "RightArm" : "LeftArm";
  const wrist = other.pose.worldPosition(near).addScaledVector(ahead, -0.1);
  wrist.y += 0.1;
  who.pose.reach(side, wrist, out.clone().multiplyScalar(0.6).setY(-0.8).normalize(), weight);
  const fingers = ahead.clone().setY(-0.12);
  who.pose.aimHand(side, { fingers, palm: new THREE.Vector3(0, -1, 0) }, weight);
  who.pose.curlFingers(side, 0.22, weight);
}

/** He kneels before somebody who sits, and lays his hand on the knee that is on this side. */
export function touchKnee(who: Character, side: Side, other: Character, weight: number): void {
  if (weight < 0.02) return;
  const { ahead, right } = axes(who.root.rotation.y);
  const out = right.clone().multiplyScalar(side === "Left" ? -1 : 1);
  const wrist = other.pose.worldPosition(side === "Left" ? "RightLeg" : "LeftLeg").addScaledVector(ahead, -0.03);
  wrist.y += 0.1;
  who.pose.reach(side, wrist, out.clone().multiplyScalar(0.7).setY(-0.7).normalize(), weight);
  who.pose.aimHand(side, { fingers: ahead.clone().setY(-0.2), palm: new THREE.Vector3(0, -1, 0) }, weight);
  who.pose.curlFingers(side, 0.25, weight);
}

/** He stretches out his arm and points at a place far away. */
export function pointAt(who: Character, side: Side, at: THREE.Vector3, weight: number): void {
  if (weight < 0.02) return;
  const { pose, root } = who;
  const shoulder = pose.worldPosition(`${side}Arm`);
  const way = at.clone().sub(shoulder).normalize();
  const out = axes(root.rotation.y).right.multiplyScalar(side === "Left" ? -1 : 1);
  const wrist = shoulder.clone().addScaledVector(way, 0.46);
  pose.reach(side, wrist, out.clone().multiplyScalar(0.7).setY(-0.7).normalize(), weight);
  pose.aimHand(side, { fingers: way, palm: out.multiplyScalar(-0.5).setY(-0.8) }, weight);
  pose.pointFinger(side, weight);
}

/** One moment of applause: both hands meet before the chest. time = his own, in seconds. */
export function applaud(who: Character, time: number, weight: number): void {
  if (weight < 0.02) return;
  const { pose, root } = who;
  const { ahead, right } = axes(root.rotation.y);
  const chest = pose.worldPosition("Spine2", new THREE.Vector3()).addScaledVector(ahead, 0.27);
  chest.y += 0.02;
  // together for a short moment, then apart again
  const apart = 0.034 + 0.13 * Math.abs(Math.sin(time * 9.5)) ** 0.8;
  for (const [side, way] of [["Right", 1], ["Left", -1]] as const) {
    const out = right.clone().multiplyScalar(way);
    const wrist = chest.clone().addScaledVector(out, apart);
    pose.reach(side, wrist, out.clone().multiplyScalar(0.8).setY(-0.6).normalize(), weight);
    const fingers = ahead.clone().multiplyScalar(0.7).addScaledVector(out, -0.1).setY(0.75).normalize();
    pose.aimHand(side, { fingers, palm: out.clone().negate() }, weight);
    pose.curlFingers(side, 0.08, weight);
  }
}

/**
 * He holds something by its handle in his right hand, and it hangs down from there.
 * raised: 0 = beside his leg, 1 = in front of him, as high as his chest. Gives back where the handle is.
 */
export function carryBefore(who: Character, raised: number): THREE.Vector3 {
  const { pose, root } = who;
  const { ahead, right } = axes(root.rotation.y);
  const shoulder = pose.worldPosition("RightArm", new THREE.Vector3());
  const low = shoulder.clone().addScaledVector(right, 0.12).addScaledVector(ahead, 0.06);
  low.y -= 0.46;
  const high = shoulder.clone().addScaledVector(ahead, 0.36).addScaledVector(right, 0.1);
  high.y += 0.13;
  const wrist = low.lerp(high, raised);
  pose.reach("Right", wrist, right.clone().multiplyScalar(0.55).setY(-0.8).normalize(), 1);
  const fingers = ahead.clone().multiplyScalar(0.5 + raised * 0.5).setY(-0.75 + raised * 0.6).normalize();
  const palm = new THREE.Vector3(0, -1, 0).lerp(right.clone().negate(), 1 - raised * 0.85).normalize();
  pose.aimHand("Right", { fingers, palm }, 1);
  pose.curlFingers("Right", 0.82, 1);
  root.updateMatrixWorld(true);
  const first = pose.worldPosition("RightHandIndex2", new THREE.Vector3());
  const last = pose.worldPosition("RightHandRing2", new THREE.Vector3());
  return first.lerp(last, 0.5).addScaledVector(palm, 0.012);
}

/** The right hand of an old man on the upper arm of a taller one who stands in front of him. */
export function holdArm(who: Character, other: Character, weight: number): void {
  if (weight < 0.02) return;
  const { pose, root } = who;
  const { ahead, right } = axes(root.rotation.y);
  const shoulder = other.pose.worldPosition("LeftArm");
  const elbow = other.pose.worldPosition("LeftForeArm");
  const wrist = shoulder.lerp(elbow, 0.55).addScaledVector(ahead, -0.1).addScaledVector(right, 0.085);
  pose.reach("Right", wrist, right.clone().multiplyScalar(0.5).setY(-0.85).normalize(), weight);
  const fingers = ahead.clone().setY(0.25);
  pose.aimHand("Right", { fingers, palm: right.clone().negate() }, weight);
  pose.curlFingers("Right", 0.3, weight);
}

/** He holds something flat up in his right hand, so that also those behind can see it. Its front is +Z. */
export function holdUp(who: Character, thing: THREE.Object3D, up: number): void {
  thing.visible = up > 0.05;
  if (!thing.visible) return;
  const { pose, root } = who;
  const { ahead, right } = axes(root.rotation.y);
  const shoulder = pose.worldPosition("RightArm", new THREE.Vector3());
  const wrist = shoulder.clone().addScaledVector(ahead, 0.3).addScaledVector(right, 0.16);
  wrist.y += 0.1;
  pose.reach("Right", wrist, right.clone().multiplyScalar(0.8).setY(-0.7).normalize(), up);
  pose.aimHand("Right", { fingers: new THREE.Vector3(0, 0.95, 0).addScaledVector(right, -0.3), palm: ahead }, up);
  pose.curlFingers("Right", 0.02, up);
  root.updateMatrixWorld(true);
  const palm = pose.worldPosition("RightHandMiddle1", new THREE.Vector3());
  // its back lies in his hand, the front looks to the people
  thing.position.copy(palm).addScaledVector(ahead, 0.055);
  thing.position.y += 0.05;
  thing.rotation.set(0, root.rotation.y, 0);
}

/** He holds a phone at his left ear. */
export function telephone(who: Character, phone: THREE.Object3D, weight: number): void {
  const { pose, root } = who;
  const { ahead, right } = axes(root.rotation.y);
  const ear = pose.worldPosition("Head", new THREE.Vector3()).addScaledVector(right, -0.088).addScaledVector(ahead, 0.045);
  ear.y += 0.045;
  phone.position.copy(ear);
  phone.rotation.set(0, root.rotation.y - Math.PI / 2, 0);
  phone.rotateZ(0.5);
  const wrist = ear.clone().addScaledVector(right, -0.055).addScaledVector(ahead, 0.02);
  wrist.y -= 0.115;
  pose.reach("Left", wrist, right.clone().multiplyScalar(-0.75).setY(-0.65).normalize(), weight);
  pose.aimHand("Left", { fingers: ahead.clone().multiplyScalar(-0.35).setY(0.93), palm: right }, weight);
  pose.curlFingers("Left", 0.35, weight);
}
