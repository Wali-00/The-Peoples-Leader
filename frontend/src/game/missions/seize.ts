import * as THREE from "three";
import type { Character } from "../../entities/Character";
import type { Side } from "../../entities/pose";
import { axes } from "./body";

const UP = new THREE.Vector3(0, 1, 0);

/** The front of a face at the height of the mouth. */
export function mouthOf(who: Character): THREE.Vector3 {
  const head = who.pose.bone("Head");
  const turn = head.getWorldQuaternion(new THREE.Quaternion());
  const front = new THREE.Vector3(0, 0, 1).applyQuaternion(turn);
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(turn);
  return head.getWorldPosition(new THREE.Vector3()).addScaledVector(front, 0.125).addScaledVector(up, 0.012);
}

/** The front of the neck. */
export function throatOf(who: Character): THREE.Vector3 {
  const { ahead } = axes(who.root.rotation.y);
  const at = who.pose.worldPosition("Neck", new THREE.Vector3());
  return at.lerp(who.pose.worldPosition("Head", new THREE.Vector3()), 0.1).addScaledVector(ahead, 0.066);
}

/** From behind: his right hand is on her mouth, his left arm round her. */
export function muffle(who: Character, held: Character, weight: number): void {
  if (weight < 0.02) return;
  const { ahead, right } = axes(held.root.rotation.y);
  const { pose } = who;
  const mouth = mouthOf(held);
  const palm = ahead.clone().negate();
  const wrist = mouth.clone().addScaledVector(right, 0.092).addScaledVector(ahead, 0.024);
  wrist.y -= 0.022;
  pose.reach("Right", wrist, right.clone().multiplyScalar(0.5).setY(-0.85).normalize(), weight);
  pose.aimHand("Right", { fingers: right.clone().negate().addScaledVector(ahead, -0.18).setY(0.1), palm: palm.clone().addScaledVector(right, -0.15) }, weight);
  pose.curlFingers("Right", 0.16, weight);
  const chest = held.pose.worldPosition("Spine2", new THREE.Vector3()).addScaledVector(ahead, 0.175).addScaledVector(right, -0.07);
  chest.y += 0.05;
  pose.reach("Left", chest, right.clone().multiplyScalar(-0.9).setY(-0.5).normalize(), weight);
  pose.aimHand("Left", { fingers: right.clone().addScaledVector(ahead, -0.1).setY(0.2), palm }, weight);
  pose.curlFingers("Left", 0.3, weight);
}

/** Both hands pull a knot behind her head. */
export function tieGag(who: Character, held: Character, weight: number, time: number): void {
  if (weight < 0.02) return;
  const { ahead, right } = axes(held.root.rotation.y);
  const knot = held.pose.worldPosition("Head", new THREE.Vector3()).addScaledVector(ahead, -0.1);
  const pull = 0.05 + 0.035 * Math.abs(Math.sin(time * 4));
  for (const [side, way] of [["Right", 1], ["Left", -1]] as const) {
    const out = right.clone().multiplyScalar(way);
    const wrist = knot.clone().addScaledVector(out, 0.05 + pull).addScaledVector(ahead, -0.06);
    who.pose.reach(side, wrist, out.clone().multiplyScalar(0.9).setY(-0.5).normalize(), weight);
    who.pose.aimHand(side, { fingers: ahead.clone().addScaledVector(out, -0.5).setY(0.2), palm: out.clone().negate() }, weight);
    who.pose.curlFingers(side, 0.7, weight);
  }
}

/** He stands beside somebody and holds the arm on this side with both hands. side = of the one he holds. */
export function gripArm(who: Character, held: Character, side: Side, weight: number): void {
  if (weight < 0.02) return;
  const { ahead, right } = axes(held.root.rotation.y);
  const out = right.clone().multiplyScalar(side === "Left" ? -1 : 1);
  const shoulder = held.pose.worldPosition(`${side}Arm`, new THREE.Vector3());
  const elbow = held.pose.worldPosition(`${side}ForeArm`, new THREE.Vector3());
  const hand = held.pose.worldPosition(`${side}Hand`, new THREE.Vector3());
  // the hand next to her goes round the upper arm, the other one round the forearm
  const near: Side = side === "Right" ? "Left" : "Right";
  const far: Side = side;
  const { pose } = who;
  const upper = shoulder.lerp(elbow, 0.6).addScaledVector(out, 0.072).addScaledVector(ahead, -0.075);
  pose.reach(near, upper, ahead.clone().multiplyScalar(-0.7).setY(-0.6).normalize(), weight);
  pose.aimHand(near, { fingers: ahead.clone().addScaledVector(out, -0.12).setY(0.12), palm: out.clone().negate() }, weight);
  pose.curlFingers(near, 0.5, weight);
  const lower = elbow.lerp(hand, 0.62).addScaledVector(out, 0.075).addScaledVector(ahead, 0.03);
  lower.y += 0.02;
  pose.reach(far, lower, out.clone().multiplyScalar(0.8).setY(-0.5).normalize(), weight);
  pose.aimHand(far, { fingers: ahead.clone().multiplyScalar(-0.35).addScaledVector(out, -0.35).setY(-0.7), palm: out.clone().negate().addScaledVector(ahead, -0.4) }, weight);
  pose.curlFingers(far, 0.5, weight);
}

