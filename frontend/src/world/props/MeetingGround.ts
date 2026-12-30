import * as THREE from "three";
import { type Obstacle, away } from "../../engine/Collision";
import { freeMemory } from "../../engine/freeMemory";
import { Halos } from "../bazaar/Halos";
import { Kit, type Look, turned } from "../bazaar/Kit";
import { Cloth, cotton } from "./Cloth";
import { SpeechStage } from "./SpeechStage";
import type { Switched } from "../bazaar/LampLight";
import type { Point } from "../valopur/plan";

type Vec = [x: number, y: number, z: number];

/** The one who speaks stands behind the microphone and looks to the south. */
export const MICROPHONE: Point = [-4, -64.75];
/** Rows of benches with a way between them: the middle of each bench. Three people sit on one. */
const ROWS = [-61.2, -59.4, -57.6];
const SIDES = [-7, -1.6];
const BENCH = { long: 2.7, deep: 0.32, high: 0.45 };
const APART = 0.88;
/** Chairs of the headman and the teacher, and the table before them. */
export const CHAIRS: Point[] = [
  [-7.7, -66.15],
  [-6.5, -66.15],
];
const TABLE = { x: -7.1, z: -65.3, long: 1.7, deep: 0.62, high: 0.76 };
/** Where a lantern stands on that table. */
export const ON_TABLE: Point = [-6.5, -65.3];
/** Four bamboo poles carry the wire with the bulbs. */
const POLES: Point[] = [
  [-10.6, -54.6],
  [-10.2, -66.4],
  [2.2, -66.4],
  [2.6, -54.6],
];
const POLE_HIGH = 3.55;
const SAG = 0.38;
/** Here the wire comes down the last pole: Kalu cuts it. */
export const WIRE_END: Vec = [2.6, 1.3, -54.6];
const BULBS_APART = 1.28;
const BULB_LIGHT = new THREE.Color("#ffc27a");
const LANTERN_LIGHT = new THREE.Color("#ffb06a");
/** The four lanterns in the last part of the film: three in hands, one on the table. */
const LANTERNS: Vec[] = [
  [-7.35, 1.15, -62.9],
  [-6.2, 1.15, -63.1],
  [-1.35, 1.15, -62.9],
  [ON_TABLE[0], 1.02, ON_TABLE[1]],
];
const BAMBOO = "#b9a05c";
const BANNER = { wide: 5.6, high: 1.12, x: -4, y: 2.42, z: -67.55 };

/** Something solid: a box seen from above. */
interface Block {
  x: number;
  z: number;
  wide: number;
  deep: number;
}

/**
 * The first meeting on the school field: benches, a table, a microphone, a banner and a wire
 * with bulbs between bamboo poles. All of it stands there for one day.
 */
export class MeetingGround implements Obstacle {
  readonly root = new THREE.Group();
  readonly place = this.root;
  readonly boxes: THREE.Box3[] = [];
  /** Bulbs and lanterns light the village through its grid of lamps, see LampLight. */
  readonly lamps: [Switched, Switched];
  private readonly ground: (x: number, z: number) => number;
  private readonly blocks: Block[] = [];
  private readonly glass = new THREE.MeshStandardMaterial({
    color: "#efe6d2",
    emissive: BULB_LIGHT,
    emissiveIntensity: 0,
    roughness: 0.2,
  });
  private readonly halos = new Halos();
  private banner: Cloth | null = null;
  private readonly shine: THREE.Group;
  private readonly whole: THREE.Object3D;
  private readonly severed: THREE.Object3D;
  /** Chairs, table and microphone: they stand on the field, or on the stage. */
  private readonly front: THREE.Group;
  private readonly stage: SpeechStage;

