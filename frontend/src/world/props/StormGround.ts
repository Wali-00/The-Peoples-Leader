import * as THREE from "three";
import { type Obstacle, away } from "../../engine/Collision";
import { type Timber, fallenTree } from "../valopur/Trees";
import type { Point } from "../valopur/plan";

/** Trees across the lane to the landing place: where the foot lies, the way it has fallen, its size. */
const FALLEN: [at: Point, way: number, size: number][] = [
  [[33.6, -44.2], Math.PI - 0.25, 0.62],
  [[51.6, -50.9], 0.32, 0.66],
  [[67.2, -45.4], Math.PI + 0.35, 0.6],
];
/** The foot of the tree in the river to which Kalu holds on, and the way it lies. */
const STUCK = { at: [77.6, -92.4] as Point, way: 0.5, size: 0.62 };
/** Kalu hangs so far from the foot of that tree, in metres. */
const HELD = 1.9;
/** The solid parts of a tree of full size: metres from its foot, and how thick. */
const SOLID: [along: number, radius: number][] = [
  [0.4, 0.55],
  [1.4, 0.45],
  [2.4, 0.45],
  [3.5, 1],
  [4.9, 2],
  [6.6, 2.4],
  [8.2, 1.7],
];

/** What the storm has thrown down: three trees on the lane, and one that sticks in the river. */
export class StormGround implements Obstacle {
  readonly root = new THREE.Group();
  readonly place = this.root;
  readonly boxes: THREE.Box3[] = [];
  /** Kalu hangs here, and faces the tree. */
  readonly grip: { at: THREE.Vector3; turned: number };
  private readonly circles: [x: number, z: number, radius: number][] = [];
  private readonly river: THREE.Group;

  /** ground = height of the land; water = height of the river there. */
  constructor(timber: Timber, ground: (x: number, z: number) => number) {
    for (const [[x, z], way, size] of FALLEN) {
      const tree = this.lay(timber, [x, z], way, size);
      tree.position.y = ground(x, z) + 0.2 * size;
    }
    const { at, way, size } = STUCK;
    this.river = this.lay(timber, at, way, size);
    // its foot stands out of the water, the crown hangs into it
    this.river.rotation.set(0.1, way, 0, "YXZ");
    const [sin, cos] = [Math.sin(way), Math.cos(way)];
    this.grip = {
      at: new THREE.Vector3(at[0] + sin * HELD - cos * 0.42, 0, at[1] + cos * HELD + sin * 0.42),
      turned: Math.atan2(cos, -sin),
    };
    this.root.visible = false;
  }

  private lay(timber: Timber, [x, z]: Point, way: number, size: number): THREE.Group {
    const tree = fallenTree(timber, size);
    tree.position.set(x, 0, z);
    tree.rotation.y = way;
    this.root.add(tree);
    for (const [along, radius] of SOLID)
      this.circles.push([x + Math.sin(way) * along * size, z + Math.cos(way) * along * size, radius * size]);
    return tree;
  }

  set here(on: boolean) {
    this.root.visible = on;
  }

  /** The river rises, and the tree in it with it. */
  float(level: number, time: number): void {
    this.river.position.y = level + 0.32 + Math.sin(time * 1.2) * 0.03;
    this.river.rotation.z = Math.sin(time * 0.9) * 0.02;
  }

  pushOut(position: THREE.Vector3, radius: number): void {
    if (!this.root.visible || position.y > 2.4) return;
    for (const [x, z, wide] of this.circles) away(position, x, z, wide + radius);
  }
}
