import * as THREE from "three";
import type { Obstacle } from "../../engine/Collision";
import { Kit, type Look } from "../bazaar/Kit";
import { seededRandom } from "../layout";
import { BAMBOO_BRIDGE } from "./plan";

const BAMBOO = "#c8b070";
/** It sways round a line so far below its floor. */
const PIVOT = 2.2;
const FLOOR = 0.08;
/** Here the slats break when the story needs it. */
export const HOLE = { from: 84.2, to: 85 };
/** Nobody comes so near to the hole from the side. */
const WIDE = 1.2;

/** The narrow bridge of bamboo over the river. It can sway, and some of its slats can be broken. */
export class BambooBridge implements Obstacle {
  readonly root = new THREE.Group();
  readonly place = this.root;
  readonly boxes: THREE.Box3[] = [];
  /** The middle of the bridge, where one walks. */
  readonly middle: number;
  private readonly slats: THREE.Group;
  private readonly splinters: THREE.Group;

  constructor(surfaces: Record<Look, THREE.Material>) {
    const [, z0, , z1] = BAMBOO_BRIDGE;
    this.middle = (z0 + z1) / 2;
    const [whole, slats, splinters] = [new Kit(), new Kit(), new Kit()];
    for (const kit of [whole, slats, splinters]) kit.origin(0, PIVOT, -this.middle);
    this.frame(whole);
    this.floor(whole, slats);
    this.broken(splinters);
    this.slats = slats.build(surfaces);
    this.splinters = splinters.build(surfaces);
    this.root.add(whole.build(surfaces), this.slats, this.splinters);
    this.root.position.set(0, -PIVOT, this.middle);
    this.root.userData.moves = true;
    this.root.traverse((o) => {
      o.receiveShadow = true;
      o.userData.small = true;
    });
    this.hole = false;
  }

  /** The slats in its middle are broken, and nobody gets past them. */
  set hole(on: boolean) {
    this.slats.visible = !on;
    this.splinters.visible = on;
  }

  get hole(): boolean {
    return this.splinters.visible;
  }

  /** It leans to the south, in radians. Gives back how many metres its floor moves with that. */
  sway(angle: number): number {
    this.root.rotation.x = angle;
    return Math.sin(angle) * (PIVOT + FLOOR);
  }

  pushOut(position: THREE.Vector3, radius: number): void {
    if (!this.hole || Math.abs(position.z - this.middle) > WIDE || position.y < -0.4) return;
    const { from, to } = HOLE;
    if (position.x <= from - radius || position.x >= to + radius) return;
    position.x = position.x < (from + to) / 2 ? from - radius : to + radius;
  }

  /** Three long bars, the posts in the river, and a rail on both sides. */
  private frame(kit: Kit): void {
    const [x0, z0, x1, z1] = BAMBOO_BRIDGE;
    const mz = this.middle;
    for (const z of [z0 + 0.15, mz, z1 - 0.15]) kit.bar("shiny", [x0, FLOOR - 0.09, z], [x1, FLOOR - 0.09, z], 0.05, BAMBOO);
    for (let x = x0 + 0.6; x < x1; x += 2.05)
      for (const s of [-1, 1]) {
        const z = mz + s * 0.72;
        kit.bar("shiny", [x, -3, z + s * 0.35], [x + 0.05, 1.12, z], 0.045, "#b79c5e");
        kit.bar("shiny", [x + 0.3, -3, z - s * 1.2], [x, 0.4, z], 0.038, "#a98f55");
      }
    for (const s of [-1, 1])
      for (const h of [0.6, 1.02])
        kit.bar("shiny", [x0 + 0.5, h, mz + s * 0.72], [x1 - 0.5, h, mz + s * 0.72], 0.032, BAMBOO);
  }

  /** The thin bars one walks on; those over the hole are a part of their own. */
  private floor(whole: Kit, slats: Kit): void {
    const [x0, z0, x1, z1] = BAMBOO_BRIDGE;
    const r = seededRandom(5);
    for (let x = x0 + 0.05; x < x1; x += 0.105)
      (x > HOLE.from && x < HOLE.to ? slats : whole).bar(
        "shiny",
        [x, FLOOR - 0.01 + r() * 0.012, z0 - 0.02 - r() * 0.08],
        [x + (r() - 0.5) * 0.03, FLOOR - 0.01 + r() * 0.012, z1 + 0.02 + r() * 0.08],
        0.03 + r() * 0.012,
        new THREE.Color(BAMBOO).multiplyScalar(0.72 + r() * 0.42),
        6,
      );
  }

  /** What is left of them: short ends, and two that hang down. */
  private broken(kit: Kit): void {
    const [, z0, , z1] = BAMBOO_BRIDGE;
    const r = seededRandom(11);
    const color = () => new THREE.Color("#b99a5a").multiplyScalar(0.7 + r() * 0.4);
    for (let x = HOLE.from + 0.08; x < HOLE.to; x += 0.21) {
      kit.bar("shiny", [x, FLOOR, z0 - 0.05], [x + 0.04, FLOOR - 0.06, z0 + 0.2 + r() * 0.12], 0.032, color(), 6);
      kit.bar("shiny", [x + 0.09, FLOOR, z1 + 0.05], [x + 0.03, FLOOR - 0.05, z1 - 0.18 - r() * 0.14], 0.032, color(), 6);
    }
    kit.bar("shiny", [HOLE.from + 0.2, FLOOR - 0.02, z0 + 0.12], [HOLE.from + 0.34, -0.72, z0 + 0.42], 0.03, color(), 6);
    kit.bar("shiny", [HOLE.to - 0.24, FLOOR - 0.02, z1 - 0.12], [HOLE.to - 0.12, -0.6, z1 - 0.36], 0.03, color(), 6);
  }
}
