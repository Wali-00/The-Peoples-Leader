import * as THREE from "three";
import type { Character } from "../../entities/Character";
import type { CargoVan } from "../../world/props/CargoVan";
import { Mic } from "../../world/props/Mic";
import { Action } from "./FilmScene";
import { Passengers } from "./Passengers";
import { axes } from "./body";

/** Two who sit on the van beside each other's back: the first on the right with the microphone, the other on the left. */
export class Riders extends Passengers {
  /** He speaks into it. */
  readonly speaks = new Action();
  private readonly mic: Mic;

  constructor(van: CargoVan, mic: Mic) {
    super(van);
    this.mic = mic;
  }

  /** Behind a black picture. */
  board(caller: Character, other: Character): void {
    this.alight();
    this.take(caller);
    this.take(other);
    this.mic.root.visible = true;
  }

  override alight(): void {
    super.alight();
    this.speaks.stop();
    this.mic.root.visible = false;
  }

  override finish(dt: number): void {
    if (!this.aboard) return;
    super.finish(dt);
    this.hold(this.people[0], this.speaks.update(dt, 6));
  }

  /** It rests on his knee, or is before his mouth. */
  private hold(who: Character, far: number): void {
    const { pose, root } = who;
    const { ahead, right } = axes(root.rotation.y);
    root.updateMatrixWorld(true);
    const mouth = pose.worldPosition("Head", new THREE.Vector3()).addScaledVector(ahead, 0.13);
    const wrist = mouth.clone().addScaledVector(ahead, 0.08).addScaledVector(right, 0.07);
    wrist.y -= 0.17;
    const knee = pose.worldPosition("RightLeg", new THREE.Vector3()).addScaledVector(ahead, -0.14).addScaledVector(right, 0.02);
    knee.y += 0.13;
    wrist.lerp(knee, 1 - far);
    pose.reach("Right", wrist, right.clone().multiplyScalar(0.6).setY(-0.8).normalize(), 1);
    const fingers = right.clone().multiplyScalar(-0.75).addScaledVector(ahead, 0.35 - far * 0.35).setY(0.35 * far);
    const palm = ahead.clone().multiplyScalar(-far).setY(far - 1).addScaledVector(right, -0.2);
    pose.aimHand("Right", { fingers: fingers.normalize(), palm: palm.normalize() }, 1);
    pose.curlFingers("Right", 0.8, 1);
    root.updateMatrixWorld(true);
    const first = pose.worldPosition("RightHandIndex2", new THREE.Vector3());
    const last = pose.worldPosition("RightHandRing2", new THREE.Vector3());
    const { palm: inside } = pose.handAxes("Right");
    const across = first.clone().sub(last).normalize();
    this.mic.root.position.copy(first).lerp(last, 0.5).addScaledVector(inside, 0.014);
    this.mic.root.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), across);
  }
}
