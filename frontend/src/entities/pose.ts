import * as THREE from "three";

export type Side = "Left" | "Right";

/** Bone names in every character file start with this. */
export const BONE = "mixamorig";
const FINGERS = ["Index", "Middle", "Ring", "Pinky"];
/** The last part of the thumb, compared with the part before it. */
const THUMB_END = 0.75;

const v = Array.from({ length: 8 }, () => new THREE.Vector3());
const q = Array.from({ length: 4 }, () => new THREE.Quaternion());

/** Turns a bone by a rotation given in world space. */
export function rotateWorld(bone: THREE.Object3D, turn: THREE.Quaternion): void {
  const world = bone.getWorldQuaternion(q[2]);
  const parent = bone.parent!.getWorldQuaternion(q[3]);
  bone.quaternion.copy(parent.invert().multiply(turn).multiply(world));
  bone.updateMatrixWorld(true);
}

/** Swings a bone so that the point `end` moves onto the line to `target`. */
function swing(
  bone: THREE.Object3D,
  end: THREE.Vector3,
  target: THREE.Vector3,
): void {
  const from = bone.getWorldPosition(v[0]);
  const a = v[1].subVectors(end, from).normalize();
  const b = v[2].subVectors(target, from).normalize();
  rotateWorld(bone, q[0].setFromUnitVectors(a, b));
}

/** Directions of an open hand in world space. */
export interface HandAxes {
  /** Wrist to finger tips. */
  fingers: THREE.Vector3;
  /** Out of the palm. */
  palm: THREE.Vector3;
}

/**
 * Small corrections on top of an animation:
 * put a hand somewhere, look at someone, close a fist.
 */
export class Pose {
  private readonly bones = new Map<string, THREE.Object3D>();
  /** How the animation alone has every bone, without the corrections. */
  private readonly animated = new Map<THREE.Object3D, THREE.Quaternion>();

  constructor(model: THREE.Object3D) {
    model.traverse((o) => {
      if (o.name.startsWith(BONE)) this.bones.set(o.name.slice(9), o);
    });
  }

  bone(name: string): THREE.Object3D {
    const b = this.bones.get(name);
    if (!b) throw new Error(`Bone ${name} not found`);
    return b;
  }

  worldPosition(name: string, out = new THREE.Vector3()): THREE.Vector3 {
    return this.bone(name).getWorldPosition(out);
  }

  handAxes(side: Side): HandAxes {
    const wrist = this.worldPosition(`${side}Hand`);
    const fingers = this.worldPosition(`${side}HandMiddle1`)
      .sub(wrist)
      .normalize();
    const across = this.worldPosition(`${side}HandIndex1`)
      .sub(this.worldPosition(`${side}HandPinky1`))
      .normalize();
    const palm = new THREE.Vector3().crossVectors(across, fingers).normalize();
    if (side === "Left") palm.negate();
    return { fingers, palm };
  }

  /**
   * Bends shoulder and elbow so the wrist reaches a world point.
   * elbow = the side the elbow points to. weight 0..1 blends with the animation.
   */
  reach(
    side: Side,
    target: THREE.Vector3,
    elbow: THREE.Vector3,
    weight: number,
  ): void {
    this.bend(
      [`${side}Arm`, `${side}ForeArm`, `${side}Hand`],
      target,
      elbow,
      weight,
    );
  }

  /** Bends hip and knee so the ankle reaches a world point. */
  step(
    side: Side,
    target: THREE.Vector3,
    knee: THREE.Vector3,
    weight: number,
  ): void {
    this.bend(
      [`${side}UpLeg`, `${side}Leg`, `${side}Foot`],
      target,
      knee,
      weight,
    );
  }

