import * as THREE from "three";
import type { Character } from "../../entities/Character";
import type { Side } from "../../entities/pose";
import type { Gestures } from "../Gestures";
import { axes } from "./body";

/** Half the space between both hands: folded, or round the video camera that hangs there. */
const APART = { folded: 0.03, camera: 0.075 };

/**
 * Somebody who listens holds his hands together in front of the belly, so that a film can
 * show them. A hand that talks leaves this place and comes back to it afterwards.
 */
export class QuietHands {
  on = false;
  /** The hands lie round the camera that hangs from the neck. */
  camera = false;
  private readonly who: Character;
  private readonly held = { Left: 0, Right: 0 };
  private apart = APART.folded;

  constructor(who: Character) {
    this.who = who;
  }

  /** Behind a cut: the hands are there already. */
  atOnce(): void {
    this.held.Left = this.held.Right = this.on ? 1 : 0;
    this.apart = this.camera ? APART.camera : APART.folded;
  }

  /** After the animation and the gestures. busy = both hands have something else to do. */
  update(dt: number, gestures: Gestures | null, busy = false): void {
    const { who, held, camera } = this;
    this.apart = THREE.MathUtils.damp(this.apart, camera ? APART.camera : APART.folded, 5, dt);
    for (const side of ["Left", "Right"] as Side[]) {
      const free = this.on && !busy && !gestures?.wants(side);
      held[side] = THREE.MathUtils.damp(held[side], free ? 1 : 0, 4.5, dt);
      if (held[side] < 0.02) continue;
      who.root.updateMatrixWorld(true);
      this.rest(side, held[side]);
    }
  }

  private rest(side: Side, weight: number): void {
    const { who, apart, camera } = this;
    const { pose, root } = who;
    const { ahead, right } = axes(root.rotation.y);
    const out = right.multiplyScalar(side === "Left" ? -1 : 1);
    // folded, the right hand lies on the left one
    const above = !camera && side === "Right" ? 0.022 : 0;
    const wrist = pose.worldPosition("Spine", new THREE.Vector3());
    wrist.addScaledVector(out, apart + 0.055).addScaledVector(ahead, 0.185 + above);
    wrist.y += 0.055 + above;
    pose.reach(side, wrist, out.clone().addScaledVector(ahead, -0.35).setY(-0.5).normalize(), weight);
    const fingers = out.clone().multiplyScalar(camera ? -0.35 : -1).addScaledVector(ahead, camera ? 0.9 : 0.2);
    fingers.y = camera ? 0.2 : -0.12;
    const palm = camera ? out.clone().negate().setY(0.35) : ahead.clone().multiplyScalar(-1).setY(0.25);
    pose.aimHand(side, { fingers: fingers.normalize(), palm: palm.normalize() }, weight);
    pose.curlFingers(side, camera ? 0.38 : 0.3, weight);
  }
}
