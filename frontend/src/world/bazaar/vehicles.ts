import * as THREE from "three";
import { AssetLoader } from "../../engine/AssetLoader";
import { seededRandom } from "../layout";
import { Kit, type Look } from "./Kit";

type Materials = Record<Look, THREE.Material>;

/** Black paint of the frames. */
const FRAME = "#1f2326";

/** A bicycle wheel standing in the YZ plane, with real spokes. */
export function bicycleWheel(kit: Kit, radius: number): void {
  const ring = (r: number, thick: number, look: Look, color: string) =>
    kit.add(look, new THREE.TorusGeometry(r, thick, 8, 36), {
      turn: [0, Math.PI / 2, 0],
      color,
    });
  ring(radius - 0.018, 0.019, "paint", "#1b1a19");
  ring(radius - 0.045, 0.011, "metal", "#b9bdc2");
  kit.bar("metal", [-0.05, 0, 0], [0.05, 0, 0], 0.026, "#a4a8ad", 10);
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    const x = i % 2 ? 0.035 : -0.035;
    kit.bar(
      "metal",
      [x, Math.cos(a) * 0.02, Math.sin(a) * 0.02],
      [0, Math.cos(a) * (radius - 0.05), Math.sin(a) * (radius - 0.05)],
      0.0028,
      "#c9cdd2",
      4,
    );
  }
}

/**
 * A tricycle with a driver in front: what rickshaw and van have in common. It drives
 * towards +Z, the wheels touch y = 0.
 */
export abstract class Tricycle {
  readonly root = new THREE.Group();
  /** Where the driver sits, and where the pedals turn. */
  static readonly SADDLE = new THREE.Vector3(0, 0.95, 0.62);
  static readonly CRANK = new THREE.Vector3(0, 0.33, 0.86);
  static readonly CRANK_LENGTH = 0.17;
  static readonly GRIPS = new THREE.Vector3(0.27, 1.07, 1.12);
  /** Turn of the pedals in radians. */
  crank = 0;
  private readonly wheels: THREE.Object3D[] = [];
  private readonly pedals: THREE.Group;

  constructor(materials: Materials, seed: number) {
    const kit = new Kit();
    this.front(kit);
    this.load(kit, seededRandom(seed));
    this.root.add(kit.build(materials));
    this.pedals = this.turning(kit, materials);
  }

  /** What stands on the axle: seats with a hood, or a platform. */
  protected abstract load(kit: Kit, r: () => number): void;

  /** The bicycle in front, the axle and its springs. */
  private front(kit: Kit): void {
    const frame = FRAME;
    // bicycle frame
    const crank: [number, number, number] = [0, 0.33, 0.86];
    const saddle: [number, number, number] = [0, 0.86, 0.66];
    const head: [number, number, number] = [0, 0.86, 1.3];
    kit.bar("shiny", crank, saddle, 0.018, frame);
    kit.bar("shiny", saddle, head, 0.018, frame);
    kit.bar("shiny", crank, [0, 0.72, 1.34], 0.02, frame);
    kit.bar("shiny", head, [0, 0.68, 1.36], 0.022, frame);
    for (const s of [-1, 1]) {
      kit.bar(
        "shiny",
        [s * 0.03, 0.7, 1.36],
        [s * 0.05, 0.345, 1.52],
        0.013,
        frame,
      );
      kit.bar("shiny", [0, 0.33, 0.86], [s * 0.3, 0.34, -0.35], 0.018, frame);
      kit.bar("shiny", [0, 0.8, 0.68], [s * 0.34, 0.62, 0.12], 0.016, frame);
    }
    kit.tube(
      "metal",
      [
        [-0.3, 1.05, 1.08],
        [-0.24, 1.08, 1.2],
        [0, 1.06, 1.29],
        [0.24, 1.08, 1.2],
        [0.3, 1.05, 1.08],
      ],
      0.012,
      "#c4c8cc",
      8,
      24,
    );
    kit.bar("shiny", [0, 0.84, 1.3], [0, 1.06, 1.29], 0.014, "#c4c8cc");
    for (const s of [-1, 1])
      kit.bar(
        "paint",
        [s * 0.3, 1.05, 1.08],
        [s * 0.27, 1.066, 1.15],
        0.018,
        "#17181a",
      );
    kit.add("shiny", new THREE.SphereGeometry(1, 14, 10), {
      at: [0, 0.905, 0.62],
      size: [0.08, 0.035, 0.14],
      color: "#241712",
    });
    // the bell and the small lamp
    kit.add("metal", new THREE.SphereGeometry(0.03, 12, 8), {
      at: [0.15, 1.1, 1.24],
      color: "#c9ccd0",
    });
    kit.add("shiny", new THREE.SphereGeometry(0.045, 12, 8), {
      at: [0, 0.95, 1.38],
      color: "#d8b060",
    });
    // axle, springs and chassis
    kit.bar(
      "metal",
      [-0.52, 0.36, -0.38],
      [0.52, 0.36, -0.38],
      0.02,
      "#777b80",
    );
    for (const s of [-1, 1]) {
      kit.box("shiny", [0.045, 0.05, 1.2], [s * 0.34, 0.56, -0.22], frame);
      kit.tube(
        "metal",
        [
          [s * 0.34, 0.54, 0.12],
          [s * 0.34, 0.41, -0.38],
          [s * 0.34, 0.54, -0.8],
        ],
        0.018,
        "#5d6166",
      );
    }
  }

