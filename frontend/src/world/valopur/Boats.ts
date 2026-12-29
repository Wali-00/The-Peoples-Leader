import * as THREE from "three";
import type { CollisionWorld, Obstacle } from "../../engine/Collision";
import { Kit, type Look } from "../bazaar/Kit";
import { type Point, WATER, smoothLine } from "./plan";

/** Boats at the landing place: x, z, the way they point, length. */
const MOORED: [x: number, z: number, turn: number, length: number, roof: boolean][] =
  [
    // at the end of the jetty, and two on both sides of it; all where the water is deep enough
    [96.9, -50.3, 0.25, 7.2, true],
    [93.4, -56.6, 0.5, 6, false],
    [99.6, -45, 0.72, 5.4, false],
  ];

/** This one goes up and down the river all day. */
const FERRY: Point[] = [
  [84, -100],
  [92, -80],
  [103, -62],
  [118, -45],
  [136, -34],
];
const FERRY_PACE = 1.1;
const FERRY_LENGTH = 7.6;

/** Half the width of the hull; s = where along it, from -1 (one end) to 1. */
function halfWidth(length: number, s: number): number {
  return length * 0.105 * (1 - Math.min(1, Math.abs(s)) ** 2.6) + 0.05;
}

/** The hull and the roof of a boat: nobody swims or looks through them, wherever it goes. */
export class Hull implements Obstacle {
  readonly place: THREE.Object3D;
  readonly boxes: THREE.Box3[];
  private readonly length: number;
  private readonly at = new THREE.Vector3();

  constructor(place: THREE.Object3D, length: number, roof: boolean) {
    this.place = place;
    this.length = length;
    const box = (x: number, y0: number, y1: number, z0: number, z1: number) =>
      new THREE.Box3(new THREE.Vector3(-x, y0, z0), new THREE.Vector3(x, y1, z1));
    const wide = length * 0.105;
    this.boxes = [box(wide * 0.9, -0.3, 0.45, -length * 0.4, length * 0.4)];
    if (roof)
      this.boxes.push(
        box(wide * 0.9, 0.3, 0.3 + wide * 1.1, -length * 0.19, length * 0.13),
      );
  }

  /** The hull is an oval with sharp ends; out of it leads the shortest way. */
  pushOut(position: THREE.Vector3, radius: number): void {
    const { at, place } = this;
    const end = this.length / 2 + radius;
    if (!place.visible) return;
    if (at.subVectors(position, place.position).setY(0).length() > end) return;
    if (position.y > place.position.y + 2.4) return;
    const { y: turn } = place.rotation;
    const across = at.x * Math.cos(turn) - at.z * Math.sin(turn);
    const along = at.x * Math.sin(turn) + at.z * Math.cos(turn);
    const side = halfWidth(this.length, along / end) + radius - Math.abs(across);
    const tip = end - Math.abs(along);
    if (side <= 0 || tip <= 0) return;
    const dx = side < tip ? side * Math.sign(across || 1) : 0;
    const dz = side < tip ? 0 : tip * Math.sign(along || 1);
    position.x += dx * Math.cos(turn) + dz * Math.sin(turn);
    position.z += dz * Math.cos(turn) - dx * Math.sin(turn);
  }
}

/** Where the boatman stands on the ferry. */
export const DECK = new THREE.Vector3(0.06, 0.36, -2.62);

/** Wooden boats of the river, with high ends and a round roof of bamboo mats. */
export class Boats {
  readonly root = new THREE.Group();
  /** The boatman stands here. */
  readonly ferry = new THREE.Group();
  private readonly boats: THREE.Object3D[] = [];
  private readonly path = smoothLine(FERRY, 1).map(
    ([x, z]) => new THREE.Vector3(x, WATER, z),
  );
  private readonly curve = new THREE.CatmullRomCurve3(this.path);
  private readonly long = this.curve.getLength();
  private time = 0;
  /** The height of the water at a point; in a flood the boats rise with it. */
  private readonly water: (x: number, z: number) => number;

  constructor(surfaces: Record<Look, THREE.Material>, water: (x: number, z: number) => number) {
    this.water = water;
    for (const [x, z, turn, length, roof] of MOORED) {
      const boat = build(length, roof).build(surfaces);
      boat.position.set(x, WATER, z);
      boat.rotation.y = turn;
      this.boats.push(boat);
      this.root.add(boat);
    }
    this.ferry.add(build(FERRY_LENGTH, true, "deck").build(surfaces));
    this.root.add(this.ferry);
    this.root.traverse((o) => {
      o.castShadow = o.receiveShadow = true;
    });
    this.update(0);
  }

  addWalls(world: CollisionWorld): void {
    MOORED.forEach(([, , , length, roof], i) =>
      world.addObstacle(new Hull(this.boats[i], length, roof)),
    );
    world.addObstacle(new Hull(this.ferry, FERRY_LENGTH, true));
  }

