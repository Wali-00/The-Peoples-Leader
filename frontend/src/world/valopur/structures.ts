import * as THREE from "three";
import type { CollisionWorld } from "../../engine/Collision";
import { Kit, type Look } from "../bazaar/Kit";
import {
  type Built,
  type Shop,
  buildShop,
  marketStall,
  planShops,
} from "../bazaar/shops";
import { LIGHT_SHAPES } from "../bazaar/goods";
import type { Bulb } from "../bazaar/Halos";
import type { LampRow } from "../bazaar/LampLight";
import { type RestPlace, bench, moved } from "../RestPlace";
import type { Ground } from "./Ground";
import { seededRandom } from "../layout";
import {
  BAMBOO_BRIDGE,
  BRIDGE,
  CROSS_X,
  GHATS,
  JETTY,
  ROAD_Z,
  type Rect,
} from "./plan";

type Surfaces = Record<Look, THREE.Material>;
const BAMBOO = "#c8b070";

/** Shops of the main road that stay; the others make room for salon, clothes shop, shoe shop and lanes. */
const kept = ({ side, z: x }: Shop): boolean =>
  side < 0
    ? x > -36.5 && x < 44.5 && !(x > 13.6 && x < 19.4)
    : (x > -37 && x < -22) || (x > 3 && x < 9.2) || (x > 28 && x < 47.5);

/** The steps down to the pond, with the landing above them. */
export function ghatRects(): Rect[] {
  const side = GHAT.wide / 2 - 0.05;
  const long = GHAT.steps * GHAT.tread + 0.5;
  return GHATS.map(([x, z, alongX]) =>
    alongX
      ? [x - 0.8, z - side, x + long, z + side]
      : [x - side, z - 0.8, x + side, z + long],
  );
}

/** Where the tea stall stands, along the main road. */
export const TEA_X = 24.68;

/** This shop of the main road is the printing house. */
const PRESS = 6;

/** The tea stall of the story and the other shops of the main road. */
function mainRow(): { shop: Shop; number: number }[] {
  const all = planShops();
  const rows = all.map((shop, number) => ({ shop, number }));
  return [
    { shop: { ...all[0], z: TEA_X }, number: 0 },
    ...rows
      .filter(({ shop }) => kept(shop))
      .map(({ shop, number }) => ({ shop: number === PRESS ? { ...shop, trade: "press" as const } : shop, number })),
  ];
}

/** ভালোপুর ছাপাখানা; one can walk into it. */
export const PRESS_HOUSE = { ...planShops()[PRESS], trade: "press" as const };

/** The shops of the lane that leads to the school. */
const LANE_SHOPS: Shop[] = [
  [1, -8.1, 5.5, "medicine", 0.3],
  [1, -13.9, 5.2, "cloth", 0.05],
  [1, -19.3, 4.9, "grocery", 0.4],
  [-1, -8.4, 5.4, "hardware", 0.2],
  [-1, -14.2, 5, "fruit", 0.42],
  [-1, -19.6, 5, "pots", 0.1],
].map(([side, z, width, trade, lift], i) => ({
  side: side as 1 | -1,
  z: z as number,
  width: width as number,
  trade: trade as Shop["trade"],
  sign: { medicine: 5, cloth: 6, grocery: 2, hardware: 7, fruit: 4, pots: 3 }[
    trade as string
  ]!,
  lift: lift as number,
  rust: ["#ecd6c8", "#dfe8ee", "#c4d4e0"][i % 3],
}));

/** Open stalls of the vegetable market: middle, length, and whether they stand along x. */
const STALLS: [x: number, z: number, length: number, alongX: boolean][] = [
  [-16.5, -12, 7.6, true],
  [-6.5, -12, 7.6, true],
  [-16.5, -21.5, 7.6, true],
  [-6.5, -21.5, 7.6, true],
  [1.2, -17, 9.4, false],
];

/** From the middle of a road to the front and the back of its shops. */
const FRONT = 5.45;
const BACK = 12.45;

const rectOf = ({ side, z: x, width }: Shop): Rect => {
  const [a, b] = side > 0 ? [-BACK, -FRONT] : [FRONT, BACK];
  return [x - width / 2, ROAD_Z + a, x + width / 2, ROAD_Z + b];
};
export const PRESS_RECT = rectOf(PRESS_HOUSE);

/** The ground every shop stands on. */
export function shopRects(): Rect[] {
  const main = mainRow().map(({ shop }) => rectOf(shop));
  const lane = LANE_SHOPS.map(({ side, z, width }): Rect => {
    const [a, b] = side > 0 ? [FRONT, BACK] : [-BACK, -FRONT];
    return [CROSS_X + a, z - width / 2, CROSS_X + b, z + width / 2];
  });
  return [...main, ...lane];
}