  /** Wheels and pedals; gives back the pedals. */
  private turning(kit: Kit, materials: Materials): THREE.Group {
    for (const [x, z] of [
      [0, 1.52],
      [-0.52, -0.38],
      [0.52, -0.38],
    ]) {
      bicycleWheel(kit, 0.36);
      const wheel = kit.build(materials);
      wheel.position.set(x, 0.36, z);
      this.wheels.push(wheel);
      this.root.add(wheel);
    }
    for (const s of [-1, 1]) {
      kit.bar(
        "metal",
        [s * 0.06, 0, 0],
        [s * 0.075, 0, s * 0.17],
        0.01,
        "#b4b8bc",
      );
      kit.box("paint", [0.09, 0.02, 0.07], [s * 0.125, 0, s * 0.17], "#222");
    }
    kit.add("metal", new THREE.CylinderGeometry(0.095, 0.095, 0.008, 24), {
      at: [0.05, 0, 0],
      turn: [0, 0, Math.PI / 2],
      color: "#8d9196",
    });
    const pedals = kit.build(materials);
    pedals.position.copy(Tricycle.CRANK);
    this.root.add(pedals);
    return pedals;
  }

  /** Rolls the wheels for the distance driven. */
  roll(distance: number): void {
    for (const w of this.wheels) w.rotation.x = distance / 0.36;
    this.crank = distance / 0.95;
    this.pedals.rotation.x = this.crank;
  }

  /** Where a pedal is, in the tricycle's own space. */
  pedal(side: "Left" | "Right", out: THREE.Vector3): THREE.Vector3 {
    const s = side === "Left" ? 1 : -1;
    const c = Tricycle.CRANK;
    const l = Tricycle.CRANK_LENGTH * s;
    return out.set(
      s * 0.12,
      c.y - Math.sin(this.crank) * l,
      c.z + Math.cos(this.crank) * l,
    );
  }
}

