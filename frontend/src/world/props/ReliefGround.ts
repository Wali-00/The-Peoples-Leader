import * as THREE from "three";
import { type Obstacle, away } from "../../engine/Collision";
import { freeMemory } from "../../engine/freeMemory";
import { Kit, type Look } from "../bazaar/Kit";
import { sack } from "../bazaar/goods";
import { seededRandom } from "../layout";
import type { Point } from "../valopur/plan";
import { SHED } from "../valopur/structures";
import { picture } from "./HeldSheet";
import { clayStove } from "./clayStove";
import { HAND } from "./paper";
import { type BagPlace, type Print, bagCloth, bagPile, bagShape, spiltRice } from "./riceBags";

/** The places of mission ছ where something stands: the store, the old house at the river, the giving of rice. */
export type Part = "store" | "river" | "gift";

/** The rice has run out of a bag from the store to the van; Shanto follows it. */
export const TRAIL: Point[] = [
  [48.2, -38.9],
  [46.5, -41.3],
  [45.2, -43.7],
  [41.4, -44.3],
  [37.6, -44.1],
  [33.8, -44.5],
  [29.8, -44.2],
  [26, -43],
  [24.9, -39.4],
  [24.7, -35.6],
  [24.2, -32],
  [21.9, -30.2],
];
/** The open sack into which the new rice runs, and its rim. */
export const OPEN_SACK: Point = [57.6, -82.2];
export const RIM = 0.62;
/** The table in front of the Union Parishad where everybody gets his rice. */
export const TABLE: Point = [39.2, -28.5];
const TABLE_SIZE = { long: 1.5, deep: 0.62, high: 0.76 };

/** Granny cooks in her yard; the mouth of the stove looks to the north-west. */
export const STOVE: Point = [-25.5, 64.5];

interface Block {
  x: number;
  z: number;
  wide: number;
  deep: number;
}

const HERS: Block = { x: STOVE[0], z: STOVE[1], wide: 0.56, deep: 0.56 };

/** Everything that stands about in the village for mission ছ; only some parts of it are seen at a time. */
export class ReliefGround implements Obstacle {
  readonly root = new THREE.Group();
  readonly place = this.root;
  readonly boxes: THREE.Box3[] = [];
  /** Shape and looks of the bags, for one that somebody carries. */
  readonly bag = bagShape();
  readonly cloth: Record<Print, THREE.MeshStandardMaterial>;
  private readonly parts: Record<Part, THREE.Group>;
  private readonly blocks: Record<Part, Block[]> = { store: [], river: [], gift: [] };
  private readonly ground: (x: number, z: number) => number;
  private seen: Part[] = [];
  /** The bag that granny gets. */
  private readonly hers: THREE.Mesh;

  static async make(
    surfaces: Record<Look, THREE.Material>,
    ground: (x: number, z: number) => number,
  ): Promise<ReliefGround> {
    await document.fonts.load('700 40px "Hind Siliguri"', "ক১");
    return new ReliefGround(surfaces, ground);
  }

  private constructor(surfaces: Record<Look, THREE.Material>, ground: (x: number, z: number) => number) {
    this.ground = ground;
    this.cloth = { relief: bagCloth("relief"), market: bagCloth("market") };
    this.hers = new THREE.Mesh(this.bag, this.cloth.relief);
    this.hers.position.set(TABLE[0] + 0.4, 0, TABLE[1] + 0.55);
    this.hers.rotation.y = 0.12;
    this.parts = { store: this.store(surfaces), river: this.river(surfaces), gift: this.gift(surfaces) };
    this.gives = false;
    const stove = clayStove();
    stove.position.set(STOVE[0], ground(...STOVE), STOVE[1]);
    stove.rotation.y = -2.5;
    this.root.add(sign(), stove, ...Object.values(this.parts));
    this.show();
  }

