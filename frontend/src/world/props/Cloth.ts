import * as THREE from "three";
import { sunThrough } from "../sunThrough";
import { windAt } from "../wind";

/** The cloth is worked out this often in a second, however quickly pictures come. */
const STEP = 1 / 60;
/** After a slow picture it does not make up for more than this. */
const MOST = 3;
/** The threads are pulled back to their length so often in every step. */
const PULLS = 5;
const GRAVITY = 9.8;
/** Wind of the strength 1 in metres per second, and how much of its push thin cloth takes. */
const BREEZE = 5.2;
const CATCH = 1.9;
/** Speed that is left after one step: the air brakes it. */
const LOSES = 0.985;
/** A body in its way is as thick as this, as a radius. */
const BODY = 0.27;

/** Somebody who walks into it: his feet and his height. */
export interface Walker {
  at: THREE.Vector3;
  high: number;
}

export interface ClothPlan {
  /** Points across and down. */
  across: number;
  down: number;
  /** Where the point hangs at the beginning: u to the right and v downwards, 0..1. */
  place(u: number, v: number, to: THREE.Vector3): void;
  /** These points are held: pegs on a line, or the edge at a pole. */
  held(i: number, k: number): boolean;
  /** 1 = a thin saree, 2 = a thick towel, which moves less. */
  heavy?: number;
}

/** Two points and the length of the thread between them. */
type Thread = [a: number, b: number, long: number];

/**
 * A piece of real cloth: a net of points, held together by threads. Wind pushes it wherever its
 * surface stands against it, its weight pulls it down, and whoever walks through pushes it aside.
 */
export class Cloth {
  readonly mesh: THREE.Mesh;
  private readonly plan: ClothPlan;
  private readonly at: Float32Array;
  private readonly before: Float32Array;
  private readonly normals: Float32Array;
  private readonly free: boolean[] = [];
  private readonly threads: Thread[] = [];
  private readonly middle = new THREE.Vector3();
  private readonly push = new THREE.Vector2();
  private left = 0;
  private time: number;

