import * as THREE from "three";
import { type Obstacle, away } from "../../engine/Collision";
import { freeMemory } from "../../engine/freeMemory";
import { Kit, type Look } from "../bazaar/Kit";
import type { Point } from "../valopur/plan";
import { Cloth, type Walker, cotton } from "./Cloth";
import { picture } from "./HeldSheet";

type Vec = [x: number, y: number, z: number];

/** Something solid: a box seen from above. */
interface Block {
  x: number;
  z: number;
  wide: number;
  deep: number;
}

const BAMBOO = "#b9a05c";
const TABLE = { x: -4.6, z: -62, wide: 0.64, long: 1.8, high: 0.76 };
/** The ballot box on its little table. */
const BOX = { x: -4.5, z: -64.5, wide: 0.4, high: 0.46, table: 0.62 };
/** So deep the papers lie in it when it is full. */
const FULL = 0.3;
const PAPERS = 90;
/** Behind this cloth nobody sees whom somebody votes for. It is open to the west. */
export const BOOTH = { west: -4.3, east: -2.7, north: -67.3, south: -65.9, low: 0.42, high: 1.98 };
/** The two rails of bamboo between which people wait. */
const RAILS = { from: -2.1, to: 4.3, z: [-62.9, -61.1], high: 0.86, posts: 5 };
/** The banner between two poles, behind the table. */
const BANNER = { x: -7.7, z: -63.2, wide: 4.6, high: 1, y: 2.55 };

/** The place for the election on the school field: table, ballot box, booth, rails and a banner. */
export class VotePlace implements Obstacle {
  readonly root = new THREE.Group();
  readonly place = this.root;
  readonly boxes: THREE.Box3[] = [];
  /** Whoever is in the booth; the cloth does not go through him. */
  inside: Walker[] = [];
  private readonly rails = new THREE.Group();
  private readonly ground: (x: number, z: number) => number;
  private readonly blocks: Block[] = [];
  private readonly railing: Block[] = [];
  private readonly papers: THREE.InstancedMesh;
  private readonly cloths: Cloth[] = [];
  private title: THREE.CanvasTexture | null = null;

  constructor(surfaces: Record<Look, THREE.Material>, ground: (x: number, z: number) => number) {
    this.ground = ground;
    const kit = new Kit();
    this.table(kit);
    this.boxTable(kit);
    this.booth(kit);
    for (const s of [-1, 1]) this.pole(kit, BANNER.x, BANNER.z + s * (BANNER.wide / 2 + 0.12), 3.2, 0.036);
    kit.bar("shiny", this.up(BANNER.x, BANNER.z - 2.5, 3.08), this.up(BANNER.x, BANNER.z + 2.5, 3.08), 0.022, BAMBOO);
    const railing = new Kit();
    this.railings(railing);
    this.rails.add(railing.build(surfaces));
    this.root.add(kit.build(surfaces), this.rails);
    this.root.traverse((o) => {
      o.castShadow = o.receiveShadow = true;
    });
    this.papers = this.heap();
    this.root.add(this.papers, ...this.ballotBox());
    this.fill(0.2);
    this.root.visible = false;
  }

  /** Paints the banner and hangs the cloth; the letters have to be loaded first. */
  async paint(): Promise<void> {
    await document.fonts.load('700 40px "Hind Siliguri"', "ক১");
    const map = picture(1380, 300, "#efe8d4", () => {});
    this.title = map;
    this.calls("ভালোপুর ইউনিয়ন পরিষদ নির্বাচন");
    const { x, z, y, wide, high } = BANNER;
    const [, base] = this.up(x, z, 0);
    const across = 31;
    this.hang(
      across,
      8,
      (u, v, to) =>
        to.set(x + 0.04 + Math.sin(u * 19) * 0.04 * (0.2 + v), base + y + (0.5 - v) * high - Math.sin(u * Math.PI) * 0.04, z + (0.5 - u) * wide),
      (i, k) => i === 0 || i === across - 1 || (k === 0 && i % 4 === 0),
      map,
    );
    this.hangBooth();
  }

