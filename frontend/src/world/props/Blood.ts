import * as THREE from "three";
import { freeMemory } from "../../engine/freeMemory";
import type { Character } from "../../entities/Character";
import { type StainLook, stained } from "./bloodStain";

/** So many drops at once; the oldest one is used again. */
const DROPS = 700;
const HEAVY = 9.8;
/** The mist of a shot: so many small clouds, and the seconds they stay. */
const MIST = { count: 26, stays: 0.42 };
const [ROUND, RINGS] = [56, 9];
const FRESH = "#5e0606";

/** Where somebody bleeds. */
export interface Hurt {
  bone: string;
  /** From the middle of the bone to the wound, seen from him, in metres. */
  ahead: number;
  up: number;
  right?: number;
  /** The stain on his clothes grows to this many metres, and so many times farther down. */
  stain: number;
  runs: number;
  /** So many times less far it goes up. */
  rises?: number;
}

/** One wound: it bleeds as long as `flow` is above 0 (drops in a second). */
export class Wound {
  flow = 0;
  /** Metres in a second at which the drops leave it. */
  push = 0.5;
  /** The heart beats: the stream comes in waves. */
  beats = false;
  owed = 0;
  readonly look: StainLook;
  private readonly who: Character;
  private readonly bone: THREE.Object3D;
  private readonly local = new THREE.Vector3();
  private readonly way = new THREE.Vector3();
  private readonly most: number;
  /** Metres for one unit of the bone. */
  private readonly unit: number;
  private grown = 0;

  constructor(who: Character, { bone, ahead, up, right = 0, stain, runs, rises = 1.1 }: Hurt) {
    this.who = who;
    this.bone = who.pose.bone(bone);
    this.most = stain;
    who.root.updateMatrixWorld(true);
    const turned = who.root.rotation.y;
    const front = new THREE.Vector3(Math.sin(turned), 0, Math.cos(turned));
    const at = this.bone.getWorldPosition(new THREE.Vector3()).addScaledVector(front, ahead);
    at.x -= Math.cos(turned) * right;
    at.z += Math.sin(turned) * right;
    at.y += up;
    this.bone.worldToLocal(this.local.copy(at));
    this.unit = this.bone.getWorldScale(new THREE.Vector3()).y;
    const back = this.bone.getWorldQuaternion(new THREE.Quaternion()).invert();
    this.way.copy(front).applyQuaternion(back);
    const down = new THREE.Vector3(0, -1, 0).applyQuaternion(back);
    this.look = {
      at: { value: new THREE.Vector4(this.local.x, this.local.y, this.local.z, 0) },
      down: { value: down },
      runs: { value: runs },
      rises: { value: rises },
    };
    stained(who, bone, this.look);
  }

  /** Where it is now, and the way out of the body. */
  now(at: THREE.Vector3, way: THREE.Vector3): void {
    this.who.root.updateMatrixWorld(true);
    this.bone.localToWorld(at.copy(this.local));
    way.copy(this.way).applyQuaternion(this.bone.getWorldQuaternion(new THREE.Quaternion()));
  }

  /** The cloth soaks it up, first quickly, then slowly. quick = parts of the way in a second. */
  soak(dt: number, quick = 0.55): void {
    this.grown = THREE.MathUtils.damp(this.grown, this.most, quick, dt);
    this.look.at.value.w = this.grown / this.unit;
  }

  /** At once so big. */
  already(share: number): void {
    this.grown = this.most * share;
    this.soak(0);
  }

  /** His clothes are clean again. */
  wash(): void {
    this.flow = 0;
    this.grown = this.look.at.value.w = 0;
  }
}

/** One drop: in the air, or on the ground where it has fallen. */
interface Drop {
  at: THREE.Vector3;
  speed: THREE.Vector3;
  size: number;
  falls: boolean;
}

/** A pool that grows on the ground. */
interface Pool {
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhysicalMaterial>;
  shape: number[];
  size: number;
  most: number;
  quick: number;
}

/** Blood of the last films: drops, stains on clothes, pools on the ground and a red cloud in the river. */
export class Blood {
  readonly root = new THREE.Group();
  private readonly ground: (x: number, z: number) => number;
  private readonly drops: Drop[];
  private readonly beads: THREE.InstancedMesh;
  private next = 0;
  private readonly mist: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>;
  private readonly drift: THREE.Vector3[];
  private fog = 0;
  private readonly pools: Pool[] = [];
  private readonly cloud: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private dyed: { at: THREE.Vector3; age: number } | null = null;
  private wounds: Wound[] = [];
  private time = 0;
  private readonly tmp = new THREE.Vector3();
  private readonly out = new THREE.Vector3();
  private readonly pose = new THREE.Matrix4();
  private readonly turn = new THREE.Quaternion();
  private readonly size = new THREE.Vector3();

