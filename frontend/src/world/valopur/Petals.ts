import * as THREE from "three";
import { seededRandom } from "../layout";
import { sunThrough } from "../sunThrough";
import { windAt } from "../wind";
import type { Crown } from "./Trees";

/** Trees and fields within this distance let go of their petals, in metres. */
const NEAR = 24;
/** The trees near him are looked for again after so many seconds. */
const LOOKS = 0.8;
/** Metres per second that a gust carries them, and how quickly they fall. */
const CARRIES = 2.6;
const FALLS = { petal: 0.62, leaf: 0.95 };
/** Seconds that they lie on the ground. */
const LIES = [7, 16];
/** In a usual gust so many come down in a second from everything near him. */
const RATE = 14;

type Kind = "petal" | "leaf" | "mustard";

/** What the place knows about a point. */
export interface Below {
  ground(x: number, z: number): number;
  /** Height of the water, or null on land. */
  water(x: number, z: number): number | null;
  /** Mustard in flower. */
  mustard(x: number, z: number): boolean;
  roofed(x: number, z: number): boolean;
}

interface Piece {
  kind: Kind;
  at: THREE.Vector3;
  speed: THREE.Vector3;
  turn: THREE.Euler;
  spin: THREE.Vector3;
  size: number;
  /** Seconds it is still there after it has come down; null = it flies. */
  lies: number | null;
  age: number;
}

const COLOURS: Record<Kind, THREE.Color[]> = {
  petal: ["#d8321a", "#e4481f", "#c4251c", "#ee6a2c"].map((c) => new THREE.Color(c)),
  leaf: ["#a98a32", "#8c6a2a", "#7f8f35", "#b39a45"].map((c) => new THREE.Color(c)),
  mustard: ["#f0c81e", "#f6da4c"].map((c) => new THREE.Color(c)),
};
const SIZES: Record<Kind, number> = { petal: 0.05, leaf: 0.085, mustard: 0.022 };

/**
 * Petals of the flame trees, leaves and mustard flowers in the wind. A gust shakes them off;
 * they sail along with it, tumble down, lie on the ground or float on the pond for a while.
 */
export class Petals {
  readonly mesh: THREE.InstancedMesh;
  private readonly sources: Crown[];
  private readonly below: Below;
  private readonly pieces: Piece[] = [];
  private readonly random = seededRandom(515);
  private near: Crown[] = [];
  private most = 0;
  private due = 0;
  private wait = 0;
  /** 0 = nothing falls, 1 = as usual. */
  amount = 1;
  private readonly push = new THREE.Vector2();
  private readonly place = new THREE.Matrix4();
  private readonly turn = new THREE.Quaternion();
  private readonly scale = new THREE.Vector3();

  constructor(sources: Crown[], below: Below, room: number) {
    this.sources = sources;
    this.below = below;
    const material = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
    material.onBeforeCompile = (shader) => sunThrough(shader, 0.7, [1.1, 1, 0.9]);
    material.customProgramCacheKey = () => "petals";
    this.mesh = new THREE.InstancedMesh(petal(), material, room);
    this.mesh.setColorAt(0, new THREE.Color());
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = true;
  }

  /** So many are in the air and on the ground at most. */
  setMost(most: number): void {
    this.most = Math.min(most, this.mesh.instanceMatrix.count);
    this.pieces.length = Math.min(this.pieces.length, this.most);
  }

  update(dt: number, eye: THREE.Vector3): void {
    if (dt <= 0) return;
    this.wait -= dt;
    if (this.wait <= 0) {
      this.wait = LOOKS;
      this.near = this.sources.filter(({ x, z, wide }) => Math.hypot(x - eye.x, z - eye.z) < NEAR + wide);
    }
    const gust = windAt(eye.x, eye.z, this.push).length();
    this.due += dt * RATE * gust * gust * this.amount * (this.most / 180);
    for (; this.due > 1; this.due--) if (this.pieces.length < this.most) this.drop(eye);
    let count = 0;
    for (const piece of this.pieces) {
      this.move(piece, dt, eye);
      if (piece.lies !== null && piece.lies <= 0) continue;
      this.pieces[count++] = piece;
    }
    this.pieces.length = count;
    this.show();
  }

  private pick<T>(list: readonly T[]): T {
    return list[Math.floor(this.random() * list.length)];
  }

