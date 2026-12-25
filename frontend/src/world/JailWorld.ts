import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { Kit, type Look, turned } from "./bazaar/Kit";
import { type Block, type Bulb, type Panel, RoomLight } from "./jail/RoomLight";
import { createBeam, Motes, type SunWindow } from "./jail/daylight";
import { seededRandom } from "./layout";

type Vec = [number, number, number];
type Surface = "wall" | "floor" | "ceiling" | "yard";

/** One cell after the other, this many metres apart. */
const CELL_EVERY = 3.6;
/** The cells of the row: the story happens in number 0. */
const CELLS = [-3, -2, -1, 0, 1, 2, 3];
const DEPTH = 4;
const HALF = 1.7;
const CEILING = 3.1;
const CORRIDOR = { x: -2.4, height: 3.4, end: 14 };
const WINDOW = { y0: 1.95, y1: 2.6, half: 0.55 };
const LINTEL = 2.46;
/** The gate at the end of the corridor. */
const GATE = { x0: -2.0, x1: -0.4, height: 2.45 };

const IRON = "#5a6763";
const SUN = new THREE.Vector3(-0.62, -0.42, 0.66).normalize();
const SUNLIGHT = new THREE.Color("#ffe3b8").multiplyScalar(8);
const SKY = new THREE.Color("#dfeaff").multiplyScalar(4.2);

/**
 * An old jail in the morning: a row of cells behind bars, a corridor, and the open
 * gate at its end. Along x: the corridor (-2.4 to 0), the bars (0), the cell (to 4).
 */
export class JailWorld {
  /** The door of the cell: edge, lock and how far it can turn. */
  static readonly DOOR = {
    hinge: -0.3,
    width: 0.95,
    /** The key hole. */
    lock: new THREE.Vector3(0.008, 1.088, -1.17),
    open: 1.85,
  };
  /** Shanto's days on the wall: left edge, top edge of the picture. */
  static readonly DAYS = { x: 0.55, y: 2.03, width: 1.5, height: 1.05 };
  static readonly BUNK = { x0: 1.6, x1: 3.8, front: -0.95, height: 0.47 };
  static readonly GATE_Z = -CORRIDOR.end;

  readonly root = new THREE.Group();
  readonly light: RoomLight;
  readonly sun = new THREE.DirectionalLight(SUNLIGHT, 1);
  /** The scratch of the last day grows with this: 0 to 1. */
  readonly lastDay = { value: 0 };
  /** How far the camera opens: it is dark in here. */
  static readonly EXPOSURE = 3.9;
  private readonly door = new THREE.Group();
  private readonly motes: Motes;
  private readonly textures: THREE.Texture[];
  private readonly blocks: Block[] = [];
  private readonly panels: (Panel & { surface: Surface })[] = [];

  static async create(renderer: THREE.WebGLRenderer): Promise<JailWorld> {
    const loader = new THREE.TextureLoader();
    const sharp = renderer.capabilities.getMaxAnisotropy();
    const load = async (name: string, color: boolean, repeat = true) => {
      const t = await loader.loadAsync(
        `${import.meta.env.BASE_URL}textures/${name}.webp`,
      );
      if (color) t.colorSpace = THREE.SRGBColorSpace;
      if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = sharp;
      return t;
    };
    const maps = {
      wall: await load("jail/wall", true),
      wallN: await load("jail/wall_n", false),
      floor: await load("jail/floor", true),
      floorN: await load("jail/floor_n", false),
      floorR: await load("jail/floor_r", false),
      days: await load("jail/days", true, false),
      daysN: await load("jail/days_n", false, false),
      lastDay: await load("jail/last-day", true, false),
      wood: await load("bazaar/wood", true),
      jute: await load("bazaar/jute", true),
    };
    return new JailWorld(maps);
  }