  constructor(ground: (x: number, z: number) => number) {
    this.ground = ground;
    const wet = new THREE.MeshStandardMaterial({ color: FRESH, roughness: 0.22, emissive: "#1c0101" });
    this.beads = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 9, 7), wet, DROPS);
    this.beads.frustumCulled = false;
    this.beads.castShadow = false;
    this.drops = Array.from({ length: DROPS }, () => ({
      at: new THREE.Vector3(),
      speed: new THREE.Vector3(),
      size: 0,
      falls: false,
    }));
    const soft = cloudPicture();
    const points = new THREE.BufferGeometry();
    points.setAttribute("position", new THREE.BufferAttribute(new Float32Array(MIST.count * 3), 3));
    this.drift = Array.from({ length: MIST.count }, () => new THREE.Vector3());
    this.mist = new THREE.Points(
      points,
      new THREE.PointsMaterial({ map: soft, color: "#7a0c0a", size: 0.15, transparent: true, opacity: 0, depthWrite: false }),
    );
    this.mist.frustumCulled = false;
    for (let i = 0; i < 3; i++) this.pools.push(this.pour(i));
    this.cloud = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ map: soft, color: "#4a0505", transparent: true, opacity: 0, depthWrite: false }),
    );
    this.cloud.renderOrder = 3;
    this.root.add(this.beads, this.mist, this.cloud);
    this.clear();
  }

  private pour(seed: number): Pool {
    const shape: number[] = [];
    for (let i = 0; i < ROUND; i++) {
      const a = (i / ROUND) * Math.PI * 2;
      shape.push(1 + Math.sin(a * 2 + seed * 2.1) * 0.17 + Math.sin(a * 3 + seed) * 0.13 + Math.sin(a * 7 + seed * 4) * 0.055 + Math.sin(a * 13) * 0.025);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array((ROUND * RINGS + 1) * 3), 3));
    const index: number[] = [];
    for (let i = 0; i < ROUND; i++) {
      const k = (i + 1) % ROUND;
      index.push(0, 1 + k, 1 + i);
      for (let r = 0; r < RINGS - 1; r++) {
        const [a, b, c, d] = [i + r * ROUND, k + r * ROUND, i + (r + 1) * ROUND, k + (r + 1) * ROUND].map((n) => n + 1);
        index.push(a, b, c, b, d, c);
      }
    }
    geometry.setIndex(index);
    const mesh = new THREE.Mesh(
      geometry,
      new THREE.MeshPhysicalMaterial({ color: "#6e0708", emissive: "#140001", roughness: 0.16, clearcoat: 0.7, clearcoatRoughness: 0.1, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }),
    );
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    this.root.add(mesh);
    return { mesh, shape, size: 0, most: 0, quick: 0.2 };
  }

  /** From now on he has a wound here. */
  wound(who: Character, hurt: Hurt): Wound {
    const wound = new Wound(who, hurt);
    this.wounds.push(wound);
    return wound;
  }

  /** A bullet: many drops and a red mist in one direction. */
  burst(from: Wound, way: THREE.Vector3, count: number, fast = 2.6): void {
    const { tmp, out } = this;
    from.now(tmp, out);
    for (let i = 0; i < count; i++) {
      const speed = way.clone().multiplyScalar(fast * (0.25 + Math.random()));
      speed.add(new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.75 - 0.15, Math.random() - 0.5).multiplyScalar(fast * 0.75));
      this.spill(tmp, speed, 0.0028 + Math.random() ** 3 * 0.0095);
    }
    const at = this.mist.geometry.attributes.position;
    this.drift.forEach((v, i) => {
      at.setXYZ(i, tmp.x, tmp.y, tmp.z);
      v.copy(way).multiplyScalar(0.3 + Math.random() * 1.3);
      v.add(new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.4, Math.random() - 0.5).multiplyScalar(0.9));
    });
    at.needsUpdate = true;
    this.fog = MIST.stays;
  }

  /** It gathers on the ground here, up to so many metres from the middle. */
  pool(x: number, z: number, most: number, quick = 0.22, already = 0): void {
    const pool = this.pools.find(({ mesh }) => !mesh.visible) ?? this.pools[0];
    pool.mesh.visible = true;
    pool.mesh.position.set(x, 0, z);
    pool.size = already;
    pool.most = most;
    pool.quick = quick;
  }

  /** The river turns red around this point. */
  dye(at: THREE.Vector3): void {
    this.dyed = { at: at.clone(), age: 0 };
  }

  private spill(at: THREE.Vector3, speed: THREE.Vector3, size: number): void {
    const drop = this.drops[this.next];
    this.next = (this.next + 1) % DROPS;
    drop.at.copy(at);
    drop.speed.copy(speed);
    drop.size = size;
    drop.falls = true;
  }

  /** After everybody moved. */
  finish(dt: number): void {
    this.time += dt;
    for (const wound of this.wounds) this.bleed(wound, dt);
    this.fall(dt);
    this.puff(dt);
    for (const pool of this.pools) if (pool.mesh.visible) this.spread(pool, dt);
    const { cloud, dyed } = this;
    cloud.visible = dyed !== null;
    if (!dyed) return;
    dyed.age += dt;
    const wide = 0.7 + 3.4 * (1 - Math.exp(-dyed.age * 0.33));
    cloud.position.copy(dyed.at).setY(dyed.at.y + 0.03);
    cloud.scale.set(wide, 1, wide * 1.35);
    cloud.material.opacity = 0.85 * THREE.MathUtils.smoothstep(dyed.age, 0, 1.4);
  }

  private bleed(wound: Wound, dt: number): void {
    if (wound.flow <= 0) return;
    const beat = wound.beats ? 0.35 + 1.5 * Math.max(0, Math.sin(this.time * 8.5)) ** 2 : 1;
    wound.owed += wound.flow * beat * dt;
    const { tmp, out } = this;
    wound.now(tmp, out);
    // somebody who falls on his back does not bleed into the air
    out.y = Math.min(out.y, 0.1);
    for (; wound.owed >= 1; wound.owed--) {
      const speed = out.clone().multiplyScalar(wound.push * beat * (0.6 + Math.random() * 0.6));
      speed.add(new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(0.28 + wound.push * 0.25));
      this.spill(tmp, speed, 0.0026 + Math.random() ** 2 * 0.0048);
    }
  }

  /** Drops fall, stretch while they are quick, and lie flat where they land. */
  private fall(dt: number): void {
    const { beads, drops, pose, turn, size, tmp } = this;
    const up = new THREE.Vector3(0, 1, 0);
    drops.forEach((drop, i) => {
      if (drop.falls) {
        drop.speed.y -= HEAVY * dt;
        drop.at.addScaledVector(drop.speed, dt);
        const low = this.ground(drop.at.x, drop.at.z);
        if (drop.at.y <= low + 0.004) {
          drop.falls = false;
          drop.at.y = low + 0.004;
        }
        const fast = drop.speed.length();
        turn.setFromUnitVectors(up, tmp.copy(drop.speed).divideScalar(fast || 1));
        size.set(drop.size, drop.size * (1 + fast * 0.55), drop.size);
      } else {
        turn.identity();
        const wide = drop.size * (2.1 + (i % 5) * 0.35);
        size.set(wide, drop.size * 0.18, wide * (0.8 + (i % 3) * 0.2));
      }
      beads.setMatrixAt(i, pose.compose(drop.at, turn, size));
    });
    beads.instanceMatrix.needsUpdate = true;
  }

  private puff(dt: number): void {
    const { mist, drift } = this;
    this.fog = Math.max(0, this.fog - dt);
    mist.visible = this.fog > 0;
    if (!mist.visible) return;
    const share = this.fog / MIST.stays;
    const at = mist.geometry.attributes.position;
    drift.forEach((v, i) => {
      v.multiplyScalar(Math.exp(-5 * dt));
      at.setXYZ(i, at.getX(i) + v.x * dt, at.getY(i) + (v.y - 0.25) * dt, at.getZ(i) + v.z * dt);
    });
    at.needsUpdate = true;
    mist.material.opacity = 0.42 * share;
    mist.material.size = 0.1 + 0.16 * (1 - share);
  }

  private spread(pool: Pool, dt: number): void {
    const { mesh, shape } = pool;
    if (dt > 0 && pool.most - pool.size < 0.002) return;
    pool.size = THREE.MathUtils.damp(pool.size, pool.most, pool.quick, dt);
    const { x, z } = mesh.position;
    const at = mesh.geometry.attributes.position;
    at.setXYZ(0, 0, this.ground(x, z) + 0.013, 0);
    for (let r = 0; r < RINGS; r++) {
      // steep at its edge: it stands a little above the ground
      const far = ((r + 1) / RINGS) ** 0.72;
      const high = r === RINGS - 1 ? 0.001 : r === RINGS - 2 ? 0.009 : 0.013;
      for (let i = 0; i < ROUND; i++) {
        const a = (i / ROUND) * Math.PI * 2;
        const wide = pool.size * far * (1 + (shape[i] - 1) * far);
        const [px, pz] = [Math.cos(a) * wide, Math.sin(a) * wide];
        at.setXYZ(1 + r * ROUND + i, px, this.ground(x + px, z + pz) + high, pz);
      }
    }
    at.needsUpdate = true;
    mesh.geometry.computeVertexNormals();
  }

  /** Nothing is left of it. */
  clear(): void {
    for (const wound of this.wounds) wound.wash();
    this.wounds = [];
    for (const drop of this.drops) {
      drop.falls = false;
      drop.size = 0;
    }
    this.fall(0);
    for (const pool of this.pools) {
      pool.mesh.visible = false;
      pool.size = pool.most = 0;
    }
    this.fog = 0;
    this.dyed = null;
    this.mist.visible = this.cloud.visible = false;
  }

  dispose(): void {
    freeMemory(this.root);
  }
}

/** Dense in the middle, uneven, with a long soft edge. */
function cloudPicture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const ink = canvas.getContext("2d")!;
  for (let i = 0; i < 26; i++) {
    const [a, far] = [i * 2.399, Math.sqrt(i / 26) * 34];
    const [x, y, r] = [64 + Math.cos(a) * far, 64 + Math.sin(a) * far, 30 - (i % 5) * 3];
    const g = ink.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, "rgba(255,255,255,0.17)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ink.fillStyle = g;
    ink.fillRect(0, 0, 128, 128);
  }
  return new THREE.CanvasTexture(canvas);
}