export function stallRects(): Rect[] {
  return STALLS.map(([x, z, length, alongX]): Rect => {
    const [w, d] = alongX ? [length / 2, 2.4] : [2.4, length / 2];
    return [x - w, z - d, x + w, z + d];
  });
}

/** Goods are hidden from this far on; walls and roofs stay. */
const SMALL = /shiny|paint|metal|glow|jute/;

function finish(group: THREE.Group): THREE.Group {
  for (const mesh of group.children as THREE.Mesh[]) {
    mesh.castShadow = /tin|wood|concrete|jute/.test(mesh.name);
    mesh.receiveShadow = true;
    mesh.userData.small = SMALL.test(mesh.name);
  }
  return group;
}

/** Lamps with the light they give at night, and what one sees of them. */
export interface Lamps {
  rows: LampRow[];
  bulbs: Bulb[];
}

const dark = (): Built => ({ lamps: [], screens: [], bulbs: [] });

/** All shops but those one can enter, the market behind them, the benches and lamps there. */
export function createShops(surfaces: Surfaces): {
  rows: THREE.Group[];
  seats: RestPlace[];
  lamps: Lamps;
} {
  const main = new Kit(LIGHT_SHAPES);
  const [road, side] = [dark(), dark()];
  for (const { shop, number } of mainRow()) buildShop(main, shop, number, road);
  const row = finish(main.build(surfaces));
  // the shops were planned for a road along z; this one runs along x
  row.rotation.y = Math.PI / 2;
  row.position.z = ROAD_Z;
  const lane = new Kit(LIGHT_SHAPES);
  LANE_SHOPS.forEach((shop, i) => buildShop(lane, shop, 60 + i, side, CROSS_X));
  const market = new Kit(LIGHT_SHAPES);
  STALLS.forEach(([x, z, length, alongX], i) => {
    market.origin(x, 0, z, alongX ? Math.PI / 2 : 0);
    marketStall(market, length, 80 + i, side);
  });
  row.updateMatrixWorld(true);
  for (const bulb of road.bulbs) bulb.at.applyMatrix4(row.matrixWorld);
  return {
    lamps: {
      rows: [{ ...road, moved: row.matrixWorld.clone() }, side],
      bulbs: [...road.bulbs, ...side.bulbs],
    },
    rows: [row, finish(lane.build(surfaces)), finish(market.build(surfaces))],
    seats: [
      ...main.seats.map((place) => moved(place, row.matrixWorld)),
      ...lane.seats,
      ...market.seats,
    ],
  };
}

/** Bridges, the steps of the pond, and poles with wires and street lamps. */
export function createStructures(
  surfaces: Surfaces,
  ground: Ground,
  walls: ((w: CollisionWorld) => void)[],
  lamps: Lamps,
): THREE.Group {
  const kit = new Kit();
  mainBridge(kit);
  bambooBridge(kit);
  jetty(kit);
  poles(kit);
  streetLamps(kit, lamps);
  reliefStore(kit);
  for (const [x, z, alongX] of GHATS) {
    ghat(kit, x, z, alongX);
    const [w, l] = [GHAT.wide / 2, GHAT.steps * GHAT.tread];
    // the landing above the steps
    ground.add({
      rect: alongX ? [x - 1.6, z - w, x, z + w] : [x - w, z - 1.6, x + w, z],
      y: 0.03,
      run: 0.15,
    });
    ground.add({
      rect: alongX ? [x, z - w, x + l, z + w] : [x - w, z, x + w, z + l],
      y: 0,
      to: -GHAT.steps * GHAT.rise,
      axis: alongX ? "x" : "z",
      steps: GHAT.steps,
      run: 0.1,
    });
  }
  const [px0, , px1] = PRESS_RECT;
  ground.add({ rect: [px0, ROAD_Z - 12.1, px1, ROAD_Z - 6.1], y: 0.062, run: 0.15 });
  walls.push((w) => {
    const box = (
      x0: number,
      x1: number,
      z0: number,
      z1: number,
      top: number,
      bottom = -9,
    ) =>
      w.addBox(
        new THREE.Box3(
          new THREE.Vector3(x0, bottom, z0),
          new THREE.Vector3(x1, top, z1),
        ),
      );
    const [bx0, bz0, bx1, bz1] = BRIDGE;
    box(bx0, bx1, bz0 - 0.1, bz0 + 0.25, 1); // railings
    box(bx0, bx1, bz1 - 0.25, bz1 + 0.1, 1);
    // nobody swims under a bridge: he would come out on top of it
    box(bx0, bx1, bz0 + 0.3, bz1 - 0.3, -0.2);
    const [x0, z0, x1, z1] = BAMBOO_BRIDGE;
    box(x0 + 0.7, x1 - 0.7, z0 - 0.12, z0 + 0.02, 1.1);
    box(x0 + 0.7, x1 - 0.7, z1 - 0.02, z1 + 0.12, 1.1);
    box(x0 + 0.7, x1 - 0.7, z0, z1, -0.2);
    const [jx0, jz0, jx1, jz1] = JETTY;
    box(jx0 + 2.3, jx1, jz0, jz1, -0.2);
    // the walls of the printing house, higher than anybody jumps
    const [behind, front] = [ROAD_Z - 12.1, ROAD_Z - 8.4];
    box(px0, px1, behind - 0.35, behind + 0.03, 3, 0);
    box(px0 - 0.03, px0 + 0.08, behind, front, 3, 0);
    box(px1 - 0.08, px1 + 0.03, behind, front, 3, 0);
    // under the roof before it the camera comes nearer; nobody reaches up there
    box(px0, px1, front, front + 2.75, 2.85, 2.25);
  });
  ground.add(
    { rect: BRIDGE, y: 0, run: 0.05 },
    { rect: BAMBOO_BRIDGE, y: 0.12, run: 0.35 },
    { rect: JETTY, y: JETTY_Y, run: 0.35 },
    { rect: SHED, y: 0.1, run: 0.1 },
  );
  return finish(kit.build(surfaces));
}