  /** Turns a foot so that its toes point this way (world); the sole follows. */
  aimFoot(side: Side, toes: THREE.Vector3, weight: number): void {
    if (weight <= 0) return;
    const foot = this.bone(`${side}Foot`);
    const now = this.worldPosition(`${side}ToeBase`)
      .sub(foot.getWorldPosition(v[0]))
      .normalize();
    const turn = new THREE.Quaternion().setFromUnitVectors(now, toes.clone().normalize());
    rotateWorld(foot, new THREE.Quaternion().slerp(turn, weight));
  }

  /** Raises a foot by bending the knee a little more; the sole keeps its angle. */
  lift(side: Side, metres: number): void {
    if (Math.abs(metres) < 0.004) return;
    const foot = this.bone(`${side}Foot`);
    const sole = foot.getWorldQuaternion(new THREE.Quaternion());
    const hip = this.worldPosition(`${side}UpLeg`);
    const ankle = this.worldPosition(`${side}Foot`);
    // the knee goes on pointing where it points now
    const knee = this.worldPosition(`${side}Leg`)
      .sub(hip)
      .normalize()
      .add(
        v[7]
          .set(0, 0, 0.12)
          .applyQuaternion(this.bone("Hips").getWorldQuaternion(q[1])),
      );
    ankle.y += metres;
    this.step(side, ankle, knee, 1);
    const now = foot.getWorldQuaternion(new THREE.Quaternion());
    rotateWorld(foot, sole.multiply(now.invert()));
  }

  /** Moves the end of an arm or leg to a point by bending its two joints. */
  private bend(
    limb: [string, string, string],
    target: THREE.Vector3,
    towards: THREE.Vector3,
    weight: number,
  ): void {
    if (weight <= 0) return;
    const [arm, fore, hand] = limb.map((name) => this.bone(name));
    const wrist = hand.getWorldPosition(new THREE.Vector3());
    const goal = wrist.lerp(target, weight);
    const shoulder = arm.getWorldPosition(new THREE.Vector3());
    const joint = fore.getWorldPosition(new THREE.Vector3());
    const upper = shoulder.distanceTo(joint);
    const lower = joint.distanceTo(hand.getWorldPosition(v[3]));
    const line = goal.clone().sub(shoulder);
    const length = Math.min(line.length(), (upper + lower) * 0.995);
    line.normalize();
    goal.copy(shoulder).addScaledVector(line, length);
    const cos =
      (upper * upper + length * length - lower * lower) / (2 * upper * length);
    const angle = Math.acos(THREE.MathUtils.clamp(cos, -1, 1));
    // keep the joint near where the animation has it, pulled to the wanted side
    const side = joint.clone().sub(shoulder).normalize().lerp(towards, weight);
    side.addScaledVector(line, -side.dot(line)).normalize();
    const bent = shoulder
      .clone()
      .addScaledVector(line, Math.cos(angle) * upper)
      .addScaledVector(side, Math.sin(angle) * upper);
    swing(arm, joint, bent);
    swing(fore, hand.getWorldPosition(new THREE.Vector3()), goal);
  }