/** The cycle rickshaw of Bangladesh. */
export class Rickshaw extends Tricycle {
  protected load(kit: Kit, r: () => number): void {
    const pick = (list: string[]) => list[Math.floor(r() * list.length)];
    const hood = pick(["#16386e", "#7c1520", "#14594a", "#4c1d63"]);
    const trim = pick(["#d9a520", "#e0752a", "#d8d2c4"]);
    const seat = pick(["#8c1a24", "#1c5a8a", "#1f6b3c"]);
    // mudguards
    for (const s of [-1, 1])
      kit.add(
        "shiny",
        new THREE.CylinderGeometry(
          0.4,
          0.4,
          0.09,
          24,
          1,
          true,
          Math.PI / 2 - 1.15,
          2.3,
        ),
        {
          at: [s * 0.52, 0.36, -0.38],
          turn: [0, 0, Math.PI / 2],
          color: hood,
        },
      );
    // foot board, seat box and cushions
    kit.box("shiny", [0.72, 0.03, 0.36], [0, 0.58, 0.2], trim);
    kit.box("shiny", [0.8, 0.34, 0.5], [0, 0.76, -0.4], hood);
    kit.box("shiny", [0.84, 0.03, 0.54], [0, 0.6, -0.4], trim);
    kit.add("shiny", new THREE.CapsuleGeometry(0.075, 0.66, 6, 14), {
      at: [0, 0.96, -0.36],
      turn: [0, 0, Math.PI / 2],
      size: [1, 1, 2.9],
      color: seat,
    });
    kit.add("shiny", new THREE.CapsuleGeometry(0.065, 0.3, 6, 14), {
      at: [0, 1.22, -0.64],
      turn: [0.16, 0, Math.PI / 2],
      size: [3, 1, 1],
      color: seat,
    });
    for (const s of [-1, 1])
      kit.tube(
        "metal",
        [
          [s * 0.42, 0.9, -0.12],
          [s * 0.43, 1.14, -0.16],
          [s * 0.43, 1.16, -0.5],
        ],
        0.014,
        "#c4c8cc",
        8,
      );
    // the folding hood: ribs with cloth between them, open to the front
    const ribs = [-0.35, 0.12, 0.62, 1.15, 1.62];
    const arch = (tilt: number, t: number): [number, number, number] => {
      const x = Math.cos(t) * 0.43;
      const up = Math.min(1, Math.sin(t) * 1.35) * 0.82;
      return [
        x,
        1.02 + Math.cos(tilt) * up,
        -0.52 + Math.sin(-tilt) * up * 0.85 + 0.28,
      ];
    };
    const cols = 18;
    for (let k = 0; k < ribs.length - 1; k++) {
      const g = new THREE.PlaneGeometry(1, 1, cols, 4);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const t = (p.getX(i) + 0.5) * Math.PI;
        const across = p.getY(i) + 0.5;
        const a = arch(ribs[k], t);
        const b = arch(ribs[k + 1], t);
        // cloth sinks a little between the ribs
        const sink = 1 - Math.sin(across * Math.PI) * 0.045;
        p.setXYZ(
          i,
          (a[0] + (b[0] - a[0]) * across) * sink,
          1.02 + (a[1] + (b[1] - a[1]) * across - 1.02) * sink,
          a[2] + (b[2] - a[2]) * across,
        );
      }
      g.computeVertexNormals();
      kit.add("shiny", g, {
        color: k % 2 ? hood : new THREE.Color(hood).multiplyScalar(0.8),
      });
    }
    for (const tilt of ribs)
      kit.tube(
        "paint",
        Array.from({ length: 13 }, (_, i) => arch(tilt, (i / 12) * Math.PI)),
        0.011,
        trim,
        6,
        26,
      );
    // painted back panel with flowers
    kit.box("shiny", [0.8, 0.42, 0.02], [0, 0.72, -0.68], trim);
    kit.box("shiny", [0.72, 0.34, 0.02], [0, 0.72, -0.688], "#e8dcc0");
    for (let i = 0; i < 3; i++)
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        kit.add("shiny", new THREE.SphereGeometry(1, 8, 6), {
          at: [
            (i - 1) * 0.23 + Math.cos(a) * 0.045,
            0.72 + Math.sin(a) * 0.045,
            -0.7,
          ],
          size: [0.032, 0.032, 0.006],
          color: ["#b81e3a", "#d8871a", "#1d6a9a"][i],
        });
      }
  }
}

/** So high is the platform of a van, and so long and wide. */
export const PLATFORM = { high: 0.79, long: 1.62, wide: 1.1, middle: -0.5 };