/** The store of the Union Parishad for the rice of the relief: a shed of tin, open to the west. */
export const SHED: Rect = [47.4, -41.4, 51.4, -36.4];

function reliefStore(kit: Kit): void {
  const [x0, z0, x1, z1] = SHED;
  const [mx, mz] = [(x0 + x1) / 2, (z0 + z1) / 2];
  const [wide, long] = [x1 - x0, z1 - z0];
  const [front, back] = [2.75, 2.3];
  const tin = "#a9b2a8";
  const post = "#6b4a2c";
  kit.box("concrete", [wide, 0.3, long], [mx, -0.05, mz], "#bdb6a8");
  for (const x of [x0 + 0.12, x1 - 0.08])
    for (const z of [z0 + 0.08, mz, z1 - 0.08]) {
      const high = x < mx ? front : back;
      if (x < mx && z === mz) continue; // the way in
      kit.box("wood", [0.09, high, 0.09], [x, high / 2, z], post);
    }
  // the walls stop below the roof, so air and light come in
  kit.box("tin", [0.03, back - 0.3, long], [x1 - 0.02, 0.1 + (back - 0.3) / 2, mz], tin);
  for (const z of [z0 + 0.02, z1 - 0.02]) kit.box("tin", [wide - 0.1, back - 0.3, 0.03], [mx, 0.1 + (back - 0.3) / 2, z], tin);
  kit.box("wood", [0.08, 0.1, long], [x0 + 0.12, front - 0.03, mz], post);
  kit.box("wood", [0.08, 0.1, long], [x1 - 0.08, back - 0.03, mz], post);
  const slope = Math.atan2(front - back, wide - 0.2);
  kit.box("tin", [(wide + 0.9) / Math.cos(slope), 0.035, long + 0.7], [mx, (front + back) / 2 + 0.06, mz], "#b98f78", [0, 0, -slope]);
}

const GHAT = { wide: 5.2, steps: 13, tread: 0.36, rise: 0.19 };

function ghat(kit: Kit, x: number, z: number, alongX: boolean): void {
  const { wide, steps, tread, rise } = GHAT;
  const put = (
    along: number,
    length: number,
    side: number,
    width: number,
    top: number,
    high: number,
    color: string,
  ) =>
    kit.box(
      "concrete",
      alongX ? [length, high, width] : [width, high, length],
      alongX
        ? [x + along + length / 2, top - high / 2, z + side]
        : [x + side, top - high / 2, z + along + length / 2],
      color,
    );
  put(-1.6, 1.62, 0, wide + 0.9, 0.03, 0.3, "#d8b9a6");
  for (let i = 0; i < steps; i++)
    put(i * tread, tread + 0.02, 0, wide, -i * rise, 0.7, i % 2 ? "#c98f78" : "#d6a48d");
  // low walls to sit on, stepping down with the stairs
  for (const s of [-1, 1])
    for (let i = 0; i < 4; i++)
      put(
        i * tread * 3.2 - (i ? 0 : 1.6),
        tread * 3.2 + (i ? 0 : 1.6),
        s * (wide / 2 + 0.22),
        0.44,
        0.42 - i * rise * 3.2,
        1.5,
        "#e6dccb",
      );
}

