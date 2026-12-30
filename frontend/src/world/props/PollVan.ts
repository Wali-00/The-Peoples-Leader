import * as THREE from "three";
import type { ElectionSymbol } from "../../game/missions/nomination";
import { SYMBOL_NAMES } from "../../game/missions/nomination";
import { paintSymbol } from "../../game/missions/symbolArt";
import { Kit, type Look } from "../bazaar/Kit";
import { PLATFORM } from "../bazaar/vehicles";
import { CargoVan } from "./CargoVan";
import { picture } from "./HeldSheet";

const { high } = PLATFORM;
/** The box of cloth behind those who sit on the van: its middle, and half its sides. */
const BOX = { z: -0.78, wide: 0.5, long: 0.48, low: high + 0.05, top: high + 0.62 };
/** Four bamboo poles carry the strings with the paper flags. */
const POLES = high + 1.1;
const CLOTH = "#f3ead0";
const INK = "#a3201a";
const FLAGS = ["#c62f25", "#e7b32c", "#2f7d4f", "#2a5fa5", "#e9e2d0"];

/** The van of the campaign: his symbol on three sides, two horns of the loudspeaker, and paper flags. */
export class PollVan extends CargoVan {
  /** Everything that rocks on the platform when it drives. */
  private readonly tower = new THREE.Group();
  private readonly flags: THREE.InstancedMesh;
  private readonly hung: { at: THREE.Vector3; turned: number; beat: number }[] = [];
  /** The cloth on its sides, and the one before and behind. */
  private readonly banners = [banner(), banner()];
  private readonly spot = new THREE.Object3D();
  private time = 0;

  constructor(surfaces: Record<Look, THREE.Material>) {
    super(surfaces, 23);
    const kit = new Kit();
    const { z, wide, long, low, top } = BOX;
    const bamboo = "#b8985a";
    for (const s of [-1, 1])
      for (const e of [-1, 1]) kit.bar("shiny", [s * wide, 0, z + e * long], [s * wide, POLES - high, z + e * long], 0.017, bamboo, 8);
    for (const y of [low - high, top - high]) {
      for (const s of [-1, 1]) kit.bar("shiny", [s * wide, y, z - long], [s * wide, y, z + long], 0.013, bamboo, 6);
      for (const e of [-1, 1]) kit.bar("shiny", [-wide, y, z + e * long], [wide, y, z + e * long], 0.013, bamboo, 6);
    }
    // the battery and the amplifier
    kit.box("shiny", [0.34, 0.2, 0.18], [-0.18, 0.1, z - 0.1], "#23272b");
    kit.box("metal", [0.32, 0.12, 0.26], [0.2, 0.06, z - 0.1], "#8e9498");
    kit.bar("shiny", [0, top - high, z], [0, top - high + 0.16, z], 0.02, "#30353a", 8);
    kit.bar("wood", [-wide, top - high + 0.015, z], [wide, top - high + 0.015, z], 0.022, "#8a6a44", 6);
    for (const way of [1, -1]) horn(kit, [0, top - high + 0.21, z + way * 0.06], way);
    this.tower.add(kit.build(surfaces));

    const [sides, rear] = this.banners.map((map) => new THREE.MeshStandardMaterial({ map, roughness: 0.92 }));
    const [across, up] = [long * 2 - 0.05, top - low - 0.03];
    const middle = (low + top) / 2 - high;
    for (const s of [-1, 1]) this.tower.add(panel(across, up, sides, [s * (wide + 0.02), middle, z], (s * Math.PI) / 2));
    this.tower.add(panel(wide * 2 - 0.05, up, rear, [0, middle, z - long - 0.02], Math.PI));
    this.tower.add(panel(wide * 2 - 0.05, up, rear, [0, middle, z + long + 0.02], 0));

    this.hang();
    const flag = new THREE.BufferGeometry();
    flag.setAttribute("position", new THREE.Float32BufferAttribute([-0.055, 0, 0, 0.055, 0, 0, 0, -0.13, 0], 3));
    flag.computeVertexNormals();
    this.flags = new THREE.InstancedMesh(flag, new THREE.MeshStandardMaterial({ roughness: 0.9, side: THREE.DoubleSide }), this.hung.length);
    this.hung.forEach((_, i) => this.flags.setColorAt(i, new THREE.Color(FLAGS[i % FLAGS.length])));
    this.flags.frustumCulled = false;
    this.tower.add(this.flags);
    this.tower.position.y = high;
    this.root.add(this.tower);
    this.flutter(0);
    this.finished();
  }