  update(dt: number): void {
    this.time += dt;
    const t = this.time;
    this.boats.forEach((boat, i) => {
      boat.rotation.z = Math.sin(t * 0.9 + i * 2) * 0.022;
      boat.position.y = this.water(boat.position.x, boat.position.z) + Math.sin(t * 1.1 + i) * 0.02;
    });
    // there and back again, slower near the ends
    const share = 0.5 - 0.5 * Math.cos((t * FERRY_PACE * Math.PI) / this.long);
    const back = Math.sin((t * FERRY_PACE * Math.PI) / this.long) < 0;
    const u = THREE.MathUtils.clamp(share, 0.001, 0.999);
    this.curve.getPointAt(u, this.ferry.position);
    const way = this.curve.getTangentAt(u);
    const want = Math.atan2(way.x, way.z) + (back ? Math.PI : 0);
    const off = want - this.ferry.rotation.y;
    this.ferry.rotation.y +=
      Math.atan2(Math.sin(off), Math.cos(off)) * Math.min(1, dt * 0.7 + (t < 1 ? 1 : 0));
    this.ferry.rotation.z = Math.sin(t * 0.8) * 0.018;
  }
}

/** The boards at the bottom. They reach the hull on both sides, so no water shows inside. */
function floor(length: number): THREE.BufferGeometry {
  const high = 0.04;
  const at: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= 16; i++) {
    const s = (i / 16 - 0.5) * 1.2;
    const top = 0.36 + Math.abs(s) ** 3 * length * 0.085;
    const deep = 0.6 - Math.abs(s) ** 4 * 0.42;
    const around = Math.acos(Math.min(1, (top - high) / deep) ** (1 / 0.7));
    const w = Math.sin(around) * halfWidth(length, s);
    const z = (s * length) / 2;
    at.push(-w, high, z, w, high, z);
    uv.push(-w, z, w, z);
    if (i > 0) {
      const k = i * 2;
      index.push(k - 2, k, k - 1, k - 1, k, k + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/**
 * One boat along z, its water line at y = 0. gear: a long pole lies in it, or there is a deck
 * at its end, on which the boatman stands.
 */
export function build(length: number, roof: boolean, gear: "pole" | "deck" | null = "pole"): Kit {
  const kit = new Kit();
  const wide = length * 0.105;
  const half = length / 2;
  const n = 22;
  const m = 10;
  const hull = (inner: number) => {
    const at: number[] = [];
    const uv: number[] = [];
    const index: number[] = [];
    for (let i = 0; i <= n; i++) {
      const s = (i / n) * 2 - 1;
      const w = halfWidth(length, s) - inner;
      const rise = Math.abs(s) ** 3 * length * 0.085;
      for (let k = 0; k <= m; k++) {
        const a = (k / m) * Math.PI - Math.PI / 2;
        const side = Math.sin(a);
        const deep = Math.cos(a) ** 0.7;
        at.push(
          side * Math.max(0.01, w),
          0.36 + rise - deep * (0.62 - Math.abs(s) ** 4 * 0.42 - inner) + inner * 0.2,
          s * half,
        );
        uv.push(k / 4, (i / n) * length * 0.5);
      }
    }
    for (let i = 0; i < n; i++)
      for (let k = 0; k < m; k++) {
        const a = i * (m + 1) + k;
        const b = a + m + 1;
        if (inner) index.push(a, b, a + 1, b, b + 1, a + 1);
        else index.push(a, a + 1, b, b, a + 1, b + 1);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(index);
    g.computeVertexNormals();
    return g;
  };
  kit.add("wood", hull(0), { at: [0, 0, 0], color: "#4a3626" });
  kit.add("wood", hull(0.045), { at: [0, 0, 0], color: "#8a6844" });
  // planks across, and a floor that keeps the feet dry
  for (let i = -3; i <= 3; i++) {
    const s = i / 3.6;
    const w = wide * (1 - Math.abs(s) ** 2.6);
    kit.box("wood", [w * 1.9, 0.035, 0.2], [0, 0.27 + Math.abs(s) ** 3 * length * 0.07, s * half], "#9c7850");
  }
  kit.add("wood", floor(length), { color: "#80603f" });
  if (gear === "deck")
    for (let i = 0; i < 5; i++)
      kit.box("wood", [0.8 - i * 0.03, 0.03, 0.145], [0, DECK.y - 0.015, DECK.z + 0.3 - i * 0.15], i % 2 ? "#8f6c46" : "#99754c");
  if (roof) {
    // the round roof of mats
    const long = length * 0.32;
    const arch = new THREE.CylinderGeometry(wide * 0.98, wide * 0.98, long, 18, 1, true, -Math.PI / 2, Math.PI);
    arch.rotateX(-Math.PI / 2);
    arch.scale(1, 1.15, 1);
    kit.add("jute", arch, { at: [0, 0.3, -length * 0.03], color: "#b89a62" });
    for (const e of [-1, 0, 1])
      kit.tube(
        "shiny",
        Array.from({ length: 11 }, (_, i): [number, number, number] => {
          const a = (i / 10) * Math.PI;
          return [
            Math.cos(a) * wide,
            0.3 + Math.sin(a) * wide * 1.17,
            -length * 0.03 + (e * long) / 2,
          ];
        }),
        0.022,
        "#c8a85c",
        5,
        20,
      );
  }
  // on the ferry the boatman has the pole in his hands
  if (gear === "pole") kit.bar("shiny", [wide * 0.55, 0.42, -half * 0.8], [wide * 0.4, 0.5, half * 0.75], 0.024, "#b99a55");
  return kit;
}