  private constructor(maps: Record<string, THREE.Texture>) {
    this.textures = Object.values(maps);
    this.structure();
    const bulbs: Bulb[] = [-9, -1.8, 5.4].map((z) => ({
      at: new THREE.Vector3(-1.2, 2.95, z),
      light: new THREE.Color("#ffb869").multiplyScalar(1.1),
    }));
    this.light = new RoomLight(
      this.blocks,
      this.panels,
      bulbs,
      {
        sun: SUN,
        sunLight: SUNLIGHT,
        sky: SKY,
        ground: new THREE.Color("#c8b490").multiplyScalar(2.1),
      },
      new THREE.Box3(
        new THREE.Vector3(CORRIDOR.x - 0.1, 0.05, -CORRIDOR.end - 0.6),
        new THREE.Vector3(DEPTH + 0.1, CORRIDOR.height, CORRIDOR.end),
      ),
    );
    this.walls(maps);
    this.root.add(this.shade());

    const materials = JailWorld.surfaces(maps);
    const kit = new Kit();
    this.bars(kit);
    this.things(kit);
    for (const { at } of bulbs) {
      kit.bar("paint", [at.x, CORRIDOR.height, at.z], [at.x, at.y + 0.09, at.z], 0.006, "#1c1a18");
      kit.bar("paint", [at.x, at.y + 0.03, at.z], [at.x, at.y + 0.1, at.z], 0.018, "#1c1a18");
      kit.add("glow", new THREE.SphereGeometry(0.034, 16, 12), {
        at: [at.x, at.y, at.z],
        color: "#ffc98a",
      });
    }
    const goods = kit.build(materials);
    this.leaf(kit);
    this.door.add(kit.build(materials));
    this.door.position.set(0, 0, JailWorld.DOOR.hinge);
    for (const o of [...goods.children, ...this.door.children])
      o.castShadow = o.name !== "glow";
    this.root.add(goods, this.door);
    this.marks(maps);
    this.light.lightAll(this.root);

    const window: SunWindow = {
      x: DEPTH + 0.15,
      y0: WINDOW.y0 + 0.07,
      y1: WINDOW.y1,
      z0: -WINDOW.half,
      z1: WINDOW.half - 0.16,
      barEvery: 0.11,
      barHalf: 0.009,
      end: HALF,
    };
    const beam = new THREE.Color("#ffe6bf");
    this.motes = new Motes(window, SUN, beam.clone().multiplyScalar(0.8));
    this.root.add(
      createBeam(window, SUN, beam.clone().multiplyScalar(1.15)),
      this.motes.points,
    );
    this.sunlight();
  }

  // ---------------------------------------------------------------- the building

  /** Adds a block of the building, and says which of its sides can be seen. */
  private block(
    min: Vec,
    max: Vec,
    sides: Partial<Record<"-x" | "+x" | "-y" | "+y" | "-z" | "+z", Surface>>,
    grain = 0.1,
  ): void {
    const block = this.blocks.length;
    this.blocks.push({
      min: new THREE.Vector3(...min),
      max: new THREE.Vector3(...max),
    });
    for (const [name, surface] of Object.entries(sides))
      this.panels.push({
        block,
        axis: "xyz".indexOf(name[1]),
        side: name[0] === "+" ? 1 : -1,
        surface,
        grain,
        albedo: (_x, y) => JailWorld.albedo(surface, y),
      });
  }

  private static readonly COLORS = {
    lime: new THREE.Color(0.5, 0.46, 0.37),
    green: new THREE.Color(0.17, 0.25, 0.19),
    floor: new THREE.Color(0.25, 0.23, 0.2),
    ceiling: new THREE.Color(0.42, 0.4, 0.35),
    yard: new THREE.Color(0.5, 0.42, 0.3),
  };

  private static albedo(surface: Surface, y: number): THREE.Color {
    const c = JailWorld.COLORS;
    if (surface === "wall") return y < 1.27 ? c.green : c.lime;
    return c[surface];
  }