  /** Only these parts are there. */
  show(...parts: Part[]): void {
    this.seen = parts;
    for (const [name, group] of Object.entries(this.parts)) group.visible = parts.includes(name as Part);
  }

  /** Granny gets her bag: it stands before the table. */
  set gives(on: boolean) {
    this.hers.visible = on;
  }

  pushOut(position: THREE.Vector3, radius: number): void {
    for (const { x, z, wide, deep } of [HERS, ...this.seen.flatMap((part) => this.blocks[part])]) {
      const nearX = THREE.MathUtils.clamp(position.x, x - wide / 2, x + wide / 2);
      const nearZ = THREE.MathUtils.clamp(position.z, z - deep / 2, z + deep / 2);
      if (nearX === position.x && nearZ === position.z) position.z = z + (deep / 2 + radius) * Math.sign(position.z - z || 1);
      else away(position, nearX, nearZ, radius);
    }
  }

  dispose(): void {
    freeMemory(this.root);
  }

  // ---- the parts ----

  /** The store is nearly empty: two bags are left, and rice lies on the ground. */
  private store(surfaces: Record<Look, THREE.Material>): THREE.Group {
    const group = new THREE.Group();
    const kit = new Kit();
    const [x, z] = [SHED[2] - 0.95, SHED[1] + 1.05];
    pallet(kit, x, z);
    pallet(kit, x, z + 2.4);
    this.blocks.store.push({ x, z, wide: 1.2, deep: 1 }, { x, z: z + 2.4, wide: 1.2, deep: 1 });
    group.add(
      kit.build(surfaces),
      this.pile("relief", [
        { at: [x, 0.24, z - 0.2], turn: Math.PI / 2, lies: true },
        { at: [x + 0.05, 0.24, z + 0.3], turn: Math.PI / 2 + 0.1, lies: true },
      ]),
      spiltRice(this.trail()),
    );
    return shaded(group);
  }

  /** Patches of rice from the store to the van: thin ones all along, bigger ones at the corners. */
  private trail(): [number, number, number, number][] {
    const random = seededRandom(41);
    const patches: [number, number, number, number][] = [
      [48.9, 0.1, -40.2, 1.3],
      [49.2, 0.1, -38.4, 0.9],
    ];
    TRAIL.forEach(([x, z], i) => {
      patches.push([x, this.ground(x, z), z, 0.95]);
      const next = TRAIL[i + 1];
      if (!next) return;
      const steps = Math.floor(Math.hypot(next[0] - x, next[1] - z) / 0.75);
      for (let k = 1; k < steps; k++) {
        const px = x + ((next[0] - x) * k) / steps + (random() - 0.5) * 0.3;
        const pz = z + ((next[1] - z) * k) / steps + (random() - 0.5) * 0.3;
        patches.push([px, this.ground(px, pz), pz, 0.3 + random() * 0.25]);
      }
    });
    return patches;
  }

  /** In front of the old house: bags of the relief, new bags, and the sack between them. */
  private river(surfaces: Record<Look, THREE.Material>): THREE.Group {
    const group = new THREE.Group();
    const kit = new Kit();
    const [sx, sz] = OPEN_SACK;
    sack(kit, sx, 0, sz, () => 0.4, "#efe6cc");
    this.blocks.river.push({ x: sx, z: sz, wide: 0.6, deep: 0.6 });
    const old: BagPlace[] = [
      { at: [55.2, 0, -83.6], turn: 0.35 },
      { at: [55.75, 0, -83.8], turn: 0.15 },
      { at: [56.3, 0, -83.75], turn: -0.1 },
      { at: [55.35, 0, -84.15], turn: 1.4, lies: true },
      { at: [55.5, 0.2, -84.2], turn: 1.6, lies: true },
    ];
    const fresh: BagPlace[] = [
      { at: [60.6, 0, -83.7], turn: -0.3 },
      { at: [61.15, 0, -83.5], turn: -0.45 },
      { at: [61.65, 0, -83.2], turn: -0.6 },
      { at: [60.9, 0, -84.2], turn: -1.5, lies: true },
    ];
    this.blocks.river.push({ x: 55.8, z: -83.9, wide: 1.7, deep: 0.9 }, { x: 61.2, z: -83.6, wide: 1.6, deep: 1 });
    group.add(
      kit.build(surfaces),
      this.pile("relief", old),
      this.pile("market", fresh),
      spiltRice([[sx, 0, sz, 1.4], [sx - 0.5, 0, sz + 0.4, 0.8]]),
    );
    return shaded(group);
  }

