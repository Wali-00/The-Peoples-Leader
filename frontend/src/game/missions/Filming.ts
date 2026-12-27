import * as THREE from "three";
import type { Character } from "../../entities/Character";
import type { VideoCamera } from "../../world/props/VideoCamera";
import { Action } from "./FilmScene";
import { axes, eyesOf } from "./body";

/** Hanging, the camera is so far in front of the body and below the chest. */
const HANGS = { ahead: 0.17, down: 0.05 };
/** Before the eyes: so far ahead, lower and to the right, so that one still sees her face. */
const HELD = { ahead: 0.31, down: 0.1, right: 0.05 };

/**
 * Mitu and her video camera. It hangs from her neck on a strap, or she holds it with both
 * hands and films somebody.
 */
export class Filming {
  /** What she films now; null = the camera hangs. */
  target: Character | null = null;
  private readonly who: Character;
  private readonly camera: VideoCamera;
  private readonly raised = new Action();
  private readonly aim = new THREE.Vector3();
  private aimed = false;

  constructor(who: Character, camera: VideoCamera) {
    this.who = who;
    this.camera = camera;
  }

  /** She has the camera with her. */
  set carried(on: boolean) {
    this.camera.visible = on;
    if (on) return;
    this.target = null;
    this.raised.stop();
    this.camera.filming = false;
  }

  /** Behind a cut: she films already. */
  atOnce(): void {
    this.raised.far = this.target ? 1 : 0;
    this.aimed = false;
  }

  /** After everybody moved. */
  finish(dt: number): void {
    const { who, camera, target, aim } = this;
    if (!camera.visible) return;
    this.raised.on = target !== null;
    const up = THREE.MathUtils.smootherstep(this.raised.update(dt, 4.5), 0, 0.97);
    camera.filming = target !== null && up > 0.75;
    const { pose, root } = who;
    const { ahead, right } = axes(root.rotation.y);
    if (target) {
      const chest = eyesOf(target);
      chest.y -= 0.22;
      if (this.aimed) aim.lerp(chest, 1 - Math.exp(-4 * dt));
      else aim.copy(chest);
      this.aimed = true;
    } else if (up < 0.02) this.aimed = false;
    // she looks at what she films
    if (up > 0.02) pose.lookAt(aim, root.rotation.y, 0.55 * up);
    root.updateMatrixWorld(true);
    const hangs = pose.worldPosition("Spine1", new THREE.Vector3());
    hangs.addScaledVector(ahead, HANGS.ahead).y -= HANGS.down;
    const held = eyesOf(who).addScaledVector(ahead, HELD.ahead).addScaledVector(right, HELD.right);
    held.y -= HELD.down;
    const { position } = camera.root;
    position.lerpVectors(hangs, held, up);
    position.addScaledVector(ahead, Math.sin(up * Math.PI) * 0.05);
    // hanging, the lens looks ahead and a little down
    const down = position.clone().addScaledVector(ahead, 1).setY(position.y - 0.35);
    camera.root.lookAt(down.lerp(aim, up));
    camera.root.updateMatrixWorld(true);
    this.hands(Math.min(1, up * 2.5), ahead, right);
    camera.wear(
      ([1, -1] as const).map((s) => {
        const at = pose.worldPosition("Neck", new THREE.Vector3());
        at.addScaledVector(right, -s * 0.062).addScaledVector(ahead, 0.035).y += 0.035;
        return at;
      }),
    );
    camera.update(dt);
  }

  /** The right hand holds the body from the side, the left one supports it from below. */
  private hands(weight: number, ahead: THREE.Vector3, right: THREE.Vector3): void {
    if (weight < 0.02) return;
    const { pose } = this.who;
    const { root } = this.camera;
    const at = (x: number, y: number, z: number) => root.localToWorld(new THREE.Vector3(x, y, z));
    const up = new THREE.Vector3(0, 1, 0);
    pose.reach("Right", at(-0.055, -0.035, -0.085), right.clone().multiplyScalar(0.55).setY(-0.85), weight);
    pose.aimHand(
      "Right",
      { fingers: ahead.clone().addScaledVector(up, 0.35), palm: right.clone().multiplyScalar(-1) },
      weight,
    );
    pose.curlFingers("Right", 0.42, weight);
    pose.reach("Left", at(0.035, -0.1, -0.055), right.clone().multiplyScalar(-0.5).setY(-0.85), weight);
    pose.aimHand(
      "Left",
      { fingers: ahead.clone().addScaledVector(right, 0.35).addScaledVector(up, 0.25), palm: up },
      weight,
    );
    pose.curlFingers("Left", 0.3, weight);
  }
}