  /** One more comes loose, somewhere near him. */
  private drop(eye: THREE.Vector3): void {
    const r = this.random;
    const flowers = this.near.filter(({ blooms }) => blooms);
    let kind: Kind = "leaf";
    const at = new THREE.Vector3();
    // over a field of mustard the wind takes yellow petals with it
    const [fx, fz] = [eye.x + (r() - 0.5) * 24, eye.z + (r() - 0.5) * 24];
    if (r() < 0.55 && this.below.mustard(fx, fz)) {
      kind = "mustard";
      at.set(fx, 0.8 + r() * 0.3, fz);
    } else {
      const blooming = flowers.length > 0 && r() < 0.85;
      if (!blooming && (this.near.length === 0 || r() > 0.3)) return;
      const from = this.pick(blooming ? flowers : this.near);
      if (from.blooms) kind = "petal";
      const [a, far] = [r() * Math.PI * 2, Math.sqrt(r()) * from.wide];
      at.set(from.x + Math.cos(a) * far, from.high * (0.72 + r() * 0.2), from.z + Math.sin(a) * far);
    }
    this.pieces.push({
      kind,
      at,
      speed: new THREE.Vector3(0, kind === "mustard" ? 0.9 : 0, 0),
      turn: new THREE.Euler(r() * 6, r() * 6, r() * 6),
      spin: new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(7),
      size: SIZES[kind] * (0.75 + r() * 0.5),
      lies: null,
      age: r() * 9,
    });
  }

  private move(piece: Piece, dt: number, eye: THREE.Vector3): void {
    const { at, speed, turn, spin, kind } = piece;
    piece.age += dt;
    if (piece.lies !== null) {
      piece.lies -= dt;
      const water = this.below.water(at.x, at.z);
      if (water === null) return;
      // on the pond the wind pushes it along slowly
      windAt(at.x, at.z, this.push);
      at.x += this.push.x * 0.05 * dt;
      at.z += this.push.y * 0.05 * dt;
      return;
    }
    windAt(at.x, at.z, this.push);
    const falls = kind === "leaf" ? FALLS.leaf : FALLS.petal;
    // like a small boat it slides to one side, then to the other
    const slides = Math.sin(piece.age * 3.1) * 0.55;
    const k = 1 - Math.exp(-2.6 * dt);
    speed.x += (this.push.x * CARRIES + slides * Math.cos(piece.age * 0.7) - speed.x) * k;
    speed.z += (this.push.y * CARRIES + slides * Math.sin(piece.age * 0.7) - speed.z) * k;
    speed.y += (-falls * (0.65 + 0.35 * Math.abs(Math.cos(piece.age * 3.1))) - speed.y) * k;
    at.addScaledVector(speed, dt);
    turn.x += spin.x * dt;
    turn.y += spin.y * dt;
    turn.z += spin.z * dt;
    const { x, z } = at;
    if (Math.hypot(x - eye.x, z - eye.z) > NEAR * 1.8 || (at.y < 3.6 && this.below.roofed(x, z))) {
      piece.lies = 0;
      return;
    }
    const floor = this.below.water(x, z) ?? this.below.ground(x, z);
    if (at.y > floor + 0.012) return;
    at.y = floor + 0.012;
    piece.lies = LIES[0] + this.random() * (LIES[1] - LIES[0]);
    turn.set(-0.1 + this.random() * 0.2, turn.y, -0.1 + this.random() * 0.2);
  }

  private show(): void {
    const { mesh, pieces, place, turn, scale } = this;
    pieces.forEach((piece, i) => {
      // it fades by getting smaller
      const left = piece.lies === null ? 1 : Math.min(1, piece.lies);
      place.compose(piece.at, turn.setFromEuler(piece.turn), scale.setScalar(piece.size * left));
      mesh.setMatrixAt(i, place);
      const list = COLOURS[piece.kind];
      mesh.setColorAt(i, list[Math.floor(piece.size * 9973) % list.length]);
    });
    mesh.count = pieces.length;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor!.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.dispose();
  }
}

/** A petal that is hollow like a spoon. Length 1, it lies on the ground. */
function petal(): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(1, 1, 2, 3);
  const at = g.attributes.position;
  for (let i = 0; i < at.count; i++) {
    const [x, y] = [at.getX(i), at.getY(i)];
    const wide = 0.62 * Math.sqrt(Math.max(0.03, 1 - (y * 1.9 - 0.12) ** 2));
    at.setXYZ(i, x * wide, y, (x * x + y * y) * 0.55);
  }
  g.rotateX(-Math.PI / 2);
  g.computeVertexNormals();
  return g;
}
