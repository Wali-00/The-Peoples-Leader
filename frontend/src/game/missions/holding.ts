import * as THREE from "three";
import type { Character } from "../../entities/Character";
import type { Side } from "../../entities/pose";
import { elbowOut } from "./body";

/** A sheet that somebody holds between his fingers and his thumb. */
export interface Edge {
  /** The middle of the edge that is in the hand. */
  at: THREE.Vector3;
  /** From this edge into the sheet. */
  into: THREE.Vector3;
  /** Out of the side where the thumb lies. */
  front: THREE.Vector3;
}

/** The fingers lie nearly straight under the sheet. */
const CURL = 0.13;
/** From the bones of a finger to its skin, and the end of a finger beyond its last joint. */
const FLESH = 0.0105;
const TIP = 0.02;
/** The hand is thicker where the fingers begin. */
const BALL = 0.004;
/** The edge lies between the second joints of the fingers (0) and the first ones (1). */
const DEEP = 0.4;
/** The thumb presses on the sheet so far from its edge; it is thicker than a finger. */
const THUMB = { in: 0.028, flesh: 0.0105 };
const FINGERS = ["Index", "Middle", "Ring", "Pinky"];

/** Turns that bring one pair of directions onto another one. */
const basis = new THREE.Matrix4();
function frame(into: THREE.Vector3, front: THREE.Vector3): THREE.Quaternion {
  const x = into.clone().normalize();
  const y = front.clone().addScaledVector(x, -front.dot(x)).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(
    basis.makeBasis(x, y, x.clone().cross(y)),
  );
}

/** How a sheet with this edge is turned: +X into it, +Y its front. */
export const turnOf = ({ into, front }: Edge): THREE.Quaternion => frame(into, front);

/**
 * Where a sheet lies on the fingers of an open hand. It rests on the skin of the finger
 * that stands out most, so no finger goes through it.
 */
function onFingers(who: Character, side: Side): Edge {
  const { pose } = who;
  const at = new THREE.Vector3();
  const ends = new THREE.Vector3();
  const points: THREE.Vector3[] = [];
  for (const finger of FINGERS) {
    const [first, second, third] = [1, 2, 3].map((i) =>
      pose.worldPosition(`${side}Hand${finger}${i}`),
    );
    const tip = third.clone().addScaledVector(third.clone().sub(second).normalize(), TIP);
    const start = second.clone().lerp(first, DEEP);
    points.push(start, second, third, tip);
    at.addScaledVector(start, 1 / FINGERS.length);
    ends.addScaledVector(tip, 1 / FINGERS.length);
  }
  const into = ends.sub(at).normalize();
  const { palm } = pose.handAxes(side);
  const front = palm.addScaledVector(into, -palm.dot(into)).normalize();
  const out = Math.max(...points.map((p, i) => p.clone().sub(at).dot(front) + (i % 4 === 0 ? BALL : 0)));
  at.addScaledVector(front, out + FLESH);
  return { at, into, front };
}

/** His thumb comes down on the sheet. thick = metres of what lies on it. */
function press(who: Character, side: Side, edge: Edge, thick: number, weight: number): void {
  const { pose } = who;
  const index = pose.worldPosition(`${side}HandIndex2`).sub(edge.at);
  const across = edge.into.clone().cross(edge.front);
  const target = edge.at
    .clone()
    .addScaledVector(across, index.dot(across) * 0.55)
    .addScaledVector(edge.into, THUMB.in)
    .addScaledVector(edge.front, thick + THUMB.flesh);
  pose.bendThumb(side, target, weight);
}

/** He has a sheet in his hand, wherever that is just now. Gives back where the sheet is. */
export function hold(who: Character, side: Side, thick: number, weight = 1): Edge {
  who.pose.curlFingers(side, CURL, weight);
  const edge = onFingers(who, side);
  press(who, side, edge, thick, weight);
  return edge;
}

/**
 * His hand goes to the edge of a sheet and takes it there. The arm is bent, then measured
 * and corrected, until the sheet lies on his fingers.
 */
export function grasp(
  who: Character,
  side: Side,
  want: Edge,
  elbow: THREE.Vector3,
  weight: number,
  thick: number,
): void {
  if (weight < 0.02) return;
  const { pose } = who;
  const fingers = want.into.clone();
  const palm = want.front.clone();
  const wrist = want.at.clone().addScaledVector(want.into, -0.12);
  const goal = turnOf(want);
  // each round starts from the animation again, only the last one stays
  const arm = ["Arm", "ForeArm", "Hand"].map((name) => pose.bone(side + name));
  const before = arm.map((bone) => bone.quaternion.clone());
  const put = (share: number) => {
    arm.forEach((bone, i) => bone.quaternion.copy(before[i]));
    arm[0].updateMatrixWorld(true);
    pose.reach(side, wrist, elbow, share);
    pose.aimHand(side, { fingers, palm }, share);
  };
  pose.curlFingers(side, CURL, weight);
  for (let round = 0; round < 3; round++) {
    put(1);
    const now = onFingers(who, side);
    wrist.add(want.at).sub(now.at);
    const off = goal.clone().multiply(turnOf(now).invert());
    fingers.applyQuaternion(off);
    palm.applyQuaternion(off);
  }
  put(weight);
  if (weight > 0.6) press(who, side, onFingers(who, side), thick, (weight - 0.6) / 0.4);
}

/** What goes from one hand into another one, and is held at both ends meanwhile. */
export interface Handed {
  /** How high the thumb lies over the side on the fingers. */
  readonly thick: number;
  end(far: boolean): Edge;
  lie(edge: Edge, far: boolean): void;
}

/** One right hand gives a sheet, another one takes it at its other end. */
export class HandOver {
  private readonly thing: Handed;
  /** Where the taker has taken it. */
  private taken: Edge | null = null;

  constructor(thing: Handed) {
    this.thing = thing;
  }

  /** from = the near edge while the giver holds it out. offer, take: how far each hand is, 0..1. */
  update(
    giver: Character,
    taker: Character,
    from: Edge,
    { offer, take }: { offer: number; take: number },
    given: boolean,
  ): void {
    const { thing } = this;
    const { thick } = thing;
    grasp(giver, "Right", from, elbowOut(giver, "Right"), offer, thick);
    if (!given) {
      thing.lie(hold(giver, "Right", thick), false);
      this.taken = thing.end(true);
    }
    this.taken ??= thing.end(true);
    grasp(taker, "Right", this.taken, elbowOut(taker, "Right"), take, thick);
    if (given) thing.lie(hold(taker, "Right", thick), true);
  }
}