  /** The strings between the poles, a little lower in their middle. */
  private hang(): void {
    const { z, wide, long } = BOX;
    const corners: [number, number][] = [[-wide, z - long], [wide, z - long], [wide, z + long], [-wide, z + long]];
    const each = 7;
    corners.forEach(([ax, az], i) => {
      const [bx, bz] = corners[(i + 1) % 4];
      for (let k = 0; k < each; k++) {
        const t = (k + 0.5) / each;
        const y = POLES - high - 0.02 - Math.sin(t * Math.PI) * 0.07;
        const at = new THREE.Vector3(ax + (bx - ax) * t, y, az + (bz - az) * t);
        this.hung.push({ at, turned: i % 2 ? Math.PI / 2 : 0, beat: i * 1.7 + k * 0.9 });
      }
    });
  }

  /** His symbol, and what to do with it. The pictures stay the same ones: the graphics card has them already. */
  async show(symbol: ElectionSymbol): Promise<void> {
    await document.fonts.load('700 96px "Hind Siliguri"', "শান্ত");
    for (const map of this.banners) {
      paintBanner((map.image as HTMLCanvasElement).getContext("2d")!, symbol);
      map.needsUpdate = true;
    }
  }

  /** How the tower leans when it drives. */
  sway(lean: number): void {
    this.tower.rotation.z = lean * 0.5;
  }

  /** The wind in the paper flags. */
  flutter(dt: number): void {
    const { spot, flags } = this;
    this.time += dt;
    this.hung.forEach(({ at, turned, beat }, i) => {
      spot.position.copy(at);
      spot.rotation.set(0.12 + Math.sin(this.time * 5 + beat) * 0.3, turned, Math.sin(this.time * 3.7 + beat * 2) * 0.12, "YXZ");
      spot.updateMatrix();
      flags.setMatrixAt(i, spot.matrix);
    });
    flags.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    for (const map of this.banners) map.dispose();
    this.flags.dispose();
  }
}

const WIDE = 720;
const HIGH = 440;
const banner = () => picture(WIDE, HIGH, CLOTH, () => {});

function paintBanner(c: CanvasRenderingContext2D, symbol: ElectionSymbol): void {
  c.fillStyle = CLOTH;
  c.fillRect(0, 0, WIDE, HIGH);
  c.strokeStyle = c.fillStyle = INK;
  c.lineWidth = 12;
  c.strokeRect(16, 16, WIDE - 32, HIGH - 32);
  c.textAlign = "center";
  c.font = '700 74px "Hind Siliguri", sans-serif';
  c.fillText("চেয়ারম্যান পদে শান্ত", WIDE / 2, 100, WIDE - 80);
  paintSymbol(c, symbol, WIDE / 2 - 105, 124, 210, INK, CLOTH);
  c.fillStyle = "#1c3f7a";
  c.font = '700 70px "Hind Siliguri", sans-serif';
  c.fillText(`${SYMBOL_NAMES[symbol]} মার্কায় ভোট দিন`, WIDE / 2, 398, WIDE - 80);
}

/** A piece of cloth that hangs between the poles and looks to one side. */
function panel(wide: number, tall: number, material: THREE.Material, [x, y, z]: [number, number, number], turned: number): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(wide, tall), material);
  mesh.position.set(x, y, z);
  mesh.rotation.y = turned;
  mesh.receiveShadow = true;
  return mesh;
}

/** The horn of a loudspeaker; way: 1 = it looks ahead. */
function horn(kit: Kit, [x, y, z]: [number, number, number], way: number): void {
  const curve = [[0.03, 0], [0.036, 0.1], [0.055, 0.2], [0.1, 0.29], [0.17, 0.35], [0.178, 0.352]].map(([r, l]) => new THREE.Vector2(r, l));
  const inside = curve.map(({ x: r, y: l }) => new THREE.Vector2(Math.max(0.004, r - 0.008), l)).reverse();
  kit.add("shiny", new THREE.LatheGeometry([...curve, ...inside], 28), {
    at: [x, y, z],
    turn: [(way * Math.PI) / 2, 0, 0],
    color: "#c9ccc4",
  });
  kit.add("shiny", new THREE.CylinderGeometry(0.06, 0.06, 0.1, 18), { at: [x, y, z], turn: [Math.PI / 2, 0, 0], color: "#3b4146" });
}