  /** The banner says which election it is. */
  calls(election: string): void {
    const map = this.title!;
    const c = (map.image as HTMLCanvasElement).getContext("2d")!;
    c.fillStyle = "#efe8d4";
    c.fillRect(0, 0, 1380, 300);
    c.fillStyle = "#14563c";
    for (const y of [0, 282]) c.fillRect(0, y, 1380, 18);
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.font = '700 132px "Hind Siliguri", sans-serif';
    c.fillText("ভোট কেন্দ্র", 690, 112);
    c.fillStyle = "#a81f16";
    c.font = '600 54px "Hind Siliguri", sans-serif';
    c.fillText(election, 690, 226);
    map.needsUpdate = true;
  }

  /** The things stand on the field. */
  set here(on: boolean) {
    this.root.visible = on;
  }

  get here(): boolean {
    return this.root.visible;
  }

  /** The rails are taken away when nobody has to wait any more. */
  set railed(on: boolean) {
    this.rails.visible = on;
  }

  /** How full the box is, 0..1. */
  fill(part: number): void {
    this.papers.count = Math.round(PAPERS * THREE.MathUtils.clamp(part, 0.06, 1));
  }

  /** The middle of the slot in the lid. */
  get slot(): THREE.Vector3 {
    return new THREE.Vector3(...this.up(BOX.x, BOX.z, BOX.table + BOX.high + 0.03));
  }

  /** Nobody may fall on these: the corners of table and booth, and the posts of the rails. */
  get corners(): THREE.Vector3[] {
    const blocks = this.rails.visible ? [...this.blocks, ...this.railing] : this.blocks;
    return blocks.map(({ x, z }) => new THREE.Vector3(...this.up(x, z, 0)));
  }

  /** The cloth moves in the wind. */
  update(dt: number): void {
    if (this.here) for (const cloth of this.cloths) cloth.update(dt, this.inside);
  }

  pushOut(position: THREE.Vector3, radius: number): void {
    if (!this.root.visible) return;
    for (const block of this.blocks) this.keepOut(block, position, radius);
    if (this.rails.visible) for (const block of this.railing) this.keepOut(block, position, radius);
  }

  private keepOut({ x, z, wide, deep }: Block, position: THREE.Vector3, radius: number): void {
    const nearX = THREE.MathUtils.clamp(position.x, x - wide / 2, x + wide / 2);
    const nearZ = THREE.MathUtils.clamp(position.z, z - deep / 2, z + deep / 2);
    if (nearX !== position.x || nearZ !== position.z) return away(position, nearX, nearZ, radius);
    // he stands in it: out over the nearer side
    const [dx, dz] = [position.x - x, position.z - z];
    if (wide / 2 - Math.abs(dx) < deep / 2 - Math.abs(dz)) position.x = x + (Math.sign(dx) || 1) * (wide / 2 + radius);
    else position.z = z + (Math.sign(dz) || 1) * (deep / 2 + radius);
  }

  dispose(): void {
    freeMemory(this.root);
  }

  // ---- the things ----

  /** So high above the ground at this place. */
  private up(x: number, z: number, high: number): Vec {
    return [x, this.ground(x, z) + high, z];
  }

  private pole(kit: Kit, x: number, z: number, high: number, thick: number): void {
    kit.bar("shiny", this.up(x, z, -0.3), this.up(x, z, high), thick, BAMBOO);
    this.blocks.push({ x, z, wide: thick * 2, deep: thick * 2 });
  }