/** The flat van that carries goods and people over the earth roads. */
export class FlatVan extends Tricycle {
  protected load(kit: Kit): void {
    const { high, long, wide, middle } = PLATFORM;
    const wood = "#8a6a44";
    const [front, rear] = [middle + long / 2, middle - long / 2];
    // two beams above the wheels, boards across them, and an edge all round
    for (const s of [-1, 1]) {
      kit.box("wood", [0.07, 0.08, long], [s * 0.36, high - 0.066, middle], "#6f5232");
      for (const z of [-0.75, 0]) kit.bar("shiny", [s * 0.35, 0.56, z], [s * 0.35, high - 0.1, z], 0.018, FRAME);
    }
    const boards = 11;
    for (let i = 0; i < boards; i++) {
      const z = rear + ((i + 0.5) / boards) * long;
      kit.box("wood", [wide, 0.026, long / boards - 0.014], [0, high - 0.013, z], i % 3 ? wood : "#9a784f");
    }
    for (const s of [-1, 1]) kit.box("wood", [0.045, 0.06, long], [s * (wide / 2 + 0.01), high - 0.02, middle], "#5d4227");
    for (const z of [front, rear]) kit.box("wood", [wide + 0.06, 0.06, 0.045], [0, high - 0.02, z], "#5d4227");
    // a low rail behind the driver
    for (const s of [-1, 1]) kit.bar("shiny", [s * 0.46, high, front - 0.04], [s * 0.46, high + 0.2, front - 0.04], 0.014, FRAME);
    kit.bar("shiny", [-0.46, high + 0.2, front - 0.04], [0.46, high + 0.2, front - 0.04], 0.014, FRAME);
  }
}

/** A parked motorbike, facing +Z, leaning on its side stand. */
export function motorbike(kit: Kit, color: string): void {
  const dark = "#1c1d1f";
  for (const z of [-0.62, 0.66]) {
    kit.add("paint", new THREE.TorusGeometry(0.25, 0.048, 10, 30), {
      at: [0, 0.3, z],
      turn: [0, Math.PI / 2, 0],
      color: "#17171a",
    });
    kit.add("metal", new THREE.TorusGeometry(0.2, 0.014, 8, 30), {
      at: [0, 0.3, z],
      turn: [0, Math.PI / 2, 0],
      color: "#a8acb0",
    });
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      kit.bar(
        "metal",
        [0, 0.3, z],
        [0, 0.3 + Math.sin(a) * 0.2, z + Math.cos(a) * 0.2],
        0.013,
        "#8b8f94",
        6,
      );
    }
    kit.add("metal", new THREE.CylinderGeometry(0.075, 0.075, 0.09, 16), {
      at: [0, 0.3, z],
      turn: [0, 0, Math.PI / 2],
      color: "#74787c",
    });
  }
  const oval = (
    at: [number, number, number],
    size: [number, number, number],
    c: string,
    turn: [number, number, number] = [0, 0, 0],
    look: Look = "shiny",
  ) =>
    kit.add(look, new THREE.SphereGeometry(1, 18, 12), {
      at,
      size,
      color: c,
      turn,
    });
  oval([0, 0.79, 0.2], [0.135, 0.12, 0.27], color, [0.12, 0, 0]);
  oval([0, 0.77, -0.32], [0.12, 0.055, 0.4], "#201c1b", [-0.05, 0, 0]);
  oval([0, 0.7, -0.62], [0.1, 0.07, 0.26], color, [0.25, 0, 0]);
  oval([0, 0.6, -0.12], [0.12, 0.1, 0.18], color);
  oval([0, 0.58, 0.66], [0.06, 0.03, 0.22], color);
  kit.box("metal", [0.2, 0.24, 0.28], [0, 0.42, 0.12], "#8a8e92", [0.2, 0, 0]);
  for (let i = 0; i < 6; i++)
    kit.box(
      "metal",
      [0.23, 0.012, 0.18],
      [0, 0.48 + i * 0.028, 0.2],
      "#6c7074",
      [0.2, 0, 0],
    );
  kit.tube(
    "metal",
    [
      [0.1, 0.5, 0.26],
      [0.13, 0.28, 0.3],
      [0.14, 0.24, 0],
      [0.15, 0.3, -0.72],
    ],
    0.027,
    "#c0c4c8",
    10,
    24,
  );
  kit.bar(
    "metal",
    [0.15, 0.28, -0.35],
    [0.155, 0.34, -0.85],
    0.043,
    "#c0c4c8",
    12,
  );
  for (const s of [-1, 1]) {
    kit.bar(
      "metal",
      [s * 0.07, 0.3, 0.66],
      [s * 0.075, 0.86, 0.46],
      0.02,
      "#b4b8bc",
    );
    kit.bar(
      "shiny",
      [s * 0.08, 0.3, -0.62],
      [s * 0.09, 0.42, 0.0],
      0.018,
      dark,
    );
    kit.bar(
      "metal",
      [s * 0.1, 0.33, -0.6],
      [s * 0.11, 0.68, -0.44],
      0.026,
      "#6b6f73",
    );
    kit.tube(
      "metal",
      [
        [0, 0.95, 0.42],
        [s * 0.2, 1.0, 0.42],
        [s * 0.34, 0.98, 0.3],
      ],
      0.012,
      "#c0c4c8",
      8,
    );
    kit.bar(
      "paint",
      [s * 0.26, 1.0, 0.38],
      [s * 0.36, 0.975, 0.285],
      0.019,
      dark,
    );
    kit.bar(
      "metal",
      [s * 0.2, 1.0, 0.42],
      [s * 0.26, 1.17, 0.4],
      0.006,
      "#888",
      6,
    );
    oval([s * 0.28, 1.2, 0.4], [0.055, 0.04, 0.012], "#2b2f33");
  }
  oval([0, 0.88, 0.55], [0.085, 0.085, 0.07], "#cfd3d6", [0, 0, 0], "metal");
  oval([0, 0.74, -0.86], [0.05, 0.035, 0.02], "#9a1410");
  kit.box("paint", [0.17, 0.1, 0.01], [0, 0.6, -0.9], "#d8d4c4", [0.3, 0, 0]);
  kit.bar("metal", [0.1, 0.3, 0.02], [0.24, 0.02, 0.08], 0.013, "#555");
}