  private structure(): void {
    const { x, height, end } = CORRIDOR;
    const back = DEPTH + 0.3;
    this.block([x - 0.3, -0.2, -end], [back, 0, end], { "+y": "floor" });
    this.block([x - 0.3, height, -end], [0, height + 0.3, end], {
      "-y": "ceiling",
    });
    this.block([0, CEILING, -end], [back, height + 0.3, end], {
      "-y": "ceiling",
      "-x": "wall",
    });
    // walls between the cells
    for (let i = 0; i <= CELLS.length; i++) {
      const z = (CELLS[0] - 0.5 + i) * CELL_EVERY;
      const first = i === 0;
      const last = i === CELLS.length;
      this.block(
        [0, 0, first ? -end : z - 0.1],
        [DEPTH, CEILING, last ? end : z + 0.1],
        { "-x": "wall", "-z": "wall", "+z": "wall" },
      );
    }
    for (const n of CELLS) {
      const z = n * CELL_EVERY;
      const w = WINDOW;
      const inside = { "-x": "wall" } as const;
      const from = z - CELL_EVERY / 2;
      const to = z + CELL_EVERY / 2;
      this.block([0, LINTEL, z - HALF], [0.14, CEILING, z + HALF], {
        "-x": "wall",
        "+x": "wall",
        "-y": "wall",
      });
      this.block([DEPTH, 0, from], [back, w.y0, to], {
        ...inside,
        "+y": "ceiling",
      });
      this.block([DEPTH, w.y1, from], [back, CEILING, to], {
        ...inside,
        "-y": "ceiling",
      });
      this.block([DEPTH, w.y0, from], [back, w.y1, z - w.half], {
        ...inside,
        "+z": "wall",
      });
      this.block([DEPTH, w.y0, z + w.half], [back, w.y1, to], {
        ...inside,
        "-z": "wall",
      });
    }
    // the wall across the corridor, with small openings under the roof
    this.block([x - 0.3, 0, -end], [x, 2.55, end], {
      "+x": "wall",
      "+y": "ceiling",
    });
    this.block([x - 0.3, 3.05, -end], [x, height, end], {
      "+x": "wall",
      "-y": "ceiling",
    });
    let z = -end;
    for (const n of [...CELLS, null]) {
      const next = n === null ? end : n * CELL_EVERY - 0.45;
      this.block([x - 0.3, 2.55, z], [x, 3.05, next], {
        "+x": "wall",
        "-z": "wall",
        "+z": "wall",
      });
      z = next + 0.9;
    }
    // both ends of the corridor; the gate is in the first
    this.block([x - 0.3, 0, end], [0, height, end + 0.3], { "-z": "wall" });
    const out = { "+z": "wall" } as const;
    const z0 = -end - 0.3;
    this.block([x - 0.3, 0, z0], [GATE.x0, height, -end], {
      ...out,
      "+x": "wall",
    });
    this.block([GATE.x1, 0, z0], [0, height, -end], { ...out, "-x": "wall" });
    this.block([GATE.x0, GATE.height, z0], [GATE.x1, height, -end], {
      ...out,
      "-y": "ceiling",
    });
    // the yard behind the gate, up to the outer wall
    this.block([-30, -0.2, -44], [30, -0.02, -end], { "+y": "yard" }, 0.5);
    this.block([-30, 0, -34], [30, 4.2, -33.6], { "+z": "yard" }, 0.5);
    // the professor's bed
    const b = JailWorld.BUNK;
    this.block([b.x0, 0, -HALF], [b.x1, b.height, b.front], {
      "+y": "ceiling",
      "+z": "ceiling",
      "-x": "ceiling",
      "+x": "ceiling",
    });
  }

