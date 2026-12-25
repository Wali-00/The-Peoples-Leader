import * as THREE from "three";
import type { Character } from "../../entities/Character";
import type { Side } from "../../entities/pose";

/** Directions as somebody sees them who is turned like this. */
export function axes(turned: number): { ahead: THREE.Vector3; right: THREE.Vector3 } {
  const s = Math.sin(turned);
  const c = Math.cos(turned);
  return { ahead: new THREE.Vector3(s, 0, c), right: new THREE.Vector3(-c, 0, s) };
}

/** The point between the eyes of somebody. */
export function eyesOf(who: Character): THREE.Vector3 {
  const at = who.pose.worldPosition("Head", new THREE.Vector3());
  at.y += 0.07;
  return at;
}

/** Where an elbow points when the hand is held out in front: down and a little outwards. */
export function elbowOut(who: Character, side: Side): THREE.Vector3 {
  const out = axes(who.root.rotation.y).right.multiplyScalar(side === "Left" ? -1 : 1);
  return out.multiplyScalar(0.6).setY(-0.8).normalize();
}