  /** The table of the teacher: the voter list, the ballots, the ink and the stamps. */
  private table(kit: Kit): void {
    const { x, z, wide, long, high } = TABLE;
    const y = this.ground(x, z);
    for (const s of [-1, 1])
      for (const t of [-1, 1])
        kit.box("wood", [0.06, high, 0.06], [x + s * (wide / 2 - 0.08), y + high / 2 - 0.02, z + t * (long / 2 - 0.1)], "#6f4c2a");
    const cloth = "#2c5a48";
    kit.box("paint", [wide + 0.04, 0.02, long + 0.04], [x, y + high, z], cloth);
    kit.box("paint", [0.012, 0.52, long + 0.04], [x + wide / 2 + 0.02, y + high - 0.26, z], cloth);
    kit.box("paint", [0.014, 0.035, long + 0.045], [x + wide / 2 + 0.021, y + high - 0.46, z], "#d8b04a");
    for (const s of [-1, 1]) kit.box("paint", [wide + 0.03, 0.52, 0.012], [x, y + high - 0.26, z + s * (long / 2 + 0.02)], cloth);
    const top = y + high + 0.01;
    // the open list
    for (const s of [-1, 1]) {
      kit.box("paint", [0.3, 0.016, 0.21], [x - 0.08, top + 0.008, z + 0.5 + s * 0.107], "#efe9da");
      for (let i = 0; i < 9; i++) kit.box("paint", [0.003, 0.001, 0.17], [x - 0.2 + i * 0.03, top + 0.0168, z + 0.5 + s * 0.107], "#6a7488");
    }
    // ballots, a pad with ink, and two stamps
    kit.box("paint", [0.12, 0.05, 0.2], [x - 0.04, top + 0.025, z - 0.1], "#f1eee4");
    kit.box("paint", [0.12, 0.022, 0.09], [x + 0.02, top + 0.011, z - 0.45], "#22262c");
    kit.box("paint", [0.1, 0.004, 0.07], [x + 0.02, top + 0.023, z - 0.45], "#37358c");
    for (const dz of [-0.62, -0.7]) {
      kit.bar("wood", [x - 0.05, top, z + dz], [x - 0.05, top + 0.018, z + dz], 0.022, "#7a4a26", 14);
      kit.bar("wood", [x - 0.05, top + 0.018, z + dz], [x - 0.05, top + 0.075, z + dz], 0.01, "#7a4a26", 10);
      kit.add("wood", new THREE.SphereGeometry(0.017, 12, 10), { at: [x - 0.05, top + 0.082, z + dz], color: "#7a4a26" });
    }
    this.blocks.push({ x, z, wide: wide + 0.06, deep: long + 0.06 });
  }

  private boxTable(kit: Kit): void {
    const { x, z, table } = BOX;
    const y = this.ground(x, z);
    kit.box("wood", [0.6, 0.035, 0.62], [x, y + table - 0.018, z], "#8a6238");
    for (const s of [-1, 1])
      for (const t of [-1, 1]) kit.box("wood", [0.05, table, 0.05], [x + s * 0.25, y + table / 2 - 0.03, z + t * 0.26], "#6f4c2a");
    for (const t of [-1, 1]) kit.box("wood", [0.5, 0.05, 0.025], [x, y + 0.18, z + t * 0.26], "#6f4c2a");
    this.blocks.push({ x, z, wide: 0.62, deep: 0.64 });
  }