/** The police pickup. It drives towards +Z; its left side (doors to the shops) is +X. */
export class PoliceTruck {
  readonly root = new THREE.Group();
  /** Height of the floor at the back, where the prisoner sits. */
  static readonly BED = 0.668;
  static readonly BENCH = 1.03;
  /** Rotating lamps on or off. */
  siren = true;
  private readonly parts = new Map<string, THREE.Object3D>();
  private readonly restX = new Map<string, number>();
  private readonly red = new THREE.PointLight("#ff1a10", 0, 17, 1.6);
  private readonly blue = new THREE.PointLight("#1a46ff", 0, 17, 1.6);
  private readonly beam = new THREE.SpotLight(
    "#fff0d2",
    260,
    42,
    0.5,
    0.7,
    1.7,
  );
  private readonly redGlass: THREE.MeshBasicMaterial;
  private readonly blueGlass: THREE.MeshBasicMaterial;
  /** Soft glows around the lamps: x, y, z, colour, size. */
  readonly glows: {
    at: THREE.Vector3;
    color: THREE.Color;
    size: number;
    power: number;
  }[] = [];

  static async load(materials: Materials): Promise<PoliceTruck> {
    return new PoliceTruck(
      await AssetLoader.get().loadProp("police-pickup"),
      materials,
    );
  }