  constructor(plan: ClothPlan, material: THREE.Material) {
    this.plan = plan;
    const { across, down } = plan;
    const count = across * down;
    this.at = new Float32Array(count * 3);
    this.normals = new Float32Array(count * 3);
    const uv = new Float32Array(count * 2);
    const p = new THREE.Vector3();
    for (let k = 0; k < down; k++)
      for (let i = 0; i < across; i++) {
        const n = k * across + i;
        const [u, v] = [i / (across - 1), k / (down - 1)];
        plan.place(u, v, p);
        p.toArray(this.at, n * 3);
        uv.set([u, 1 - v], n * 2);
        this.middle.addScaledVector(p, 1 / count);
        this.free.push(!plan.held(i, k));
      }
    this.before = this.at.slice();
    this.time = this.middle.x + this.middle.z;
    this.knit();
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(this.at, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute("normal", new THREE.BufferAttribute(this.normals, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    const index: number[] = [];
    for (let k = 0; k < down - 1; k++)
      for (let i = 0; i < across - 1; i++) {
        const a = k * across + i;
        index.push(a, a + across, a + 1, a + 1, a + across, a + across + 1);
      }
    g.setIndex(index);
    this.shape();
    g.computeBoundingSphere();
    // it never swings out farther than this
    g.boundingSphere!.radius *= 1.5;
    this.mesh = new THREE.Mesh(g, material);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
  }

  /** Where it hangs. */
  get place(): THREE.Vector3 {
    return this.middle;
  }

  private knit(): void {
    const { across, down } = this.plan;
    const tie = (a: number, b: number) => {
      const d = [0, 1, 2].map((k) => this.at[a * 3 + k] - this.at[b * 3 + k]);
      this.threads.push([a, b, Math.hypot(...d)]);
    };
    for (let k = 0; k < down; k++)
      for (let i = 0; i < across; i++) {
        const n = k * across + i;
        if (i + 1 < across) tie(n, n + 1);
        if (k + 1 < down) tie(n, n + across);
        // aslant, so that it does not fold up like a net
        if (i + 1 < across && k + 1 < down) {
          tie(n, n + across + 1);
          tie(n + 1, n + across);
        }
        // over two points, so that it makes no sharp creases
        if (k + 2 < down) tie(n, n + across * 2);
      }
  }

  update(dt: number, walkers: readonly Walker[]): void {
    this.left = Math.min(this.left + dt, STEP * MOST);
    if (this.left < STEP) return;
    while (this.left >= STEP) {
      this.left -= STEP;
      this.time += STEP;
      this.move(walkers);
    }
    this.shape();
    const { position, normal } = this.mesh.geometry.attributes;
    position.needsUpdate = normal.needsUpdate = true;
  }

  private move(walkers: readonly Walker[]): void {
    const { at, before, normals, free, threads, time } = this;
    windAt(this.middle.x, this.middle.z, this.push).multiplyScalar(BREEZE);
    const caught = CATCH / (this.plan.heavy ?? 1);
    for (let n = 0; n < free.length; n++) {
      if (!free[n]) continue;
      const i = n * 3;
      // small whirls run along the cloth
      const whirl = 1 + 0.55 * Math.sin(time * 5.1 + at[i] * 2.3 + at[i + 1] * 3.1) * Math.sin(time * 3.3 + at[i + 2] * 2.9);
      const [nx, ny, nz] = [normals[i], normals[i + 1], normals[i + 2]];
      const vx = (at[i] - before[i]) / STEP;
      const vy = (at[i + 1] - before[i + 1]) / STEP;
      const vz = (at[i + 2] - before[i + 2]) / STEP;
      const against = (this.push.x * whirl - vx) * nx + (0.5 * whirl - vy) * ny + (this.push.y * whirl - vz) * nz;
      const force = against * caught;
      this.glide(i, force * nx);
      this.glide(i + 1, force * ny - GRAVITY);
      this.glide(i + 2, force * nz);
    }
    for (let pull = 0; pull < PULLS; pull++) {
      for (const [a, b, long] of threads) this.tighten(a, b, long);
      for (const walker of walkers) this.giveWay(walker);
    }
  }

  /** One number of a point goes on as it did, and a little quicker. */
  private glide(i: number, gains: number): void {
    const now = this.at[i];
    this.at[i] += (now - this.before[i]) * LOSES + gains * STEP * STEP;
    this.before[i] = now;
  }

  private tighten(a: number, b: number, long: number): void {
    const { at, free } = this;
    const [i, j] = [a * 3, b * 3];
    const [x, y, z] = [at[j] - at[i], at[j + 1] - at[i + 1], at[j + 2] - at[i + 2]];
    const now = Math.sqrt(x * x + y * y + z * z);
    if (now < 1e-6) return;
    const share = (now - long) / now / (free[a] && free[b] ? 2 : 1);
    if (free[a]) {
      at[i] += x * share;
      at[i + 1] += y * share;
      at[i + 2] += z * share;
    }
    if (free[b]) {
      at[j] -= x * share;
      at[j + 1] -= y * share;
      at[j + 2] -= z * share;
    }
  }

  /** Nobody goes through it: it slides round him. */
  private giveWay({ at: foot, high }: Walker): void {
    const { at, free } = this;
    for (let n = 0; n < free.length; n++) {
      const i = n * 3;
      if (!free[n] || at[i + 1] > foot.y + high + 0.1) continue;
      const [x, z] = [at[i] - foot.x, at[i + 2] - foot.z];
      const far = Math.hypot(x, z);
      if (far >= BODY || far < 1e-5) continue;
      at[i] = foot.x + (x / far) * BODY;
      at[i + 2] = foot.z + (z / far) * BODY;
    }
  }

  /** Which way every point of the surface looks. */
  private shape(): void {
    const { at, normals } = this;
    const { across, down } = this.plan;
    for (let k = 0; k < down; k++)
      for (let i = 0; i < across; i++) {
        const l = (k * across + Math.max(0, i - 1)) * 3;
        const r = (k * across + Math.min(across - 1, i + 1)) * 3;
        const u = (Math.max(0, k - 1) * across + i) * 3;
        const d = (Math.min(down - 1, k + 1) * across + i) * 3;
        const [ax, ay, az] = [at[r] - at[l], at[r + 1] - at[l + 1], at[r + 2] - at[l + 2]];
        const [bx, by, bz] = [at[u] - at[d], at[u + 1] - at[d + 1], at[u + 2] - at[d + 2]];
        const [x, y, z] = [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
        const long = Math.sqrt(x * x + y * y + z * z) || 1;
        normals.set([x / long, y / long, z / long], (k * across + i) * 3);
      }
  }

  dispose(): void {
    this.mesh.geometry.dispose();
  }
}

/** Thin cotton: the sun shines through it a little. */
export function cotton(map: THREE.Texture, thin = 0.5): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({ map, roughness: 0.92, side: THREE.DoubleSide });
  material.onBeforeCompile = (shader) => sunThrough(shader, thin, [1, 1, 1]);
  material.customProgramCacheKey = () => `cotton${thin}`;
  return material;
}