  /** A box of clear plastic with a lid, a slot and four seals: everybody sees that it was empty at first. */
  private ballotBox(): THREE.Object3D[] {
    const { x, z, wide, high, table } = BOX;
    const [, y] = this.up(x, z, table);
    const clear = new THREE.MeshStandardMaterial({
      color: "#dfe9ee",
      transparent: true,
      opacity: 0.26,
      roughness: 0.12,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const walls = new THREE.Mesh(new THREE.BoxGeometry(wide, high, wide), clear);
    walls.position.set(x, y + high / 2, z);
    const lid = new THREE.MeshStandardMaterial({ color: "#1d5f94", roughness: 0.42 });
    const dark = new THREE.MeshStandardMaterial({ color: "#0b1116", roughness: 0.9 });
    const seal = new THREE.MeshStandardMaterial({ color: "#d8a21c", roughness: 0.5 });
    const part = (size: Vec, at: Vec, material: THREE.Material): THREE.Mesh => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
      mesh.position.set(x + at[0], y + at[1], z + at[2]);
      mesh.castShadow = true;
      return mesh;
    };
    const edge = wide / 2;
    return [
      walls,
      part([wide + 0.03, 0.03, wide + 0.03], [0, high + 0.013, 0], lid),
      part([wide + 0.03, 0.05, 0.02], [0, high - 0.012, edge + 0.008], lid),
      part([wide + 0.03, 0.05, 0.02], [0, high - 0.012, -edge - 0.008], lid),
      part([0.02, 0.05, wide + 0.03], [edge + 0.008, high - 0.012, 0], lid),
      part([0.02, 0.05, wide + 0.03], [-edge - 0.008, high - 0.012, 0], lid),
      part([0.022, 0.004, 0.17], [0, high + 0.029, 0], dark),
      part([wide + 0.02, 0.02, wide + 0.02], [0, 0.011, 0], lid),
      ...[-1, 1].flatMap((s) => [-1, 1].map((t) => part([0.012, 0.07, 0.022], [s * (edge + 0.02), high - 0.03, t * 0.12], seal))),
    ];
  }

  /** The folded ballots in the box. */
  private heap(): THREE.InstancedMesh {
    const { x, z, wide, table } = BOX;
    const [, y] = this.up(x, z, table);
    const mesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.1, 0.006, 0.055),
      new THREE.MeshStandardMaterial({ color: "#f2eee2", roughness: 0.9 }),
      PAPERS,
    );
    const at = new THREE.Object3D();
    const some = (i: number, k: number) => {
      const n = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
      return n - Math.floor(n) - 0.5;
    };
    const room = wide - 0.15;
    for (let i = 0; i < PAPERS; i++) {
      at.position.set(x + some(i, 1) * room, y + 0.03 + (i / PAPERS) * FULL, z + some(i, 2) * room);
      at.rotation.set(some(i, 3) * 0.7, some(i, 4) * 6, some(i, 5) * 0.7);
      at.updateMatrix();
      mesh.setMatrixAt(i, at.matrix);
    }
    mesh.frustumCulled = false;
    return mesh;
  }

  private booth(kit: Kit): void {
    const { west, east, north, south, high } = BOOTH;
    for (const x of [west, east]) for (const z of [north, south]) this.pole(kit, x, z, high + 0.08, 0.026);
    for (const z of [north, south]) kit.bar("shiny", this.up(west, z, high), this.up(east, z, high), 0.016, BAMBOO);
    kit.bar("shiny", this.up(east, north, high), this.up(east, south, high), 0.016, BAMBOO);
    // a board to write on
    const [mx, mz] = [(west + east) / 2, (north + south) / 2];
    kit.box("wood", [0.36, 0.03, south - north - 0.1], [east - 0.22, this.ground(east, mz) + 1, mz], "#8a6238");
    this.blocks.push(
      { x: mx, z: north, wide: east - west, deep: 0.05 },
      { x: mx, z: south, wide: east - west, deep: 0.05 },
      { x: east - 0.2, z: mz, wide: 0.42, deep: south - north },
    );
  }

  /** Three walls of cloth, open to the west. They do not reach the ground. */
  private hangBooth(): void {
    const { west, east, north, south, low, high } = BOOTH;
    const map = picture(256, 256, "#7b8f6a", (c) => {
      c.fillStyle = "rgba(240,232,200,0.35)";
      for (let i = 0; i < 256; i += 32) c.fillRect(i, 0, 9, 256);
      c.fillStyle = "rgba(60,40,20,0.18)";
      c.fillRect(0, 226, 256, 12);
    });
    const y = this.ground((west + east) / 2, (north + south) / 2);
    const walls: [Point, Point][] = [
      [[west, south], [east, south]],
      [[east, south], [east, north]],
      [[east, north], [west, north]],
    ];
    for (const [[ax, az], [bx, bz]] of walls) {
      const across = 13;
      this.hang(
        across,
        9,
        (u, v, to) => {
          const fold = Math.sin(u * 28) * 0.02 * (0.3 + v);
          const alongX = az === bz;
          to.set(ax + (bx - ax) * u + (alongX ? 0 : fold), y + high - (high - low) * v, az + (bz - az) * u + (alongX ? fold : 0));
        },
        (i, k) => k === 0 || ((i === 0 || i === across - 1) && k % 4 === 0),
        map,
        2,
      );
    }
  }

  private hang(
    across: number,
    down: number,
    place: (u: number, v: number, to: THREE.Vector3) => void,
    held: (i: number, k: number) => boolean,
    map: THREE.Texture,
    heavy = 1.5,
  ): void {
    const cloth = new Cloth({ across, down, place, held, heavy }, cotton(map, 0.3));
    (cloth.mesh.material as THREE.MeshStandardMaterial).color.set("#cfc9bc");
    this.cloths.push(cloth);
    this.root.add(cloth.mesh);
  }

  private railings(kit: Kit): void {
    const { from, to, z: sides, high, posts } = RAILS;
    for (const z of sides) {
      for (let i = 0; i < posts; i++) {
        const x = from + ((to - from) * i) / (posts - 1);
        kit.bar("shiny", this.up(x, z, -0.3), this.up(x, z, high + 0.07), 0.026, BAMBOO);
        this.railing.push({ x, z, wide: 0.3, deep: 0.06 });
      }
      for (const h of [high, high * 0.5]) kit.bar("shiny", this.up(from - 0.1, z, h), this.up(to + 0.1, z, h), 0.02, BAMBOO);
      this.railing.push({ x: (from + to) / 2, z, wide: to - from + 0.2, deep: 0.05 });
    }
  }
}
