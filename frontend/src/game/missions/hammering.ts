import * as THREE from "three";
import type { Character } from "../../entities/Character";
import { FACE, HANDLE, type Hammer } from "../../world/props/Hammer";
import { STEEP } from "../../world/props/RoofGround";

/** Up the slope of the roof is west. */
const UPWARDS = -Math.PI / 2;
/** He bends over his work so far, in radians; the slope alone would tilt him backwards. */
const BENT = STEEP + 0.3;
/** With the hammer raised: how far it is turned, and how much higher the hand is. */
const RAISED = { turned: 1.15, high: 0.2 };
/** From the wrist to the middle of a fist. */
const FIST = { ahead: 0.085, deep: 0.028 };
const ACROSS = new THREE.Vector3(0, 0, -1);

/** After the animation: he kneels on the roof and looks up the slope. */
export function kneel(who: Character, at: THREE.Vector3): void {
  const { root, pose } = who;
  root.position.copy(at);
  root.rotation.set(-STEEP, UPWARDS, 0, "YXZ");
  root.updateMatrixWorld(true);
  pose.bow(BENT);
}

/** His right hand strikes at a nail. raised: 0 = the hammer is on its head, 1 = high above it. */
export function strike(who: Character, hammer: Hammer, nail: THREE.Vector3, up: THREE.Vector3, raised: number): void {
  // from the nail to the hand: down the slope and to his right
  const down = new THREE.Vector3().crossVectors(ACROSS, up).normalize();
  const back = down.addScaledVector(ACROSS, 0.45).normalize();
  const a = raised * RAISED.turned;
  const handle = back.clone().multiplyScalar(-Math.cos(a)).addScaledVector(up, Math.sin(a));
  const over = up.clone().multiplyScalar(Math.cos(a)).addScaledVector(back, Math.sin(a));
  const side = over.clone().cross(handle);
  const grip = nail.clone().addScaledVector(back, HANDLE).addScaledVector(up, FACE + raised * RAISED.high);
  hammer.root.position.copy(grip);
  hammer.root.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(side, over, handle));
  const wrist = grip.clone().addScaledVector(over, FIST.ahead).addScaledVector(side, -FIST.deep);
  const { pose } = who;
  pose.reach("Right", wrist, new THREE.Vector3(0.5, -0.3, -0.8).normalize(), 1);
  pose.aimHand("Right", { fingers: over.clone().negate(), palm: side }, 1);
  pose.curlFingers("Right", 0.78);
}

/** A flat hand on the tin; at = below its palm. */
export function press(who: Character, side: "Left" | "Right", at: THREE.Vector3, up: THREE.Vector3): void {
  const ahead = new THREE.Vector3().crossVectors(up, ACROSS).normalize();
  const wrist = at.clone().addScaledVector(up, 0.035).addScaledVector(ahead, -0.09);
  const out = new THREE.Vector3(0.6, -0.2, side === "Left" ? 0.8 : -0.8).normalize();
  who.pose.reach(side, wrist, out, 1);
  who.pose.aimHand(side, { fingers: ahead, palm: up.clone().negate() }, 1);
  who.pose.curlFingers(side, 0.08);
}
