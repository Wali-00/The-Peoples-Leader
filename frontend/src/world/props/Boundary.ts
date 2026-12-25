import * as THREE from "three";
import { freeMemory } from "../../engine/freeMemory";
import type { Obstacle } from "../../engine/Collision";
import { noise } from "../layout";
import type { Point } from "../valopur/plan";
import { picture } from "./HeldSheet";
import { FALSE_SPOTS, MOVED_POSTS, OLD_POSTS } from "./land";
import { HAND } from "./paper";

/** A post: half as thick as this, and so far out of the ground, in metres. */
const POST = { half: 0.065, high: 0.78 };
const STICK = 1.35;
const SIGN: Point = [18.4, -121.4];
/** Loose earth: how wide a heap is. */
const HEAP = 0.42;

/** One place on the land where somebody has dug. */
export interface Spot {
  at: THREE.Vector3;
  /** The number of the old post that stood here; null = there is nothing. */
  post: number | null;
}

/**
 * What stands on Rahim's land: three posts of concrete, and while the men of Moti Sardar
 * claim it a sign. Loose earth shows where they have dug; under some of it is the broken
 * foot of an old post.
 */
export class Boundary implements Obstacle {
  readonly root = new THREE.Group();
  readonly spots: Spot[];
  /** The camera looks past all of it. */
  readonly place = this.root;
  readonly boxes: THREE.Box3[] = [];
  private readonly posts: THREE.Mesh[];
  private readonly sign: THREE.Group;
  private readonly heaps: THREE.Object3D[];
  /** The foot of each old post in its hole, and the stick beside it. */
  private readonly feet: THREE.Object3D[];
  private readonly sticks: THREE.Object3D[];

  constructor(ground: (x: number, z: number) => number) {
    const on = ([x, z]: Point) => new THREE.Vector3(x, ground(x, z), z);
    const concrete = new THREE.MeshStandardMaterial({ map: rough("#a7a297", 40), roughness: 0.95 });
    const earth = new THREE.MeshStandardMaterial({ map: rough("#5d432b", 60), roughness: 1 });
    this.spots = [
      ...OLD_POSTS.map((at, post) => ({ at: on(at), post })),
      ...FALSE_SPOTS.map((at) => ({ at: on(at), post: null })),
    ];
    this.posts = OLD_POSTS.map(() => post(concrete));
    this.sign = sign();
    this.sign.position.copy(on(SIGN));
    this.sign.rotation.y = Math.PI / 2 - 0.08; // towards the lane
    this.heaps = this.spots.map(({ at }, i) => {
      const one = heap(earth, i);
      one.position.copy(at);
      return one;
    });
    this.feet = OLD_POSTS.map((at, i) => {
      const one = foot(concrete, earth, i);
      one.position.copy(on(at));
      return one;
    });
    this.sticks = OLD_POSTS.map((at) => {
      const one = stick();
      one.position.copy(on(at)).add(new THREE.Vector3(-0.3, 0, 0.12));
      return one;
    });
    this.root.add(...this.posts, this.sign, ...this.heaps, ...this.feet, ...this.sticks);
    this.root.userData.moves = true;
    this.root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh) mesh.castShadow = mesh.receiveShadow = true;
    });
    this.show(false, []);
  }

  /** claimed = the posts stand at the wrong place; found = these old ones are dug out. */
  show(claimed: boolean, found: readonly number[]): void {
    const places = claimed ? MOVED_POSTS : OLD_POSTS;
    this.posts.forEach((mesh, i) => {
      const [x, z] = places[i];
      mesh.position.set(x, 0, z);
      mesh.rotation.set(claimed ? 0.05 * (i - 1) : 0, i * 0.4, claimed ? 0.06 : 0);
    });
    this.sign.visible = claimed;
    this.spots.forEach(({ post }, i) => {
      this.heaps[i].visible = claimed && (post === null || !found.includes(post));
    });
    this.feet.forEach((mesh, i) => (mesh.visible = claimed && found.includes(i)));
    this.sticks.forEach((mesh, i) => (mesh.visible = claimed && found.includes(i)));
  }

  /** Nobody walks through a post. */
  pushOut(position: THREE.Vector3, radius: number): void {
    const solid = [...this.posts, ...this.sticks.filter(({ visible }) => visible)];
    if (this.sign.visible) solid.push(...(this.sign.children.slice(0, 2) as THREE.Mesh[]));
    for (const thing of solid) {
      const at = thing.getWorldPosition(new THREE.Vector3());
      const [dx, dz] = [position.x - at.x, position.z - at.z];
      const far = Math.hypot(dx, dz);
      const room = radius + POST.half;
      if (far >= room || far < 1e-4) continue;
      position.x += (dx / far) * (room - far);
      position.z += (dz / far) * (room - far);
    }
  }

  dispose(): void {
    freeMemory(this.root);
  }
}

