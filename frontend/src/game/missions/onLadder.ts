import * as THREE from "three";
import type { Character } from "../../entities/Character";
import { LADDER, RUNGS } from "../../world/props/RoofGround";

/** From the middle of his body to the ladder, and how high above his feet his hands are. */
const APART = 0.33;
const REACH = 1.42;
const { foot, top } = LADDER;
const ALONG = top.clone().sub(foot);

/** The rung on which a hand or a foot is, while he has climbed so many rungs; odd = the other pair. */
function rung(climbed: number, odd: boolean): number {
  const steps = (climbed + (odd ? 1 : 0)) / 2;
  const whole = Math.floor(steps);
  return 2 * (whole + THREE.MathUtils.smoothstep(steps - whole, 0.45, 1)) - (odd ? 1 : 0);
}

/** A point on the ladder: metres above the ground, and beside its middle to his right. */
function at(high: number, beside: number): THREE.Vector3 {
  const p = foot.clone().addScaledVector(ALONG, high / ALONG.y);
  p.z -= beside;
  return p;
}

/** After the animation: he stands on the ladder, high metres above the ground, and holds it with both hands. */
export function climb(who: Character, high: number): void {
  const { root, pose } = who;
  const body = at(high, 0);
  root.position.set(body.x + APART, high, body.z);
  root.rotation.set(-0.12, -Math.PI / 2, 0, "YXZ");
  root.updateMatrixWorld(true);
  pose.bow(0.22);
  const climbed = high / RUNGS.apart;
  for (const [side, way, odd] of [["Left", -1, true], ["Right", 1, false]] as const) {
    // the right hand goes with the left foot
    const step = at(Math.max(0, RUNGS.first + rung(climbed, odd) * RUNGS.apart), way * 0.1);
    step.x += 0.09;
    step.y += 0.1;
    pose.step(side, step, new THREE.Vector3(-1, 0.4, -way * 0.35).normalize(), 1);
    const hold = at(RUNGS.first + rung(climbed, !odd) * RUNGS.apart + REACH, way * 0.21);
    hold.x += 0.07;
    pose.reach(side, hold, new THREE.Vector3(0.5, -0.8, -way * 0.6).normalize(), 1);
    pose.aimHand(side, { fingers: new THREE.Vector3(-0.8, 0.6, 0), palm: new THREE.Vector3(-0.2, 0, way).normalize() }, 0.9);
    pose.curlFingers(side, 0.75);
  }
}