  private constructor(model: THREE.Object3D, materials: Materials) {
    this.root.add(model);
    model.traverse((o) => {
      this.parts.set(o.name, o);
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = mesh.receiveShadow = true;
    });
    for (const n of ["DoorL", "DoorR", "Tailgate"])
      this.restX.set(n, this.part(n).position.x);

    // the dark cabin that shows when a door opens
    const kit = new Kit();
    const cloth = "#24262a";
    kit.box("paint", [1.42, 0.04, 1.5], [0, 0.5, 0.35], "#1a1b1d");
    kit.box("paint", [1.36, 0.5, 0.04], [0, 0.95, 1.12], "#1e2023");
    kit.box("paint", [1.4, 0.16, 0.34], [0, 1.1, 1.0], "#232529");
    for (const s of [-1, 1]) {
      kit.box("paint", [0.52, 0.16, 0.52], [s * 0.36, 0.72, 0.34], cloth);
      kit.box(
        "paint",
        [0.5, 0.62, 0.13],
        [s * 0.36, 1.08, 0.04],
        cloth,
        [-0.14, 0, 0],
      );
      kit.box(
        "paint",
        [0.26, 0.17, 0.09],
        [s * 0.36, 1.48, -0.01],
        cloth,
        [-0.14, 0, 0],
      );
    }
    kit.box("paint", [1.4, 0.95, 0.03], [0, 1.0, -0.36], "#1b1c1f");
    // two benches at the back
    for (const s of [-1, 1]) {
      kit.box(
        "paint",
        [0.3, 0.05, 1.6],
        [s * 0.56, PoliceTruck.BENCH - 0.025, -1.35],
        "#2b2e33",
      );
      for (const z of [-0.75, -1.95])
        kit.box("paint", [0.05, 0.36, 0.05], [s * 0.46, 0.82, z], "#1c1e21");
    }
    kit.add("paint", new THREE.TorusGeometry(0.17, 0.016, 8, 26), {
      at: [-0.36, 1.17, 0.74],
      turn: [-0.45, 0, 0],
      color: "#101113",
    });
    kit.bar("paint", [-0.36, 1.15, 0.75], [-0.36, 1.05, 0.98], 0.02, "#101113");
    this.root.add(kit.build(materials));

    // glass shells over the rotating lamps
    const shell = new THREE.CapsuleGeometry(0.055, 0.34, 6, 16);
    shell.rotateZ(Math.PI / 2);
    const lamp = (color: string, x: number) => {
      const m = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.92,
        toneMapped: true,
      });
      const mesh = new THREE.Mesh(shell, m);
      mesh.position.set(x, 1.866, -0.12);
      mesh.scale.set(1, 1.05, 1.9);
      this.root.add(mesh);
      return m;
    };
    this.blueGlass = lamp("#2050ff", -0.3);
    this.redGlass = lamp("#ff2010", 0.3);
    this.red.position.set(0.5, 3.3, -0.1);
    this.blue.position.set(-0.5, 3.3, -0.1);
    this.beam.position.set(0, 0.95, 2.45);
    this.beam.target.position.set(0, 0, 12);
    this.root.add(this.red, this.blue, this.beam, this.beam.target);
    const glow = (
      x: number,
      y: number,
      z: number,
      color: string,
      size: number,
      power = 1,
    ) =>
      this.glows.push({
        at: new THREE.Vector3(x, y, z),
        color: new THREE.Color(color),
        size,
        power,
      });
    glow(0.3, 1.87, -0.1, "#ff1a10", 1.9);
    glow(-0.3, 1.87, -0.1, "#1a46ff", 1.9);
    for (const s of [-1, 1]) {
      glow(s * 0.68, 1.0, 2.36, "#ffe9c4", 1.5);
      glow(s * 0.78, 1.02, -2.53, "#ff1408", 0.55, 0.8);
    }
  }

  private part(name: string): THREE.Object3D {
    const o = this.parts.get(name);
    if (!o) throw new Error(`The pickup has no part ${name}`);
    return o;
  }

  /** 0 = shut, 1 = wide open. */
  openDoor(side: "Left" | "Right", amount: number): void {
    const s = side === "Left" ? 1 : -1;
    this.part(side === "Left" ? "DoorL" : "DoorR").rotation.y =
      -s * amount * 1.12;
  }

  openTailgate(amount: number): void {
    this.part("Tailgate").rotation.x = -amount * 1.52;
  }

  /** distance = metres driven, for the wheels. */
  update(time: number, distance: number): void {
    for (const w of ["FL", "FR", "BL", "BR"])
      this.part(`Wheel${w}`).rotation.x = distance / 0.39;
    const flash = (phase: number) => {
      if (!this.siren) return 0.04;
      const t = (time * 1.35 + phase) % 1;
      // two quick flashes, then dark
      return (
        0.04 +
        Math.exp(-(((t - 0.12) / 0.05) ** 2)) +
        Math.exp(-(((t - 0.3) / 0.07) ** 2))
      );
    };
    const red = flash(0);
    const blue = flash(0.5);
    this.red.intensity = red * 32;
    this.blue.intensity = blue * 44;
    this.redGlass.color.setRGB(
      0.25 + red * 2.4,
      0.01 + red * 0.35,
      0.01 + red * 0.2,
    );
    this.blueGlass.color.setRGB(
      0.01 + blue * 0.3,
      0.03 + blue * 0.6,
      0.3 + blue * 3,
    );
    this.glows[0].power = red;
    this.glows[1].power = blue;
  }
}
