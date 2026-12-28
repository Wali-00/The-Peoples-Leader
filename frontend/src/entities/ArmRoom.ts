import * as THREE from "three";
import { BONE, type Pose, type Side, rotateWorld } from "./pose";

/** Clothes and trousers that an arm must not go into. */
const CLOTH = /^(Shirt|PanjabiHem|Hem|Lungi|Pants|Trousers|Tee|Sando)/;
/** The parts of the body that have a surface; an arm is kept out of each of them. */
const PARTS = ["Hips", "Spine", "Spine1", "Spine2", "LeftUpLeg", "RightUpLeg"];
/** The surface of a part is stored in rings of this height (metres), each with some directions. */
const RING = 0.04;
const AROUND = 16;
/** Above and below its last ring a part does not end suddenly. */
const FADE = 1.5;
/** From this share on a point of the cloth belongs to a part. */
const SHARE = 0.28;
/** Points of one mesh that are looked at; more would not change the form. */
const ENOUGH = 2600;
/** Rounds of pushing: what leaves the belly may get into the thigh. */
const ROUNDS = 3;
/** Metres that are not worth a correction. */
const FINE = 0.002;
/** An arm never swings further than this (radians): bent double, his hands lie in his lap. */
const MOST = 0.5;
/** How fast it swings; at once would look like a twitch. */
const HASTE = 13;

/** Points along an arm: between which bones, how far, and how thick he is there. */
const POINTS: { from: string; to: string; at: number; thick: number }[] = [
  { from: "Arm", to: "ForeArm", at: 0.8, thick: 0.046 },
  { from: "ForeArm", to: "Hand", at: 0.05, thick: 0.046 },
  { from: "ForeArm", to: "Hand", at: 0.5, thick: 0.042 },
  { from: "ForeArm", to: "Hand", at: 0.98, thick: 0.034 },
  { from: "Hand", to: "HandMiddle1", at: 0.55, thick: 0.036 },
  { from: "Hand", to: "HandMiddle1", at: 1, thick: 0.032 },
  { from: "HandMiddle1", to: "HandMiddle3", at: 1, thick: 0.026 },
  { from: "HandIndex1", to: "HandIndex3", at: 1.3, thick: 0.02 },
  { from: "HandThumb1", to: "HandThumb3", at: 1.2, thick: 0.02 },
];

/** How far the cloth is from the bone, in the units of the model. */
interface Surface {
  bone: string;
  low: number;
  rings: Float32Array[];
}
/** A surface on somebody's bone; `into` leads from the world to that bone. */
interface Worn extends Surface {
  body: THREE.Object3D;
  into: THREE.Matrix4;
}

/** The form of the clothes is the same for everybody with the same model. */
const known = new Map<string, Surface[]>();
const numbers = new WeakMap<object, number>();
let last = 0;

function numberOf(thing: object): number {
  if (!numbers.has(thing)) numbers.set(thing, ++last);
  return numbers.get(thing)!;
}

const [a, b, p, way, turned, start] = Array.from({ length: 6 }, () => new THREE.Vector3());
const [turn, was, want] = Array.from({ length: 3 }, () => new THREE.Quaternion());
const NONE = new THREE.Quaternion();

/**
 * The animations were made for a slim figure without clothes, so arms and hands sink into a
 * wide panjabi. This keeps them outside: where an arm is too deep, the whole arm swings away
 * from the body, just as far as it has to.
 */
export class ArmRoom {
  private readonly pose: Pose;
  private readonly model: THREE.Object3D;
  private surfaces: Worn[] = [];
  private fits = false;
  /** Metres of one unit of the model. */
  private unit = 1;
  /** How far each arm is swung out now, seen from the shoulder. */
  private readonly swung = { Left: new THREE.Quaternion(), Right: new THREE.Quaternion() };

  constructor(model: THREE.Object3D, pose: Pose) {
    this.model = model;
    this.pose = pose;
  }

  /** He has put on something else. */
  dressed(): void {
    this.fits = false;
  }

  /** Measures the clothes that he wears now. */
  private measure(): void {
    this.fits = true;
    const clothes: THREE.SkinnedMesh[] = [];
    this.model.traverse((o) => {
      const mesh = o as THREE.SkinnedMesh;
      if (mesh.isSkinnedMesh && mesh.visible && CLOTH.test(mesh.name)) clothes.push(mesh);
    });
    this.unit = this.pose.bone("Hips").getWorldScale(a).y;
    const key = clothes.map(({ geometry }) => numberOf(geometry.attributes.position)).join();
    let surfaces = known.get(key);
    if (!surfaces) known.set(key, (surfaces = PARTS.map((bone) => this.form(bone, clothes))));
    this.surfaces = surfaces
      .filter(({ rings }) => rings.length > 0)
      .map((s) => ({ ...s, body: this.pose.bone(s.bone), into: new THREE.Matrix4() }));
  }

