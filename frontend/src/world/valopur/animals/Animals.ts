import * as THREE from "three";
import { type CollisionWorld, type Obstacle, away } from "../../../engine/Collision";
import { createStrawStack } from "../../Scenery";
import type { Sight } from "../Sight";
import type { BeastModels, Coat } from "./Beast";
import { Ducks } from "./Ducks";
import { Flock } from "./Flock";
import { Grazer } from "./Grazer";

const RED: Coat = { first: "#b0703c" };
const WHITE: Coat = { first: "#f3ece0", second: "#e4d8c6" };
const SPOTTED: Coat = { first: "#3a2a22", second: "#efe6da" };
const BLACK: Coat = { first: "#40372f" };
const TAN: Coat = { first: "#b98a55", second: "#efe3d0" };

const RUSSET: Coat = { first: "#b5602a", second: "#8a4218" };
const GREY: Coat = { first: "#8d8880", second: "#4a4541" };
const LIGHT: Coat = { first: "#fff6e6", second: "#e8d6b8" };
const ROOSTER: Coat = { first: "#a4511f", second: "#74300f" };
const CHICK: Coat = { first: "#ffd873", second: "#f0b848" };

/** Cows and goats: where, which way they look, and how large they are. */
const GRAZERS: ["cow" | "goat", x: number, z: number, turn: number, Coat, size?: number][] = [
  ["cow", 39.5, -118.7, 1.5, RED], // eats from the farmer's straw stack
  ["cow", 43, -115.6, -2.1, WHITE],
  ["cow", -72, 55.4, 1.2, SPOTTED],
  ["cow", 66.4, 43, 2.6, RED, 0.97],
  ["cow", 65.6, 48.6, 0.5, WHITE, 0.62], // her calf
  ["goat", -49.4, 36.4, 0.9, BLACK],
  ["goat", -53, 36.4, -1.9, TAN, 0.95],
  ["goat", -50.6, 35.5, 1.7, BLACK, 0.62],
  ["goat", 10.2, 37.6, -0.6, TAN],
];

/** Stacks of straw (খড়ের গাদা): x, z, size. */
const STACKS: [number, number, number][] = [
  [42.7, -119.2, 0.95],
  [-66.2, 32.8, 0.85],
];

const FLOCKS: [at: [number, number], radius: number, birds: [Coat, number][]][] = [
  [
    [-9, 53.5],
    3.2,
    [
      [ROOSTER, 1.18],
      [RUSSET, 1],
      [LIGHT, 0.96],
      [CHICK, 0.36],
      [CHICK, 0.36],
      [CHICK, 0.34],
      [CHICK, 0.36],
    ],
  ],
  [
    [-52.3, 23.2],
    1.5,
    [
      [RUSSET, 0.98],
      [GREY, 1],
      [LIGHT, 0.95],
    ],
  ],
  [
    [31.8, -126.6],
    2.4,
    [
      [ROOSTER, 1.15],
      [GREY, 1],
      [RUSSET, 0.97],
      [LIGHT, 1],
    ],
  ],
  [
    [-67.2, 41],
    2.2,
    [
      [LIGHT, 1],
      [RUSSET, 1],
      [CHICK, 0.36],
      [CHICK, 0.34],
      [CHICK, 0.36],
    ],
  ],
];

const POND: [Coat, number][] = [
  [{ first: "#a88a66", second: "#6b5138" }, 1.1],
  [{ first: "#fbf6ec", second: "#e6dac6" }, 1.05],
  [{ first: "#a88a66", second: "#5d4631" }, 1],
  [{ first: "#fbf6ec", second: "#e6dac6" }, 1.02],
  [{ first: "#8d7a63", second: "#544332" }, 1],
  [{ first: "#a88a66", second: "#6b5138" }, 0.98],
];

/** Animals by the sound they make. */
export type Voice = "cow" | "goat" | "hen" | "rooster" | "duck";

/** Nothing moves that is farther away than this from the eye, in metres. */
const NEAR = 55;

/** One of the two round posts, one behind the other, that are about as long as an animal. */
interface Post {
  x: number;
  z: number;
  radius: number;
  high: number;
}