/** The low walls beside the steps: the upper part is just as high as a bench. */
export function ghatSeats(): RestPlace[] {
  const side = GHAT.wide / 2 + 0.22;
  return GHATS.flatMap(([x, z, alongX]) =>
    [-side, side].map((s) =>
      alongX
        ? bench(x - 0.3, 0.42, z + s, 0, 1)
        : bench(x + s, 0.42, z - 0.3, Math.PI / 2, 1),
    ),
  );
}

/** A concrete bridge with railings of concrete posts and iron pipes. */
function mainBridge(kit: Kit): void {
  const [x0, z0, x1, z1] = BRIDGE;
  const long = x1 - x0;
  const mx = (x0 + x1) / 2;
  const mz = (z0 + z1) / 2;
  const grey = "#b5afa3";
  kit.box("concrete", [long, 0.34, z1 - z0], [mx, -0.19, mz], grey);
  for (const z of [z0 + 1.2, mz, z1 - 1.2])
    kit.box("concrete", [long, 0.5, 0.35], [mx, -0.6, z], "#9f998d");
  for (const x of [mx - 3.2, mx + 3.2])
    kit.box("concrete", [0.5, 3.4, z1 - z0 - 0.6], [x, -2.3, mz], "#97917f");
  for (const z of [z0 + 0.05, z1 - 0.05]) {
    kit.box("concrete", [long, 0.2, 0.32], [mx, 0.08, z], "#c4beb1");
    for (let k = 0; k <= 8; k++) {
      const x = x0 + 0.12 + (k * (long - 0.24)) / 8;
      kit.box("concrete", [0.2, 0.95, 0.2], [x, 0.55, z], k % 2 ? "#d8d3c6" : "#c9c3b5");
    }
    for (const y of [0.5, 0.88])
      kit.bar("metal", [x0, y, z], [x1, y, z], 0.032, "#7d8a86");
  }
}

const JETTY_Y = 0.1;

/** The landing place: planks on bamboo posts, with thick posts at the end to tie the boats to. */
function jetty(kit: Kit): void {
  const r = seededRandom(9);
  const [x0, z0, x1, z1] = JETTY;
  const wide = z1 - z0;
  const mz = (z0 + z1) / 2;
  for (const z of [z0 + 0.14, z1 - 0.14])
    kit.bar("shiny", [x0, JETTY_Y - 0.1, z], [x1, JETTY_Y - 0.1, z], 0.055, BAMBOO);
  for (let x = x0 + 0.1; x < x1; x += 0.2)
    kit.box(
      "wood",
      [0.185, 0.035, wide + r() * 0.12],
      [x, JETTY_Y - 0.018 + r() * 0.006, mz + (r() - 0.5) * 0.05],
      new THREE.Color("#a58560").multiplyScalar(0.75 + r() * 0.4),
      [0, (r() - 0.5) * 0.03, 0],
    );
  for (let x = x0 + 2.2; x < x1; x += 1.75)
    for (const z of [z0 + 0.06, z1 - 0.06])
      kit.bar("shiny", [x, -3.6, z], [x, JETTY_Y - 0.04, z], 0.05, "#a98f55");
  for (const z of [z0 - 0.06, z1 + 0.06]) {
    kit.bar("wood", [x1 - 0.12, -3.6, z], [x1 - 0.12, 0.72, z], 0.075, "#6b5138", 10);
    for (const y of [0.42, 0.46, 0.5])
      kit.add("jute", new THREE.TorusGeometry(0.085, 0.016, 6, 14), {
        at: [x1 - 0.12, y, z],
        turn: [Math.PI / 2, 0, 0],
        color: "#c9b079",
      });
  }
  // two bars across the end, so nobody walks into the river
  for (const y of [0.34, 0.62])
    kit.bar("shiny", [x1 - 0.12, y, z0 - 0.2], [x1 - 0.12, y, z1 + 0.2], 0.032, BAMBOO);
}