  /** Turns the hand so fingers and palm point in the given world directions. */
  aimHand(side: Side, want: HandAxes, weight: number): void {
    if (weight <= 0) return;
    const now = this.handAxes(side);
    const basis = (a: HandAxes) => {
      const x = a.fingers.clone().normalize();
      const y = a.palm.clone().addScaledVector(x, -a.palm.dot(x)).normalize();
      return new THREE.Quaternion().setFromRotationMatrix(
        new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y)),
      );
    };
    const turn = basis(want).multiply(basis(now).invert());
    rotateWorld(
      this.bone(`${side}Hand`),
      new THREE.Quaternion().slerp(turn, weight),
    );
  }

  /** Sets how closed the fingers are: 0 = straight, 1 = fist. */
  curlFingers(side: Side, amount: number, weight = 1): void {
    if (weight <= 0) return;
    const { fingers, palm } = this.handAxes(side);
    const axis = new THREE.Vector3().crossVectors(fingers, palm).normalize();
    const handQ = this.bone(`${side}Hand`).getWorldQuaternion(
      new THREE.Quaternion(),
    );
    // the bend axis seen from inside the hand bone, the same for every finger
    const local = axis.applyQuaternion(handQ.invert());
    const bend = [1.35, 1.6, 1.0];
    for (const f of FINGERS) {
      for (let i = 1; i <= 3; i++) {
        const b = this.bone(`${side}Hand${f}${i}`);
        const rest = b.userData.restQ as THREE.Quaternion;
        q[0].setFromAxisAngle(local, bend[i - 1] * amount);
        b.quaternion.slerp(q[1].copy(q[0]).multiply(rest), weight);
      }
    }
    this.bone(`${side}Hand`).updateMatrixWorld(true);
  }

  /** Bends the thumb so that its tip comes to a world point. */
  bendThumb(side: Side, target: THREE.Vector3, weight: number): void {
    if (weight <= 0) return;
    const [root, middle, last] = [1, 2, 3].map((i) => this.bone(`${side}HandThumb${i}`));
    const joints = [root, middle, last];
    const rest = joints.map((b) => b.quaternion.copy(b.userData.restQ as THREE.Quaternion).clone());
    this.bone(`${side}Hand`).updateMatrixWorld(true);
    const at = (b: THREE.Object3D) => b.getWorldPosition(new THREE.Vector3());
    const [start, knuckle, end] = joints.map(at);
    // the last bone has no end of its own: it goes on as the one before it
    const tip = last.worldToLocal(end.clone().addScaledVector(end.clone().sub(knuckle), THUMB_END));
    const upper = start.distanceTo(knuckle);
    const lower = knuckle.distanceTo(last.localToWorld(tip.clone()));
    const line = target.clone().sub(start);
    const length = Math.min(line.length(), (upper + lower) * 0.995);
    line.normalize();
    const cos = (upper * upper + length * length - lower * lower) / (2 * upper * length);
    const angle = Math.acos(THREE.MathUtils.clamp(cos, -1, 1));
    // the knuckle stands out on the side of the palm, over what he holds
    const up = this.handAxes(side).palm;
    up.addScaledVector(line, -up.dot(line)).normalize();
    const bent = start
      .clone()
      .addScaledVector(line, Math.cos(angle) * upper)
      .addScaledVector(up, Math.sin(angle) * upper);
    swing(root, knuckle, bent);
    swing(middle, last.localToWorld(tip.clone()), target);
    joints.forEach((b, i) => b.quaternion.slerpQuaternions(rest[i], b.quaternion.clone(), weight));
    this.bone(`${side}Hand`).updateMatrixWorld(true);
  }

  /** One finger of a closed hand is a little straighter than the others: 1 = quite straight. */
  openFinger(side: Side, finger: (typeof FINGERS)[number], share: number): void {
    for (let i = 1; i <= 3; i++) {
      const b = this.bone(`${side}Hand${finger}${i}`);
      b.quaternion.slerp(b.userData.restQ as THREE.Quaternion, share);
    }
    this.bone(`${side}Hand`).updateMatrixWorld(true);
  }

  /** A fist with the first finger stretched out. */
  pointFinger(side: Side, weight = 1): void {
    this.curlFingers(side, 0.95, weight);
    for (let i = 1; i <= 3; i++) {
      const b = this.bone(`${side}HandIndex${i}`);
      b.quaternion.slerp(b.userData.restQ as THREE.Quaternion, weight);
    }
  }

  /**
   * Takes the corrections off again. The mixer only writes bones that the
   * animation moved, so on the others a correction would be added twice.
   */
  undo(): void {
    for (const [bone, turn] of this.animated) bone.quaternion.copy(turn);
  }

  /** Call right after the animation has moved the bones. */
  rememberAnimated(): void {
    for (const bone of this.bones.values()) {
      const turn = this.animated.get(bone);
      if (turn) turn.copy(bone.quaternion);
      else this.animated.set(bone, bone.quaternion.clone());
    }
  }

  /** Call once while the model is in its rest pose. */
  rememberRest(): void {
    for (const b of this.bones.values())
      b.userData.restQ = b.quaternion.clone();
  }

  /** Bends the upper body forward, in radians. */
  bow(angle: number): void {
    this.bendForward(["Spine", "Spine1", "Spine2"], angle);
  }

  /** The same for the head alone. */
  nod(angle: number): void {
    this.bendForward(["Neck", "Head"], angle);
  }

  private bendForward(names: string[], angle: number): void {
    this.turnBones(names, new THREE.Vector3(1, 0, 0), angle);
  }

  /** Turns the upper body to its left, in radians. */
  twist(angle: number): void {
    this.turnBones(["Spine", "Spine1", "Spine2"], new THREE.Vector3(0, 1, 0), angle);
  }

  /** Turns the head alone to its left. */
  turnHead(angle: number): void {
    this.turnBones(["Neck", "Head"], new THREE.Vector3(0, 1, 0), angle);
  }

  /** The head leans towards the right shoulder. */
  tilt(angle: number): void {
    this.turnBones(["Neck", "Head"], new THREE.Vector3(0, 0, 1), angle);
  }

  /** Shares a turn between some bones; axis as the hips see it. */
  private turnBones(names: string[], axis: THREE.Vector3, angle: number): void {
    axis.applyQuaternion(this.bone("Hips").getWorldQuaternion(q[1]));
    const part = new THREE.Quaternion().setFromAxisAngle(axis, angle / names.length);
    for (const name of names) rotateWorld(this.bone(name), part);
  }

  /** Somebody who lies turns only his head to a point; most = radians. */
  lookLying(target: THREE.Vector3, weight: number, most = 0.95): void {
    if (weight <= 0) return;
    const head = this.bone("Head");
    const want = v[5].subVectors(target, head.getWorldPosition(v[4])).normalize();
    const front = v[6].set(0, 0, 1).applyQuaternion(head.getWorldQuaternion(q[1]));
    const turn = new THREE.Quaternion().setFromUnitVectors(front, want);
    const share = weight * Math.min(1, most / Math.max(0.01, front.angleTo(want)));
    rotateWorld(this.bone("Neck"), new THREE.Quaternion().slerp(turn, share * 0.4));
    rotateWorld(head, new THREE.Quaternion().slerp(turn, share * 0.6));
  }

  /** Turns neck and head towards a point, never further than a real neck can. */
  lookAt(target: THREE.Vector3, bodyYaw: number, weight: number): void {
    if (weight <= 0) return;
    const head = this.bone("Head");
    const eye = head.getWorldPosition(v[4]);
    eye.y += 0.08;
    const d = v[5].subVectors(target, eye);
    const yawTo = Math.atan2(d.x, d.z);
    let yaw = Math.atan2(Math.sin(yawTo - bodyYaw), Math.cos(yawTo - bodyYaw));
    yaw = THREE.MathUtils.clamp(yaw, -1.15, 1.15);
    const pitch = THREE.MathUtils.clamp(
      Math.atan2(d.y, Math.hypot(d.x, d.z)),
      -0.5,
      0.5,
    );
    // where the face points now: +Z of the head bone in the rest pose
    const f = v[6].set(0, 0, 1).applyQuaternion(head.getWorldQuaternion(q[1]));
    const a = bodyYaw + yaw;
    const want = v[7].set(
      Math.sin(a) * Math.cos(pitch),
      Math.sin(pitch),
      Math.cos(a) * Math.cos(pitch),
    );
    const turn = new THREE.Quaternion().setFromUnitVectors(f, want);
    const part = new THREE.Quaternion().slerp(turn, weight * 0.4);
    rotateWorld(this.bone("Neck"), part);
    rotateWorld(head, new THREE.Quaternion().slerp(turn, weight * 0.6));
  }
}