  constructor(surfaces: Record<Look, THREE.Material>, ground: (x: number, z: number) => number) {
    this.ground = ground;
    const kit = new Kit();
    for (const z of ROWS) for (const x of SIDES) this.bench(kit, x, z);
    const front = new Kit();
    for (const [x, z] of CHAIRS) this.chair(front, x, z);
    this.table(front);
    this.microphone(front);
    this.cable(kit);
    this.front = front.build(surfaces);
    this.stage = new SpeechStage(surfaces, ground(...MICROPHONE));
    for (const s of [-1, 1]) {
      const x = BANNER.x + s * (BANNER.wide / 2 + 0.12);
      kit.bar("shiny", this.up(x, BANNER.z, -0.3), this.up(x, BANNER.z, 3.25), 0.034, BAMBOO);
      this.blocks.push({ x, z: BANNER.z, wide: 0.08, deep: 0.08 });
    }
    kit.bar("shiny", this.up(BANNER.x - 3.05, BANNER.z, 3.04), this.up(BANNER.x + 3.05, BANNER.z, 3.04), 0.022, BAMBOO);
    for (const [x, z] of POLES) {
      kit.bar("shiny", this.up(x, z, -0.4), this.up(x, z, POLE_HIGH + 0.15), 0.042, BAMBOO);
      kit.bar("paint", this.up(x, z, POLE_HIGH - 0.05), this.up(x, z, POLE_HIGH + 0.03), 0.05, "#26211c");
      this.blocks.push({ x, z, wide: 0.1, deep: 0.1 });
    }
    this.horn(kit);
    const bulbs = this.strings(kit);
    this.root.add(kit.build(surfaces), this.front, this.stage.root, this.bulbs(bulbs));
    this.shine = this.halos.around(bulbs.map((at) => ({ at, color: BULB_LIGHT, size: 1.5 })));
    this.whole = this.wire(surfaces, false);
    this.severed = this.wire(surfaces, true);
    this.root.add(this.shine, this.whole, this.severed);
    for (const mesh of this.root.children) mesh.traverse((o) => (o.castShadow = o !== this.shine));
    this.lamps = [
      { lamps: bulbs.map((at) => ({ at, light: BULB_LIGHT, range: 9.5 })), now: new THREE.Color(0) },
      {
        lamps: LANTERNS.map((at) => ({ at: new THREE.Vector3(...this.up(at[0], at[2], at[1])), light: LANTERN_LIGHT, range: 7.4 })),
        now: new THREE.Color(0),
      },
    ];
    this.root.visible = false;
    this.repair();
  }

  /** Paints the banner; the letters have to be loaded first. */
  async paint(): Promise<void> {
    await document.fonts.load('700 40px "Hind Siliguri"', "ক১");
    const canvas = document.createElement("canvas");
    canvas.width = 1400;
    canvas.height = 280;
    const c = canvas.getContext("2d")!;
    c.fillStyle = "#efe3c4";
    c.fillRect(0, 0, 1400, 280);
    c.fillStyle = "#14563c";
    for (const y of [0, 262]) c.fillRect(0, y, 1400, 18);
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillStyle = "#a81f16";
    c.font = '700 122px "Hind Siliguri", sans-serif';
    c.fillText("গ্রামবাসীর সভা", 700, 112);
    c.fillStyle = "#14563c";
    c.font = '600 50px "Hind Siliguri", sans-serif';
    c.fillText("ভালোপুর উচ্চ বিদ্যালয় মাঠ", 700, 216);
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    const [x, y, z] = this.up(BANNER.x, BANNER.z + 0.04, BANNER.y);
    const { wide, high } = BANNER;
    const across = 37;
    // a little more cloth than there is room, so that the wind can fill it
    this.banner = new Cloth(
      {
        across,
        down: 8,
        place: (u, v, to) =>
          to.set(x + (u - 0.5) * wide, y + (0.5 - v) * high - Math.sin(u * Math.PI) * 0.05, z + Math.sin(u * 19) * 0.05 * (0.2 + v)),
        // it is tied to the poles at both ends, and here and there to the bar above
        held: (i, k) => i === 0 || i === across - 1 || (k === 0 && i % 4 === 0),
        heavy: 1.5,
      },
      cotton(map, 0.35),
    );
    (this.banner.mesh.material as THREE.MeshStandardMaterial).color.set("#c9c2b4");
    this.root.add(this.banner.mesh);
  }

  /** The banner moves in the wind. */
  update(dt: number): void {
    if (this.here) this.banner?.update(dt, []);
  }

  /** The things stand on the field. */
  set here(on: boolean) {
    this.root.visible = on;
    if (!on) {
      this.light(0, 0);
      this.raised = false;
    }
  }

  get here(): boolean {
    return this.root.visible;
  }

  /** Those who speak stand on a wooden stage. */
  set raised(on: boolean) {
    this.stage.root.visible = on;
    this.front.position.y = on ? SpeechStage.high : 0;
  }

  /** So much higher than the field one stands here. */
  over(x: number, z: number): number {
    return this.stage.over(x, z);
  }

  /** How strongly the bulbs and the lanterns shine, 0..1. */
  light(bulbs: number, lanterns: number): void {
    this.lamps[0].now.copy(BULB_LIGHT).multiplyScalar(bulbs * 5);
    this.lamps[1].now.copy(LANTERN_LIGHT).multiplyScalar(lanterns * 3.4);
    this.glass.emissiveIntensity = bulbs * 4;
    this.shine.visible = bulbs > 0.4;
  }

  /** Somebody cuts the wire. */
  cut(): void {
    this.whole.visible = false;
    this.severed.visible = true;
    this.light(0, 0);
  }

  repair(): void {
    this.whole.visible = true;
    this.severed.visible = false;
  }