  private form(bone: string, clothes: THREE.SkinnedMesh[]): Surface {
    const ring = RING / this.unit;
    const points: { h: number; r: number; k: number }[] = [];
    for (const mesh of clothes) {
      const { skinIndex, skinWeight, position } = mesh.geometry.attributes;
      const { bones, boneInverses } = mesh.skeleton;
      const mine = bones.findIndex(({ name }) => name === BONE + bone);
      const arm = bones.map(({ name }) => /Arm|Hand|Shoulder/.test(name));
      if (mine < 0) continue;
      const into = boneInverses[mine].clone().multiply(mesh.bindMatrix);
      const step = Math.max(1, Math.floor(position.count / ENOUGH));
      for (let i = 0; i < position.count; i += step) {
        let [share, arms] = [0, 0];
        for (let k = 0; k < 4; k++) {
          const which = skinIndex.getComponent(i, k);
          if (which === mine) share += skinWeight.getComponent(i, k);
          if (arm[which]) arms += skinWeight.getComponent(i, k);
        }
        if (share < SHARE || arms > 0.15) continue;
        p.fromBufferAttribute(position, i).applyMatrix4(into);
        points.push({ h: p.y / ring, r: Math.hypot(p.x, p.z), k: direction(p.x, p.z) });
      }
    }
    const low = Math.floor(points.reduce((least, { h }) => Math.min(least, h), Infinity));
    const rings: Float32Array[] = [];
    for (const { h, r, k } of points) {
      const row = (rings[Math.floor(h) - low] ??= new Float32Array(AROUND));
      const at = Math.floor(k) % AROUND;
      row[at] = Math.max(row[at], r);
    }
    for (let i = 0; i < rings.length; i++) rings[i] = closed(rings[i] ?? rings[i - 1].slice());
    return { bone, low, rings };
  }

  /**
   * The last thing before a picture is drawn, `dt` seconds after the one before.
   * roughly = the arms only stay swung out as they were; far away nobody sees the difference.
   */
  clear(dt: number, roughly = false): void {
    if (roughly) {
      for (const side of ["Left", "Right"] as const)
        this.pose.bone(`${side}Arm`).quaternion.premultiply(this.swung[side]);
      return;
    }
    if (!this.fits) this.measure();
    this.model.updateWorldMatrix(true, true);
    for (const { body, into } of this.surfaces) into.copy(body.matrixWorld).invert();
    for (const side of ["Left", "Right"] as const) {
      const arm = this.pose.bone(`${side}Arm`);
      was.copy(arm.quaternion);
      for (let round = 0; round < ROUNDS; round++) if (!this.push(side)) break;
      want.copy(arm.quaternion).multiply(turn.copy(was).invert());
      const angle = NONE.angleTo(want);
      if (angle > MOST) want.slerpQuaternions(NONE, turn.copy(want), MOST / angle);
      const swung = this.swung[side].slerp(want, 1 - Math.exp(-HASTE * dt));
      if (angle < 1e-4 && NONE.angleTo(swung) < 1e-3) continue;
      arm.quaternion.multiplyQuaternions(swung, was);
      arm.updateMatrixWorld(true);
    }
  }

  /** Swings one arm out by its deepest point. Returns false if it was free already. */
  private push(side: Side): boolean {
    const { pose } = this;
    let most = FINE;
    for (const { from, to, at, thick } of POINTS) {
      pose.worldPosition(side + from, a);
      pose.worldPosition(side + to, b);
      a.lerp(b, at);
      const deep = this.depth(a, thick, p);
      if (deep <= most) continue;
      most = deep;
      start.copy(a);
      way.copy(p);
    }
    if (most === FINE) return false;
    const arm = pose.bone(`${side}Arm`);
    arm.getWorldPosition(b);
    start.sub(b);
    turned.copy(start).addScaledVector(way, most);
    turn.setFromUnitVectors(start.normalize(), turned.normalize());
    rotateWorld(arm, turn);
    return true;
  }

  /** How deep a ball lies in the clothes; out = the shortest way out (length 1). */
  private depth(at: THREE.Vector3, thick: number, out: THREE.Vector3): number {
    let most = 0;
    const ring = RING / this.unit;
    for (const { body, into, low, rings } of this.surfaces) {
      const local = turned.copy(at).applyMatrix4(into);
      const h = local.y / ring - low - 0.5;
      const beyond = Math.max(-h, h - (rings.length - 1), 0);
      if (beyond >= FADE) continue;
      const far = Math.hypot(local.x, local.z);
      const row = THREE.MathUtils.clamp(h, 0, rings.length - 1);
      const lower = Math.floor(row);
      const upper = Math.min(lower + 1, rings.length - 1);
      const k = direction(local.x, local.z) - 0.5 + AROUND;
      const cloth = THREE.MathUtils.lerp(around(rings[lower], k), around(rings[upper], k), row - lower);
      const deep = (cloth - far) * this.unit + thick;
      if (cloth === 0 || deep * (1 - beyond / FADE) <= most || far < 1e-6) continue;
      most = deep * (1 - beyond / FADE);
      out.set(local.x / far, 0, local.z / far).transformDirection(body.matrixWorld);
    }
    return most;
  }
}

/** The direction round a bone, from 0 to AROUND. */
function direction(x: number, z: number): number {
  return ((Math.atan2(z, x) / (2 * Math.PI) + 1) % 1) * AROUND;
}

function around(ring: Float32Array, k: number): number {
  const i = Math.floor(k);
  return THREE.MathUtils.lerp(ring[i % AROUND], ring[(i + 1) % AROUND], k - i);
}

/** Where no point of the cloth was found, its neighbours tell how far away it is. */
function closed(ring: Float32Array): Float32Array {
  const known = [...ring.keys()].filter((k) => ring[k] > 0);
  if (known.length === 0) return ring;
  return ring.map((r, k) => {
    if (r > 0) return r;
    const off = (n: number) => Math.min((n - k + AROUND) % AROUND, (k - n + AROUND) % AROUND);
    const nearest = known.reduce((best, n) => (off(n) < off(best) ? n : best));
    return off(nearest) <= 2 ? ring[nearest] : 0;
  });
}