  /** The visible sides of all blocks, with their light. */
  private walls(maps: Record<string, THREE.Texture>): void {
    const parts: Record<Surface, THREE.BufferGeometry[]> = {
      wall: [],
      floor: [],
      ceiling: [],
      yard: [],
    };
    const TILE = 3.6;
    for (const { block, axis, side, surface } of this.panels) {
      const { min, max } = this.blocks[block];
      const [u, v] = RoomLight.across(axis);
      const position: number[] = [];
      const normal: number[] = [];
      const uv: number[] = [];
      const uv1: number[] = [];
      for (const [a, b] of [
        [0, 0],
        [1, 0],
        [0, 1],
        [1, 1],
      ]) {
        const p = new THREE.Vector3();
        p.setComponent(axis, (side > 0 ? max : min).getComponent(axis));
        for (const [k, share] of [
          [u, a],
          [v, b],
        ])
          p.setComponent(
            k,
            THREE.MathUtils.lerp(min.getComponent(k), max.getComponent(k), share),
          );
        position.push(...p.toArray());
        const n = [0, 0, 0];
        n[axis] = side;
        normal.push(...n);
        const s = [p.x, p.y, p.z];
        // seen from the front, the picture is never mirrored
        const flip = axis === 0 ? -side : axis === 2 ? side : 1;
        uv.push((s[u] * flip) / TILE, (axis === 1 ? -s[v] : s[v]) / TILE);
        uv1.push(...this.light.uv(block, axis, side, a, b));
      }
      // the corners must run anticlockwise seen from the front
      const right = new THREE.Vector3().setComponent(u, 1);
      const up = new THREE.Vector3().setComponent(v, 1);
      const front = right.cross(up).getComponent(axis) * side > 0;
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
      g.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
      g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
      g.setAttribute("uv1", new THREE.Float32BufferAttribute(uv1, 2));
      g.setIndex(front ? [0, 1, 2, 2, 1, 3] : [0, 2, 1, 1, 2, 3]);
      parts[surface].push(g);
    }
    const lightMap = this.light.picture;
    const normalScale = new THREE.Vector2(1.1, 1.1);
    const looks: Record<Surface, THREE.MeshStandardMaterial> = {
      wall: new THREE.MeshStandardMaterial({
        map: maps.wall,
        normalMap: maps.wallN,
        normalScale,
        roughness: 0.82,
        lightMap,
      }),
      floor: new THREE.MeshStandardMaterial({
        map: maps.floor,
        normalMap: maps.floorN,
        roughnessMap: maps.floorR,
        lightMap,
      }),
      ceiling: new THREE.MeshStandardMaterial({
        map: maps.floor,
        normalMap: maps.floorN,
        color: new THREE.Color(1.5, 1.5, 1.42),
        roughness: 0.9,
        lightMap,
      }),
      yard: new THREE.MeshStandardMaterial({
        color: JailWorld.COLORS.yard,
        roughness: 1,
        lightMap,
      }),
    };
    for (const [surface, list] of Object.entries(parts)) {
      const mesh = new THREE.Mesh(
        mergeGeometries(list),
        looks[surface as Surface],
      );
      mesh.receiveShadow = true;
      this.root.add(mesh);
    }
  }

  /** The blocks as they stop the sunlight; not visible themselves. */
  private shade(): THREE.Mesh {
    const boxes = this.blocks
      .filter((b) => b.min.x > -20)
      .map((b) => {
        const size = b.max.clone().sub(b.min);
        const mid = b.max.clone().add(b.min).multiplyScalar(0.5);
        return new THREE.BoxGeometry(size.x, size.y, size.z).translate(
          mid.x,
          mid.y,
          mid.z,
        );
      });
    const mesh = new THREE.Mesh(
      mergeGeometries(boxes),
      new THREE.MeshBasicMaterial({
        colorWrite: false,
        depthWrite: false,
        // the outsides stop the sun, so none creeps in along the edges
        shadowSide: THREE.FrontSide,
      }),
    );
    mesh.castShadow = true;
    return mesh;
  }

  // ---------------------------------------------------------------- iron