  /** Where somebody sits: row 0 is the first one, seat 0..5 from the west. */
  seat(row: number, seat: number): Point {
    return [SIDES[seat < 3 ? 0 : 1] + ((seat % 3) - 1) * APART, ROWS[row]];
  }

  pushOut(position: THREE.Vector3, radius: number): void {
    if (!this.root.visible) return;
    for (const { x, z, wide, deep } of this.blocks) {
      const nearX = THREE.MathUtils.clamp(position.x, x - wide / 2, x + wide / 2);
      const nearZ = THREE.MathUtils.clamp(position.z, z - deep / 2, z + deep / 2);
      if (nearX === position.x && nearZ === position.z) {
        // he stands in it: out over the nearer long side
        position.z = z + Math.sign(position.z - z || 1) * (deep / 2 + radius);
      } else away(position, nearX, nearZ, radius);
    }
  }

  dispose(): void {
    freeMemory(this.root);
    this.halos.dispose();
  }

  // ---- the things ----

  /** So high above the ground at this place. */
  private up(x: number, z: number, high: number): Vec {
    return [x, this.ground(x, z) + high, z];
  }

  private bench(kit: Kit, x: number, z: number): void {
    const { long, deep, high } = BENCH;
    const y = this.ground(x, z);
    kit.box("wood", [long, 0.045, deep], [x, y + high - 0.022, z], "#8a6238");
    for (const s of [-1, 1]) {
      const at = x + s * (long / 2 - 0.22);
      for (const t of [-1, 1]) kit.box("wood", [0.06, high, 0.05], [at, y + high / 2 - 0.04, z + t * 0.11], "#6f4c2a");
      kit.box("wood", [0.045, 0.06, 0.2], [at, y + 0.15, z], "#6f4c2a");
    }
    kit.box("wood", [long - 0.5, 0.05, 0.03], [x, y + 0.15, z], "#6f4c2a");
    this.blocks.push({ x, z, wide: long, deep });
  }

  private chair(kit: Kit, x: number, z: number): void {
    const y = this.ground(x, z);
    const color = "#7a4a26";
    kit.box("wood", [0.46, 0.04, 0.44], [x, y + 0.44, z], color);
    for (const s of [-1, 1]) {
      kit.box("wood", [0.045, 0.46, 0.045], [x + s * 0.2, y + 0.21, z + 0.19], color);
      kit.box("wood", [0.045, 0.98, 0.045], [x + s * 0.2, y + 0.47, z - 0.2], color);
    }
    for (const h of [0.62, 0.76, 0.9]) kit.box("wood", [0.4, 0.07, 0.022], [x, y + h, z - 0.2], color);
    this.blocks.push({ x, z, wide: 0.5, deep: 0.48 });
  }

  private table(kit: Kit): void {
    const { x, z, long, deep, high } = TABLE;
    const y = this.ground(x, z);
    for (const s of [-1, 1])
      for (const t of [-1, 1])
        kit.box("wood", [0.06, high, 0.06], [x + s * (long / 2 - 0.08), y + high / 2 - 0.02, z + t * (deep / 2 - 0.08)], "#6f4c2a");
    // a cloth over it that hangs down in front
    const cloth = "#8c2f2a";
    kit.box("paint", [long + 0.04, 0.02, deep + 0.04], [x, y + high, z], cloth);
    kit.box("paint", [long + 0.04, 0.5, 0.012], [x, y + high - 0.25, z + deep / 2 + 0.02], cloth);
    kit.box("paint", [long + 0.045, 0.035, 0.014], [x, y + high - 0.44, z + deep / 2 + 0.021], "#d8b04a");
    for (const s of [-1, 1]) kit.box("paint", [0.012, 0.5, deep + 0.03], [x + s * (long / 2 + 0.02), y + high - 0.25, z], cloth);
    // a jug of water and two glasses
    const jug = turned([[0.001, 0], [0.06, 0], [0.075, 0.05], [0.07, 0.13], [0.045, 0.18], [0.055, 0.215]], 18, 14);
    kit.add("metal", jug, { at: [x - 0.45, y + high + 0.01, z + 0.05], color: "#b8bec2" });
    for (const dx of [-0.22, -0.1])
      kit.bar("metal", [x + dx, y + high + 0.01, z + 0.12], [x + dx, y + high + 0.11, z + 0.12], 0.031, "#c4c9cc", 14);
    this.blocks.push({ x, z, wide: long, deep });
  }