/** A colour with darker and lighter grains. */
function rough(color: string, strength: number): THREE.CanvasTexture {
  const map = picture(128, 128, color, (c) => {
    const data = c.getImageData(0, 0, 128, 128);
    for (let i = 0; i < data.data.length; i += 4) {
      const [x, y] = [(i / 4) % 128, Math.floor(i / 512)];
      const v = (noise(x * 0.09, y * 0.09) - 0.5) * strength + (noise(x * 0.9, y * 0.9) - 0.5) * strength;
      for (let k = 0; k < 3; k++) data.data[i + k] += v;
    }
    c.putImageData(data, 0, 0);
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  return map;
}

/** A square post of concrete with a red head, as they mark boundaries. */
function post(concrete: THREE.Material): THREE.Mesh {
  const { half, high } = POST;
  const shaft = new THREE.CylinderGeometry(half * 1.2, half * 1.41, high + 0.1, 4);
  shaft.rotateY(Math.PI / 4).translate(0, high / 2 - 0.05, 0);
  const mesh = new THREE.Mesh(shaft, concrete);
  const paint = new THREE.MeshStandardMaterial({ color: "#a92a20", roughness: 0.8 });
  const head = new THREE.CylinderGeometry(half * 1.23, half * 1.27, 0.15, 4);
  head.rotateY(Math.PI / 4).translate(0, high - 0.07, 0);
  mesh.add(new THREE.Mesh(head, paint));
  return mesh;
}

/** The sign of the men who want the land. */
function sign(): THREE.Group {
  const group = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ map: rough("#6b4a2c", 30), roughness: 0.9 });
  for (const x of [-0.48, 0.48]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.5, 0.04), wood);
    leg.position.set(x, 0.72, -0.03);
    group.add(leg);
  }
  const words = picture(1024, 512, "#e9e2cf", (c) => {
    c.strokeStyle = c.fillStyle = "#a3221a";
    c.lineWidth = 14;
    c.strokeRect(22, 22, 980, 468);
    c.textAlign = "center";
    c.font = `700 118px ${HAND}`;
    c.fillText("এই জমির মালিক", 512, 200);
    c.font = `700 148px ${HAND}`;
    c.fillText("মতি সর্দার", 512, 380);
  });
  const front = new THREE.MeshStandardMaterial({ map: words, roughness: 0.75 });
  const board = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.58, 0.022), [wood, wood, wood, wood, front, wood]);
  board.position.set(0, 1.18, 0.002);
  group.add(board);
  return group;
}

/** Loose earth on the grass, with some clods. */
function heap(earth: THREE.Material, seed: number): THREE.Group {
  const group = new THREE.Group();
  const rings = new THREE.RingGeometry(0.001, HEAP, 28, 7).rotateX(-Math.PI / 2);
  bumps(rings, seed, (far) => 0.075 * (1 - far ** 1.6) - 0.012);
  group.add(new THREE.Mesh(rings, earth), ...clods(earth, seed, 9, 0.18, 0.46));
  return group;
}