/** From behind: the left hand pulls his head back, the right one draws a knife across the throat. */
export function cutThroat(who: Character, held: Character, done: number, weight: number): void {
  if (weight < 0.02) return;
  held.pose.nod(-0.34 * weight);
  held.root.updateMatrixWorld(true);
  const { ahead, right } = axes(held.root.rotation.y);
  const { pose } = who;
  const mouth = mouthOf(held);
  const left = right.clone().negate();
  const wrist = mouth.clone().addScaledVector(left, 0.09).addScaledVector(ahead, 0.026);
  pose.reach("Left", wrist, left.clone().multiplyScalar(0.9).setY(0.1).normalize(), weight);
  pose.aimHand("Left", { fingers: right.clone().addScaledVector(ahead, -0.2).setY(0.12), palm: ahead.clone().negate() }, weight);
  pose.curlFingers("Left", 0.2, weight);
  // the blade lies across the throat, and the fist draws it to his right
  const throat = throatOf(held);
  const fist = throat.clone().addScaledVector(ahead, 0.055).addScaledVector(right, THREE.MathUtils.lerp(0.15, 0.31, done));
  fist.y -= 0.035;
  pose.reach("Right", fist, right.clone().multiplyScalar(0.95).setY(-0.35).normalize(), weight);
  pose.aimHand("Right", { fingers: left.clone().addScaledVector(ahead, 0.03).setY(-0.35), palm: ahead.clone().negate() }, weight);
}

/** Somebody sees something terrible: a hand comes over the mouth, or both hands. */
export function shocked(who: Character, weight: number, both: boolean): void {
  if (weight < 0.02) return;
  who.pose.bow(0.13 * weight);
  who.root.updateMatrixWorld(true);
  const { ahead, right } = axes(who.root.rotation.y);
  const mouth = mouthOf(who);
  for (const [side, way] of [["Right", 1], ["Left", -1]] as const) {
    if (way < 0 && !both) continue;
    const out = right.clone().multiplyScalar(way);
    const wrist = mouth.clone().addScaledVector(out, both ? 0.085 : 0.075).addScaledVector(ahead, 0.045 + (way < 0 ? 0.015 : 0));
    wrist.y -= 0.095;
    who.pose.reach(side, wrist, out.clone().multiplyScalar(0.55).setY(-0.85).normalize(), weight);
    who.pose.aimHand(side, { fingers: out.clone().multiplyScalar(-0.62).addScaledVector(ahead, -0.1).setY(0.75), palm: ahead.clone().negate() }, weight);
    who.pose.curlFingers(side, 0.14, weight);
  }
}

/** Both hands go to his own throat. */
export function clutchThroat(who: Character, weight: number, time: number): void {
  if (weight < 0.02) return;
  const { ahead, right } = axes(who.root.rotation.y);
  const throat = throatOf(who);
  for (const [side, way] of [["Right", 1], ["Left", -1]] as const) {
    const out = right.clone().multiplyScalar(way);
    const wrist = throat.clone().addScaledVector(out, 0.085).addScaledVector(ahead, 0.035);
    wrist.y -= 0.055 + (way > 0 ? 0 : 0.03) + Math.sin(time * 9 + way) * 0.006;
    who.pose.reach(side, wrist, out.clone().multiplyScalar(0.7).setY(-0.75).normalize(), weight);
    who.pose.aimHand(side, { fingers: out.clone().multiplyScalar(-0.85).addScaledVector(ahead, -0.15).setY(0.5), palm: ahead.clone().negate() }, weight);
    who.pose.curlFingers(side, 0.35, weight);
  }
}

/** His right arm is stretched out, and the pistol in it points there. */
export function aimPistol(who: Character, at: THREE.Vector3, weight: number, kick = 0): void {
  if (weight < 0.02) return;
  const { pose } = who;
  const { right } = axes(who.root.rotation.y);
  const shoulder = pose.worldPosition("RightArm", new THREE.Vector3());
  const way = at.clone().sub(shoulder).normalize();
  const wrist = shoulder.clone().addScaledVector(way, 0.5 - kick * 0.07);
  wrist.y += kick * 0.05;
  pose.reach("Right", wrist, right.clone().multiplyScalar(0.5).setY(-0.8).normalize(), weight);
  pose.aimHand("Right", { fingers: way.clone().setY(way.y + kick * 0.35), palm: right.clone().negate() }, weight);
}

/** Bones under which the hands of the two men lie who carry somebody between them. */
const UNDER = { back: ["Neck", "Spine"], legs: ["Hips", "LeftLeg"] } as const;

/**
 * Two men stand behind somebody who lies on their arms, and look over him: this one has his back
 * or his legs. thrown = they have let go of him, and their hands go on for a moment.
 */
export function bearFlat(who: Character, body: Character, end: keyof typeof UNDER, weight: number, thrown: boolean): void {
  const { ahead, right } = axes(who.root.rotation.y);
  const spots = UNDER[end].map((name) => body.pose.worldPosition(name, new THREE.Vector3()));
  // each hand takes what is on its side
  spots.sort((a, b) => b.dot(right) - a.dot(right));
  const chest = who.pose.worldPosition("Spine2", new THREE.Vector3());
  for (const [i, side] of (["Right", "Left"] as const).entries()) {
    const out = right.clone().multiplyScalar(side === "Left" ? -1 : 1);
    const wrist = spots[i].addScaledVector(ahead, -0.1);
    wrist.y -= 0.12;
    if (thrown) wrist.copy(chest).addScaledVector(ahead, 0.5).addScaledVector(out, 0.2).setY(chest.y - 0.02);
    who.pose.reach(side, wrist, out.clone().multiplyScalar(0.45).setY(-0.9).normalize(), weight);
    who.pose.aimHand(side, { fingers: ahead.clone().setY(0.12), palm: UP }, weight);
    who.pose.curlFingers(side, 0.3, weight);
  }
}