  private microphone(kit: Kit): void {
    const [x, z] = MICROPHONE;
    const black = "#1b1b1d";
    const y = this.ground(x, z);
    kit.add("metal", new THREE.CylinderGeometry(0.13, 0.145, 0.025, 24), { at: [x, y + 0.0125, z], color: black });
    kit.bar("metal", [x, y, z], [x, y + 1.36, z], 0.011, "#55585c", 10);
    const [from, to]: Vec[] = [[x, y + 1.35, z + 0.01], [x, y + 1.43, z - 0.1]];
    kit.bar("paint", from, to, 0.016, black, 12);
    kit.add("metal", new THREE.SphereGeometry(0.029, 16, 12), { at: [x, y + 1.445, z - 0.118], color: "#74787c" });
    this.blocks.push({ x, z, wide: 0.1, deep: 0.1 });
  }

  /** From the microphone it runs along the ground to the pole with the loudspeaker. */
  private cable(kit: Kit): void {
    const [x, z] = MICROPHONE;
    const down: Vec[] = [[x, 0.01, z + 0.1], [x + 1.6, 0.012, z + 0.4], [x + 4, 0.012, z - 0.6], [2.2, 0.012, -66.3]].map(
      ([a, h, b]) => this.up(a, b, h),
    );
    kit.tube("paint", down, 0.006, "#1b1b1d", 5, 30);
  }

  /** মাইক: the grey horn of a loudspeaker, on the pole beside the banner. */
  private horn(kit: Kit): void {
    const [x, z] = POLES[2];
    const [, y] = this.up(x, z, 3.05);
    const turn: Vec = [Math.PI / 2, 0, 0.45];
    kit.add("metal", turned([[0.04, -0.16], [0.045, 0], [0.09, 0.14], [0.17, 0.24], [0.25, 0.3], [0.245, 0.3], [0.15, 0.23], [0.03, 0.02]], 26), {
      at: [x - 0.12, y, z + 0.2],
      turn,
      color: "#9aa0a3",
    });
    kit.bar("metal", [x, y, z], [x - 0.1, y, z + 0.12], 0.018, "#55585c");
  }

  /** The wires between the poles; gives back where the bulbs hang. */
  private strings(kit: Kit): THREE.Vector3[] {
    const bulbs: THREE.Vector3[] = [];
    for (let i = 0; i + 1 < POLES.length; i++) {
      const [a, b] = [POLES[i], POLES[i + 1]].map(([x, z]) => new THREE.Vector3(...this.up(x, z, POLE_HIGH)));
      const long = a.distanceTo(b);
      const on = (k: number) => {
        const p = a.clone().lerp(b, k);
        p.y -= Math.sin(k * Math.PI) * SAG;
        return p;
      };
      kit.tube("paint", Array.from({ length: 13 }, (_, k) => on(k / 12).toArray()), 0.007, "#141210", 5, 48);
      const count = Math.round(long / BULBS_APART) - 1;
      for (let k = 1; k <= count; k++) {
        const p = on(k / (count + 1));
        kit.bar("paint", [p.x, p.y + 0.01, p.z], [p.x, p.y - 0.085, p.z], 0.014, "#1d1a18", 8);
        bulbs.push(p.setY(p.y - 0.12));
      }
    }
    return bulbs;
  }

  private bulbs(at: THREE.Vector3[]): THREE.InstancedMesh {
    const mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.037, 12, 9), this.glass, at.length);
    const m = new THREE.Matrix4();
    at.forEach((p, i) => mesh.setMatrixAt(i, m.makeScale(1, 1.18, 1).setPosition(p)));
    mesh.frustumCulled = false;
    return mesh;
  }

  /** The end of the wire comes down the last pole and goes along the ground to the school. */
  private wire(surfaces: Record<Look, THREE.Material>, cut: boolean): THREE.Group {
    const kit = new Kit();
    const [x, high, z] = WIRE_END;
    const out = x + 0.05;
    const black = "#141210";
    const point = (h: number, dx = 0, dz = 0): Vec => this.up(out + dx, z + dz, h);
    if (cut) {
      kit.tube("paint", [point(POLE_HIGH), point(2.4), point(high + 0.5, 0.012), point(high + 0.22, 0.03, 0.01), point(high + 0.08, 0.07, 0.02)], 0.006, black, 6, 40);
      kit.tube("paint", [point(high - 0.24, 0.11, 0.05), point(high - 0.2, 0.07, 0.03), point(high - 0.3, 0.03), point(0.6), point(0.02), point(0.012, 0.6, -0.4)], 0.006, black, 6, 50);
    } else kit.tube("paint", [point(POLE_HIGH), point(2.4), point(high, 0.012), point(0.6), point(0.02), point(0.012, 0.6, -0.4)], 0.007, black, 6);
    kit.tube("paint", [[3.2, -55], [6, -60], [8, -68], [7.4, -75]].map(([a, b]) => this.up(a, b, 0.012)), 0.007, black, 5);
    return kit.build(surfaces);
  }
}