  /** The table of the secretary, and the bags that have come back. */
  private gift(surfaces: Record<Look, THREE.Material>): THREE.Group {
    const group = new THREE.Group();
    const kit = new Kit();
    const [x, z] = TABLE;
    const { long, deep, high } = TABLE_SIZE;
    const wood = "#7a4f2c";
    kit.box("wood", [long, 0.04, deep], [x, high - 0.02, z], wood);
    for (const s of [-1, 1])
      for (const t of [-1, 1])
        kit.box("wood", [0.06, high - 0.04, 0.06], [x + s * (long / 2 - 0.07), (high - 0.04) / 2, z + t * (deep / 2 - 0.07)], "#5f3c20");
    kit.box("wood", [long - 0.1, 0.1, 0.025], [x, high - 0.09, z + deep / 2 - 0.05], "#5f3c20");
    this.blocks.gift.push({ x, z, wide: long, deep }, { x: 41.6, z: -28.9, wide: 1.7, deep: 1.3 });
    const bags: BagPlace[] = [];
    for (let row = 0; row < 3; row++)
      for (let layer = 0; layer < 3; layer++)
        bags.push({ at: [41.1 + row * 0.5, layer * 0.2, -29.2], turn: (layer % 2) * 0.06 - 0.03, lies: true });
    bags.push({ at: [40.95, 0, -28.1], turn: 0.1 }, { at: [41.5, 0, -28.15], turn: -0.12 }, { at: [42.05, 0, -28.1], turn: 0.05 });
    group.add(kit.build(surfaces), this.pile("relief", bags), this.hers);
    return shaded(group);
  }

  private pile(print: Print, places: BagPlace[]): THREE.InstancedMesh {
    return bagPile(this.bag, this.cloth[print], places);
  }
}

function shaded(group: THREE.Group): THREE.Group {
  group.traverse((o) => {
    o.castShadow = true;
    o.receiveShadow = true;
  });
  return group;
}

/** Boards that keep the bags off the floor. */
function pallet(kit: Kit, x: number, z: number): void {
  for (const s of [-1, 0, 1]) kit.box("wood", [0.09, 0.09, 1], [x + s * 0.5, 0.145, z], "#7d6240");
  for (let i = 0; i < 6; i++) kit.box("wood", [1.15, 0.022, 0.13], [x, 0.2, z - 0.42 + i * 0.168], i % 2 ? "#a3855a" : "#8f7048");
}

/** The board over the open side of the store; it stays there also without the mission. */
function sign(): THREE.Mesh {
  const [x0, z0, , z1] = SHED;
  const map = picture(1024, 200, "#1d4f7a", (c) => {
    c.strokeStyle = "#e8e2cf";
    c.lineWidth = 8;
    c.strokeRect(14, 14, 996, 172);
    c.fillStyle = "#f4efdf";
    c.textAlign = "center";
    c.font = `700 104px ${HAND}`;
    c.fillText("ত্রাণের গুদাম", 512, 134);
  });
  const board = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 0.5, 0.03),
    new THREE.MeshStandardMaterial({ map, roughness: 0.7 }),
  );
  board.rotation.y = -Math.PI / 2;
  board.position.set(x0 - 0.1, 2.42, (z0 + z1) / 2);
  board.castShadow = true;
  return board;
}