  private static surfaces(
    maps: Record<string, THREE.Texture>,
  ): Record<Look, THREE.Material> {
    const look = (
      roughness: number,
      metalness = 0,
      map: THREE.Texture | null = null,
    ) =>
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness,
        metalness,
        map,
        side: THREE.DoubleSide,
      });
    const paint = look(0.86);
    const metal = look(0.4, 0.2);
    return {
      tin: metal,
      metal,
      paint,
      concrete: paint,
      sign: paint,
      shiny: look(0.3),
      wood: look(0.8, 0, maps.wood),
      jute: look(0.95, 0, maps.jute),
      glow: new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(4, 4, 4),
      }),
    };
  }

  /** Upright round bars, held by flat ones. */
  private grille(
    kit: Kit,
    from: number,
    to: number,
    bottom: number,
    top: number,
    flats: number[],
  ): void {
    const count = Math.round((to - from) / 0.118);
    for (let i = 1; i < count; i++) {
      const z = from + ((to - from) * i) / count;
      kit.bar("metal", [0, bottom, z], [0, top, z], 0.0105, IRON, 10);
    }
    for (const y of flats)
      kit.box("metal", [0.012, 0.05, to - from], [0, y, (from + to) / 2], IRON);
  }

  private bars(kit: Kit): void {
    const { hinge, width } = JailWorld.DOOR;
    for (const n of CELLS) {
      kit.origin(0.05, 0, n * CELL_EVERY);
      const edge = hinge - width;
      const flats = [0.09, 0.92, 1.86, LINTEL - 0.07];
      this.grille(kit, -HALF, edge - 0.03, 0, LINTEL, flats);
      this.grille(kit, hinge + 0.03, HALF, 0, LINTEL, flats);
      this.grille(kit, edge - 0.03, hinge + 0.03, 2.06, LINTEL, [
        2.09,
        LINTEL - 0.07,
      ]);
      // the posts of the door
      for (const z of [edge - 0.03, hinge + 0.03])
        kit.box("metal", [0.045, LINTEL, 0.045], [0, LINTEL / 2, z], IRON);
      if (n !== 0) {
        kit.origin(0.05, 0, n * CELL_EVERY + hinge);
        this.leaf(kit);
      }
      // the window
      kit.origin(DEPTH + 0.15, 0, n * CELL_EVERY);
      for (let i = 0; i < 10; i++) {
        const z = -WINDOW.half + 0.055 + i * 0.11;
        kit.bar("metal", [0, WINDOW.y0, z], [0, WINDOW.y1, z], 0.009, IRON, 10);
      }
      kit.box("metal", [0.01, 0.035, 1.1], [0, 2.275, 0], IRON);
    }
    // the open gate at the end
    const w = (GATE.x1 - GATE.x0) / 2;
    for (const side of [-1, 1]) {
      const x = side < 0 ? GATE.x0 : GATE.x1;
      kit.origin(x - side * 0.03, 0, -CORRIDOR.end + 0.02, side < 0 ? 0.12 : -0.12);
      this.grille(kit, 0.02, w, 0.04, GATE.height - 0.04, [0.08, 0.85, 1.6, GATE.height - 0.08]);
      for (const z of [0.02, w])
        kit.box("metal", [0.04, GATE.height - 0.06, 0.04], [0, GATE.height / 2, z], IRON);
    }
    kit.base.identity();
  }

  /** A door of bars. From its hinge it goes along -z. */
  private leaf(kit: Kit): void {
    const { width, lock, hinge } = JailWorld.DOOR;
    const top = 2.04;
    this.grille(kit, 0.02 - width, -0.02, 0.05, top, [0.09, 0.92, 1.86]);
    for (const z of [-0.02, 0.02 - width])
      kit.box("metal", [0.032, top - 0.04, 0.036], [0, top / 2 + 0.02, z], IRON);
    // lock case with its key hole, and the bolt
    const z = lock.z - hinge;
    const { y } = lock;
    const dark = "#050505";
    kit.box("metal", [0.05, 0.19, 0.13], [-0.012, y - 0.008, z], "#6b655c");
    kit.box("metal", [0.004, 0.15, 0.09], [-0.039, y - 0.008, z], "#8d8272");
    for (const [a, b] of [
      [-0.07, -0.05],
      [-0.07, 0.05],
      [0.055, -0.05],
      [0.055, 0.05],
    ])
      kit.add("metal", new THREE.SphereGeometry(0.0055, 10, 6), {
        at: [-0.037, y + a, z + b],
        color: "#958b7c",
      });
    kit.add("paint", new THREE.CylinderGeometry(0.0065, 0.0065, 0.003, 14), {
      at: [-0.0415, y, z],
      turn: [0, 0, Math.PI / 2],
      color: dark,
    });
    kit.box("paint", [0.003, 0.02, 0.005], [-0.0415, y - 0.014, z], dark);
    const bolt = y + 0.047;
    kit.bar("metal", [-0.012, bolt, z], [-0.012, bolt, -width - 0.03], 0.011, "#a49a8c", 10);
    // a handle to pull it
    const h = 0.03 - width;
    kit.tube(
      "metal",
      [
        [-0.02, y + 0.17, h],
        [-0.075, y + 0.19, h],
        [-0.075, y + 0.31, h],
        [-0.02, y + 0.33, h],
      ],
      0.008,
      "#7d766a",
      8,
    );
  }

  /** Turns the cell door: 0 = shut, 1 = wide open. */
  openDoor(share: number): void {
    this.door.rotation.y = JailWorld.DOOR.open * share;
    this.door.position.x = 0.05;
  }

  /** A point on the door, as it stands now: height, distance from the hinge, out of the cell. */
  onDoor(y: number, along: number, out: number): THREE.Vector3 {
    this.door.updateMatrixWorld(true);
    return this.door.localToWorld(new THREE.Vector3(-out, y, -along));
  }

  // ---------------------------------------------------------------- the things in the cell

  private things(kit: Kit): void {
    const random = seededRandom(3);
    const { x0, x1, height } = JailWorld.BUNK;
    kit.base.identity();
    const cloth = (
      size: Vec,
      at: Vec,
      color: string,
      turn = 0,
      soft = 0.02,
      look: Look = "paint",
    ) => {
      // a box with rounded edges and a few folds
      const g = new THREE.BoxGeometry(size[0], size[1], size[2], 26, 3, 64);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const [a, b, c] = [p.getX(i), p.getY(i), p.getZ(i)];
        const edge = Math.min(
          size[0] / 2 - Math.abs(a),
          size[2] / 2 - Math.abs(c),
        );
        const drop = Math.exp(-edge / soft) * size[1] * 0.45;
        const fold =
          Math.sin(a * 23 + c * 9) * 0.003 + Math.sin(c * 31 - a * 7) * 0.003;
        p.setY(i, b > 0 ? b - drop + fold : b);
      }
      g.computeVertexNormals();
      const uv = g.attributes.uv;
      const woven: number[] = [];
      for (let i = 0; i < uv.count; i++) {
        uv.setXY(i, p.getX(i) / 0.45, p.getZ(i) / 0.45);
        const line = look === "paint" && Math.sin(p.getZ(i) * 150) > 0.3;
        woven.push(...(line ? [0.55, 0.56, 0.62] : [1, 1, 1]));
      }
      g.setAttribute("color", new THREE.Float32BufferAttribute(woven, 3));
      kit.add(look, g, { at, color, turn: [0, turn, 0] });
    };
    // the bed: a thin mattress, a pillow, a folded blanket
    cloth([x1 - x0 - 0.1, 0.05, 0.68], [(x0 + x1) / 2, height + 0.025, -1.33], "#7d8078");
    cloth([0.34, 0.11, 0.5], [x1 - 0.26, height + 0.1, -1.36], "#c9c3b2", 0.06, 0.05);
    // Shanto's place on the floor, under his marks
    cloth([1.85, 0.018, 0.72], [2.55, 0.01, 1.3], "#cdbb92", 0, 0.004, "jute");
    cloth([0.5, 0.05, 0.4], [3.2, 0.045, 1.33], "#5c6b78", 0.1, 0.03);
    cloth([0.48, 0.045, 0.38], [3.2, 0.09, 1.33], "#6a7884", 0.07, 0.03);
    // books beside the professor and on the floor
    const covers = ["#6d2f28", "#2e4a5e", "#7a6a3c", "#3f5a43", "#574058"];
    const book = (at: Vec, turn: number, i: number) => {
      const w = 0.15 + random() * 0.03;
      const d = 0.21 + random() * 0.03;
      const h = 0.022 + random() * 0.018;
      kit.origin(at[0], at[1], at[2], turn);
      kit.box("paint", [w, h * 0.72, d], [0.002, h / 2, 0], "#cfc2a0");
      for (const y of [h * 0.07, h * 0.93])
        kit.box("paint", [w + 0.006, h * 0.14, d + 0.006], [0, y, 0], covers[i % 5]);
      kit.box("paint", [0.004, h, d + 0.006], [-w / 2 - 0.002, h / 2, 0], covers[i % 5]);
      kit.base.identity();
      return at[1] + h;
    };
    let y = height + 0.05;
    for (let i = 0; i < 4; i++) y = book([3.05, y, -1.52], random() * 0.7, i);
    y = 0;
    for (let i = 0; i < 6; i++)
      y = book([3.78, y, -0.72], 0.2 + random() * 0.4, i + 2);
    y = 0;
    for (let i = 0; i < 3; i++) y = book([1.62, y, 1.52], random() * 0.5, i + 1);
    // a clay pitcher with a tin mug
    const pitcher = turned(
      [
        [0, 0],
        [0.07, 0.0],
        [0.13, 0.05],
        [0.155, 0.13],
        [0.13, 0.21],
        [0.06, 0.26],
        [0.05, 0.29],
        [0.075, 0.315],
        [0.07, 0.318],
        [0.045, 0.29],
      ],
      30,
      40,
    );
    kit.add("paint", pitcher, { at: [3.72, 0, 1.36], color: "#8a4b2e" });
    const mug = turned(
      [
        [0, 0],
        [0.036, 0],
        [0.038, 0.085],
        [0.04, 0.086],
        [0.034, 0.082],
        [0.033, 0.006],
        [0, 0.006],
      ],
      24,
    );
    kit.add("shiny", mug, { at: [3.45, 0, 1.5], color: "#b9bdb8" });
    kit.add("shiny", mug, { at: [2.92, height + 0.05, -1.14], color: "#b9bdb8" });
    // a towel (gamchha) on a line by the back wall
    kit.bar("paint", [DEPTH - 0.02, 1.86, -1.55], [DEPTH - 0.02, 1.86, -0.75], 0.003, "#2a2622");
    const towel = new THREE.PlaneGeometry(0.42, 0.62, 28, 12);
    const p = towel.attributes.position;
    const stripes: number[] = [];
    const red = new THREE.Color("#8f2f2a");
    const pale = new THREE.Color("#c9b9a2");
    for (let i = 0; i < p.count; i++) {
      const [a, b] = [p.getX(i), p.getY(i)];
      p.setZ(i, Math.sin(a * 34) * 0.014 * (0.6 - b));
      const k = Math.sin(a * 120) > 0.1 || Math.sin(b * 60) > 0.75 ? red : pale;
      stripes.push(k.r, k.g, k.b);
    }
    towel.setAttribute("color", new THREE.Float32BufferAttribute(stripes, 3));
    towel.computeVertexNormals();
    kit.add("jute", towel, {
      at: [DEPTH - 0.035, 1.55, -1.15],
      turn: [0, -Math.PI / 2, 0],
    });
  }

  /** The days that Shanto has scratched into the wall. */
  private marks(maps: Record<string, THREE.Texture>): void {
    const { x, y, width, height } = JailWorld.DAYS;
    const wall = this.blocks.findIndex(
      (b) => Math.abs(b.min.z - HALF) < 1e-6 && b.min.x === 0 && b.min.y === 0,
    );
    const decal = (
      map: THREE.Texture,
      normalMap: THREE.Texture | null,
      w: number,
      h: number,
      left: number,
      top: number,
    ) => {
      const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        new THREE.MeshStandardMaterial({
          map,
          normalMap,
          transparent: true,
          roughness: 0.82,
          lightMap: this.light.picture,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -2,
        }),
      );
      // on the wall at z = 1.7, seen from the cell: left is towards +x
      mesh.rotation.y = Math.PI;
      mesh.position.set(x + width - left - w / 2, top - h / 2, HALF - 0.002);
      // the same light as the wall behind it
      mesh.updateMatrixWorld();
      const { min, max } = this.blocks[wall];
      const at = mesh.geometry.attributes.position;
      const p = new THREE.Vector3();
      const uv1: number[] = [];
      for (let i = 0; i < at.count; i++) {
        mesh.localToWorld(p.fromBufferAttribute(at, i));
        const a = (p.x - min.x) / (max.x - min.x);
        const b = (p.y - min.y) / (max.y - min.y);
        uv1.push(...this.light.uv(wall, 2, -1, a, b));
      }
      mesh.geometry.setAttribute(
        "uv1",
        new THREE.Float32BufferAttribute(uv1, 2),
      );
      mesh.receiveShadow = true;
      mesh.renderOrder = 1;
      this.root.add(mesh);
      return mesh;
    };
    decal(maps.days, maps.daysN, width, height, 0, y);
    const last = decal(maps.lastDay, null, 0.04, 0.16, 0.8308 - 0.02, y - 0.6727 + 0.08);
    last.renderOrder = 2;
    const material = last.material as THREE.MeshStandardMaterial;
    material.onBeforeCompile = (s) => {
      s.uniforms.uDone = this.lastDay;
      s.fragmentShader = s.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform float uDone;")
        .replace(
          "#include <map_fragment>",
          "#include <map_fragment>\nfloat fromTop = 1.0 - vMapUv.y;\ndiffuseColor.a *= smoothstep(0.1 + uDone * 0.82, 0.08 + uDone * 0.8, fromTop) * step(0.001, uDone);",
        );
    };
  }

  /** The point of the wall where the last scratch is drawn: 0 = its top, 1 = its end. */
  static scratch(share: number): THREE.Vector3 {
    const { x, y, width } = JailWorld.DAYS;
    return new THREE.Vector3(
      x + width - THREE.MathUtils.lerp(0.826, 0.836, share),
      y - THREE.MathUtils.lerp(0.613, 0.733, share),
      HALF,
    );
  }

  // ---------------------------------------------------------------- light

  private sunlight(): void {
    const { sun } = this;
    sun.castShadow = true;
    sun.shadow.mapSize.set(8192, 2048);
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.012;
    sun.shadow.radius = 2.2;
    this.root.add(sun, sun.target);
    this.shine(-7, 7);
  }

  /** The sun throws shadows between these two places along the corridor. */
  shine(from: number, to: number): void {
    const { sun } = this;
    const mid = (from + to) / 2;
    sun.target.position.set(0.8, 1.5, mid);
    sun.position.copy(sun.target.position).addScaledVector(SUN, -20);
    sun.target.updateMatrixWorld();
    sun.updateMatrixWorld();
    // the picture of the shadows lies along the corridor
    const camera = sun.shadow.camera;
    const view = new THREE.Matrix4()
      .lookAt(sun.position, sun.target.position, new THREE.Vector3(0, 1, 0))
      .setPosition(sun.position)
      .invert();
    const box = new THREE.Box3();
    for (const x of [CORRIDOR.x - 0.4, DEPTH + 0.4])
      for (const y of [-0.1, 3.8])
        for (const z of [from, to])
          box.expandByPoint(new THREE.Vector3(x, y, z).applyMatrix4(view));
    camera.left = box.min.x;
    camera.right = box.max.x;
    camera.bottom = box.min.y;
    camera.top = box.max.y;
    camera.near = 0.5;
    camera.far = -box.min.z + 1;
    camera.updateProjectionMatrix();
  }

  addTo(scene: THREE.Scene): void {
    scene.background = SKY.clone().multiplyScalar(0.9);
    scene.add(this.root);
  }

  update(time: number, pictureHeight: number): void {
    this.motes.update(time, pictureHeight);
  }

  dispose(): void {
    this.light.dispose();
    for (const t of this.textures) t.dispose();
  }
}