/** The sako: bamboo poles, a woven way to walk on, and a rail for the hands. */
function bambooBridge(kit: Kit): void {
  const r = seededRandom(5);
  const [x0, z0, x1, z1] = BAMBOO_BRIDGE;
  const mz = (z0 + z1) / 2;
  const y = 0.08;
  for (const z of [z0 + 0.15, mz, z1 - 0.15])
    kit.bar("shiny", [x0, y - 0.09, z], [x1, y - 0.09, z], 0.05, BAMBOO);
  for (let x = x0 + 0.05; x < x1; x += 0.105)
    kit.bar(
      "shiny",
      [x, y - 0.01 + r() * 0.012, z0 - 0.02 - r() * 0.08],
      [x + (r() - 0.5) * 0.03, y - 0.01 + r() * 0.012, z1 + 0.02 + r() * 0.08],
      0.03 + r() * 0.012,
      new THREE.Color(BAMBOO).multiplyScalar(0.72 + r() * 0.42),
      6,
    );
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

/** Concrete poles with wires, beside the main road and the lane to the school. */
function poles(kit: Kit): void {
  const line = (spots: [number, number][], alongX: boolean) => {
    for (const [x, z] of spots) {
      kit.add("concrete", new THREE.CylinderGeometry(0.09, 0.16, 8.6, 10), {
        at: [x, 4.3, z],
        color: "#a8a398",
      });
      for (const y of [7.7, 8.25])
        kit.box(
          "wood",
          alongX ? [0.09, 0.09, 1.5] : [1.5, 0.09, 0.09],
          [x, y, z],
          "#6a5a48",
        );
    }
    for (let i = 0; i < spots.length - 1; i++)
      for (const [k, y] of [
        [-0.65, 7.86],
        [0.65, 7.86],
        [-0.3, 8.41],
        [0.3, 8.41],
      ]) {
        const [a, b] = [spots[i], spots[i + 1]];
        kit.tube(
          "paint",
          Array.from({ length: 7 }, (_, n): [number, number, number] => {
            const t = n / 6;
            const sag = Math.sin(t * Math.PI) * 0.6;
            return [
              a[0] + (b[0] - a[0]) * t + (alongX ? 0 : k),
              y - sag,
              a[1] + (b[1] - a[1]) * t + (alongX ? k : 0),
            ];
          }),
          0.012,
          "#0c0c0d",
          3,
          12,
        );
      }
  };
  const main: [number, number][] = [];
  for (const [x] of MAIN_POLES) main.push([x, ROAD_Z + 5.25]);
  line(main, true);
  line(LANE_POLES, false);
}

/** Which poles have a lamp: place, and the way to the middle of the road. */
const STREET_LAMPS: [x: number, z: number, dx: number, dz: number][] = [
  [-62, ROAD_Z + 5.25, 0, -1],
  [-37.6, ROAD_Z + 5.25, 0, -1],
  [-16.9, ROAD_Z + 5.25, 0, -1],
  [13.4, ROAD_Z + 5.25, 0, -1],
  [45.4, ROAD_Z + 5.25, 0, -1],
  [67.5, ROAD_Z + 5.25, 0, -1],
  [12.6, -24.2, 1, 0],
  [17.2, -48.6, 1, 0],
];
const ORANGE = new THREE.Color("#ffb866");

function streetLamps(kit: Kit, { rows, bulbs }: Lamps): void {
  const lamps = STREET_LAMPS.map(([x, z, dx, dz]) => {
    const out = (far: number, y: number): [number, number, number] => [x + dx * far, y, z + dz * far];
    kit.tube("metal", [out(0, 6.1), out(0.35, 6.55), out(1, 6.72)], 0.028, "#8a8e92", 8);
    const size = (long: number, high: number, wide: number): [number, number, number] =>
      dx ? [long, high, wide] : [wide, high, long];
    kit.box("paint", size(0.5, 0.1, 0.2), out(1.12, 6.7), "#7c8084");
    kit.box("glow", size(0.32, 0.02, 0.13), out(1.12, 6.64), ORANGE);
    const at = new THREE.Vector3(...out(1.12, 6.5));
    bulbs.push({ at, color: ORANGE, size: 6.5 });
    return { at, light: ORANGE.clone().multiplyScalar(62), range: 17, hooded: true };
  });
  rows.push({ lamps, screens: [] });
}

const MAIN_POLES = [-140, -112, -86, -62, -37.6, -16.9, 13.4, 45.4, 67.5, 86.5, 112, 140].map(
  (x) => [x],
);
const LANE_POLES: [number, number][] = [
  [13.4, 13.45],
  [12.6, -24.2],
  [17.2, -48.6],
  [17.6, -76],
  [19.6, -104],
  [22.6, -134],
];
/** Solid posts: x, z. */
export const POLES: [number, number][] = [
  ...MAIN_POLES.map(([x]): [number, number] => [x, ROAD_Z + 5.25]),
  ...LANE_POLES,
];