const BODIES: Post[] = GRAZERS.flatMap(([kind, x, z, turn, , size = 1]) => {
  const [half, thick, high] = kind === "cow" ? [0.42, 0.36, 1.4] : [0.17, 0.17, 0.6];
  return [-1, 1].map((way) => ({
    x: x + Math.sin(turn) * half * size * way,
    z: z + Math.cos(turn) * half * size * way,
    radius: thick * size,
    high: high * size,
  }));
});

/** The animals of the village, each at home somewhere. */
export class Animals implements Obstacle {
  readonly root = new THREE.Group();
  /** They stop people, not the view. */
  readonly place = this.root;
  readonly boxes: THREE.Box3[] = [];
  readonly ducks: Ducks;
  /** The villagers; hens step out of their way. */
  people: THREE.Object3D[] = [];
  /** At night all of them are in their coops and sheds. */
  night = false;
  private readonly herd = new THREE.Group();
  private readonly grazers: Grazer[] = [];
  private readonly heard: Record<Voice, THREE.Vector3[]>;
  private readonly flocks: { flock: Flock; at: THREE.Vector3 }[] = [];

  constructor(models: BeastModels, straw: THREE.Texture, surface: number, sight: Sight) {
    this.root.add(this.herd);
    for (const [kind, x, z, turn, coat, size] of GRAZERS) {
      const grazer = new Grazer(models, kind, coat, size);
      const { root } = grazer.beast;
      root.position.set(x, 0, z);
      root.rotation.y = turn;
      this.grazers.push(grazer);
      this.herd.add(root);
      root.updateMatrixWorld(true); // a body with bones is measured where they are
      sight.add(root, kind === "cow" ? 110 : 60);
    }
    for (const [at, radius, birds] of FLOCKS) {
      const flock = new Flock(models, at, radius, birds);
      this.flocks.push({ flock, at: new THREE.Vector3(at[0], 0, at[1]) });
      this.root.add(flock.root);
    }
    const homes = (kind: "cow" | "goat") =>
      GRAZERS.filter(([k]) => k === kind).map(([, x, z]) => new THREE.Vector3(x, 0, z));
    const yards = this.flocks.map(({ at }) => at);
    this.heard = {
      cow: homes("cow"),
      goat: homes("goat"),
      hen: yards,
      rooster: yards.filter((_, i) => FLOCKS[i][2].some(([coat]) => coat === ROOSTER)),
      duck: [new THREE.Vector3(45, surface, 47)],
    };
    this.ducks = new Ducks(models, surface, POND);
    this.root.add(this.ducks.root);
    for (const [x, z, size] of STACKS) {
      const stack = createStrawStack(straw);
      stack.position.set(x, 0, z);
      stack.scale.setScalar(size);
      this.root.add(stack);
    }
  }

  addWalls(world: CollisionWorld): void {
    world.addObstacle(this);
    for (const [x, z, size] of STACKS) world.addPost(x, z, 1.5 * size, 3.2 * size);
  }

  /** Cows and goats are in the way, but only while they are there. */
  pushOut(position: THREE.Vector3, radius: number): void {
    if (this.night) return;
    for (const post of BODIES)
      if (position.y < post.high) away(position, post.x, post.z, post.radius + radius);
  }

  /** Where animals of this kind can be heard. */
  voices(voice: Voice): THREE.Vector3[] {
    return this.heard[voice];
  }

  update(dt: number, hero: THREE.Vector3, eye: THREE.Vector3): void {
    this.herd.visible = !this.night;
    for (const grazer of this.night ? [] : this.grazers) {
      const far = grazer.beast.root.position.distanceTo(eye);
      if (far < NEAR) grazer.update(dt, far < 9 ? hero : null);
    }
    for (const { flock, at } of this.flocks) {
      flock.root.visible = !this.night && at.distanceTo(eye) < NEAR;
      if (flock.root.visible) flock.update(dt, hero, this.people, eye);
    }
    this.ducks.root.visible = !this.night && Math.hypot(eye.x - 45, eye.z - 47) < NEAR * 1.4;
    if (this.ducks.root.visible) this.ducks.update(dt, hero);
  }
}