/** An opened hole: a rim of earth, and in it the broken foot of a post with its iron. */
function foot(concrete: THREE.Material, earth: THREE.Material, seed: number): THREE.Group {
  const group = new THREE.Group();
  const rings = new THREE.RingGeometry(0.001, 0.52, 32, 12).rotateX(-Math.PI / 2);
  // the ground itself cannot sink in, so the rim is high and the middle lies just above it
  bumps(rings, seed + 5, (far) => 0.012 + 0.13 * Math.exp(-(((far - 0.62) / 0.17) ** 2)) - 0.03 * far ** 4);
  const block = new THREE.CylinderGeometry(0.085, 0.092, 0.14, 4, 3);
  const at = block.attributes.position;
  for (let i = 0; i < at.count; i++) {
    if (at.getY(i) < 0.03) continue;
    at.setY(i, at.getY(i) - 0.055 * noise(at.getX(i) * 31 + seed * 3, at.getZ(i) * 31));
  }
  block.computeVertexNormals();
  const stump = new THREE.Mesh(block, concrete);
  stump.position.y = 0.045;
  stump.rotation.y = Math.PI / 4 + seed * 0.4;
  const iron = new THREE.MeshStandardMaterial({ color: "#6b3a20", roughness: 0.8, metalness: 0.3 });
  for (const [x, z, lean] of [[0.035, 0.03, 0.25], [-0.035, 0.028, -0.3], [0.03, -0.035, 0.5], [-0.03, -0.03, 0.1]]) {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.09, 6), iron);
    rod.position.set(x, 0.125, z);
    rod.rotation.set(lean, 0, lean * 0.7);
    group.add(rod);
  }
  group.add(new THREE.Mesh(rings, earth), stump, ...clods(earth, seed + 9, 14, 0.36, 0.62));
  return group;
}

/** Lifts a flat disc; height = metres at a share of its radius. */
function bumps(disc: THREE.BufferGeometry, seed: number, height: (far: number) => number): void {
  const at = disc.attributes.position;
  disc.computeBoundingSphere();
  const radius = disc.boundingSphere!.radius;
  for (let i = 0; i < at.count; i++) {
    const [x, z] = [at.getX(i), at.getZ(i)];
    const far = Math.hypot(x, z) / radius;
    const wild = noise(x * 9 + seed * 7, z * 9) * 0.6 + noise(x * 23, z * 23 + seed) * 0.4;
    at.setY(i, height(far) * (0.55 + wild * 0.9));
    // no perfect circle
    const out = 1 + (noise(Math.atan2(z, x) * 2.1 + seed * 5, seed) - 0.5) * 0.45 * far;
    at.setX(i, x * out);
    at.setZ(i, z * out);
  }
  disc.computeVertexNormals();
}

function clods(earth: THREE.Material, seed: number, count: number, near: number, far: number): THREE.Mesh[] {
  return Array.from({ length: count }, (_, i) => {
    const r = (k: number) => noise(i * 3.7 + k * 11.3, seed * 5.1 + k);
    const clod = new THREE.Mesh(new THREE.DodecahedronGeometry(0.018 + r(1) * 0.034), earth);
    const a = i * 2.4 + r(2) * 2;
    const away = near + (far - near) * r(3);
    clod.position.set(Math.cos(a) * away, 0.012, Math.sin(a) * away);
    clod.rotation.set(r(4) * 6, r(5) * 6, 0);
    clod.scale.y = 0.7;
    return clod;
  });
}

/** A bamboo stick with a strip of red cloth: here it was. */
function stick(): THREE.Group {
  const group = new THREE.Group();
  const bamboo = new THREE.MeshStandardMaterial({ color: "#b59a56", roughness: 0.7 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.014, STICK, 8), bamboo);
  pole.position.y = STICK / 2 - 0.06;
  pole.rotation.z = 0.04;
  group.add(pole);
  for (const y of [0.3, 0.62, 0.95]) {
    const knot = new THREE.Mesh(new THREE.CylinderGeometry(0.0155, 0.0155, 0.012, 8), bamboo);
    knot.position.set(0.026 - y * 0.04, y, 0);
    group.add(knot);
  }
  const cloth = new THREE.PlaneGeometry(0.3, 0.17, 12, 4).translate(0.15, 0, 0);
  const at = cloth.attributes.position;
  for (let i = 0; i < at.count; i++) {
    const x = at.getX(i);
    at.setZ(i, Math.sin(x * 24) * 0.022 * (x / 0.3));
    at.setY(i, at.getY(i) - x * x * 1.1);
  }
  cloth.computeVertexNormals();
  const red = new THREE.MeshStandardMaterial({ color: "#b3201c", roughness: 0.9, side: THREE.DoubleSide });
  const flag = new THREE.Mesh(cloth, red);
  flag.position.set(-0.012, STICK - 0.17, 0);
  group.add(flag);
  return group;
}
