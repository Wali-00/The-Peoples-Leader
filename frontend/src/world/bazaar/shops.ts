import * as THREE from "three";
import type { Bulb } from "./Halos";
import type { Lamp, Screen } from "./LampLight";
import {
  type Trade,
  VEGETABLES,
  fillShop,
  fillTeaStall,
  stand,
} from "./goods";
import type { Kit } from "./Kit";
import { seededRandom } from "../layout";

/** One shop beside the road. side: 1 = +X, -1 = -X. */
export interface Shop {
  side: 1 | -1;
  z: number;
  width: number;
  trade: Trade;
  /** Picture number on the sign sheet. */
  sign: number;
  /** Extra height, so the roofs do not make one straight line. */
  lift: number;
  rust: string;
}

/** Everything but the printing house, which has its own things. */
type Goods = Exclude<Trade, "press">;

const SIGN: Record<Goods, number> = {
  tea: 0,
  vegetables: 1,
  grocery: 2,
  pots: 3,
  fruit: 4,
  medicine: 5,
  cloth: 6,
  hardware: 7,
};

/** The tea stall of the story. */
export const STALL = { z: 0, width: 6.4 };

export function planShops(): Shop[] {
  const r = seededRandom(41);
  const shops: Shop[] = [];
  const colors = ["#dfe8ee", "#ffffff", "#c4d4e0", "#ecd6c8", "#b9cbd8"];
  const make = (side: 1 | -1, z: number, width: number, trade: Goods) =>
    shops.push({
      side,
      z,
      width,
      trade,
      sign: SIGN[trade],
      lift: trade === "tea" ? 0.1 : r() * 0.45,
      rust: colors[Math.floor(r() * colors.length)],
    });
  make(1, STALL.z, STALL.width, "tea");
  const rows: Record<string, Goods[]> = {
    up1: [
      "fruit",
      "cloth",
      "pots",
      "grocery",
      "medicine",
      "vegetables",
      "hardware",
      "tea",
      "cloth",
      "fruit",
    ],
    down1: [
      "grocery",
      "vegetables",
      "hardware",
      "fruit",
      "cloth",
      "pots",
      "medicine",
      "grocery",
      "vegetables",
      "cloth",
    ],
    up2: [
      "vegetables",
      "medicine",
      "grocery",
      "fruit",
      "hardware",
      "cloth",
      "pots",
      "vegetables",
      "grocery",
      "fruit",
    ],
    down2: [
      "pots",
      "fruit",
      "cloth",
      "grocery",
      "vegetables",
      "medicine",
      "hardware",
      "fruit",
      "pots",
      "grocery",
    ],
  };
  const row = (side: 1 | -1, from: number, way: 1 | -1, trades: Goods[]) => {
    let z = from;
    for (const trade of trades) {
      const width = 4.8 + r() * 1.5;
      const gap = 0.35 + (r() < 0.25 ? 1.6 : 0);
      z += way * (gap + width / 2);
      make(side, z, width, trade);
      z += (way * width) / 2;
      if (Math.abs(z) > 58) break;
    }
  };
  row(1, STALL.z + STALL.width / 2, 1, rows.up1);
  row(1, STALL.z - STALL.width / 2, -1, rows.down1);
  row(-1, 0.4, 1, rows.up2);
  row(-1, 0.4, -1, rows.down2);
  return shops;
}

const WARM = new THREE.Color("#ffcf96");
const WHITE = new THREE.Color("#dbe8ff");

export interface Built {
  lamps: Lamp[];
  screens: Screen[];
  /** Bulbs that can be seen, for their glow. */
  bulbs: Bulb[];
}

/**
 * Builds all shops with their goods, bulbs and signs.
 * wanted = leaves some shops out, to make room for another building.
 */
export function buildShops(
  kit: Kit,
  wanted: (side: 1 | -1, z: number) => boolean = () => true,
): Built {
  const built: Built = { lamps: [], screens: [], bulbs: [] };
  planShops().forEach((shop, i) => {
    if (wanted(shop.side, shop.z)) buildShop(kit, shop, i, built);
  });
  return built;
}

/** One shop with its goods. i = its number; 0 is the tea stall. */
export function buildShop(
  kit: Kit,
  shop: Shop,
  i: number,
  built: Built = { lamps: [], screens: [], bulbs: [] },
  road = 0,
): void {
  kit.origin(road, 0, shop.z, shop.side > 0 ? 0 : Math.PI);
  raise(kit, shop, i, built);
  if (shop.trade === "tea" && i === 0) fillTeaStall(kit);
  else if (shop.trade !== "press")
    fillShop(
      kit,
      shop.trade === "tea" ? "grocery" : shop.trade,
      shop.width,
      100 + i,
    );
}

/**
 * An open market stall: a tin roof on posts over tables full of vegetables.
 * It stands round the origin of the kit; its long side runs along z.
 */
export function marketStall(
  kit: Kit,
  length: number,
  seed: number,
  built: Built = { lamps: [], screens: [], bulbs: [] },
): void {
  const r = seededRandom(seed);
  const rust = ["#dfe8ee", "#ecd6c8", "#b9cbd8"][seed % 3];
  const eave = 2.35;
  const ridge = 3.15;
  const half = 2.3;
  slope(kit, [-half - 0.35, eave - 0.1], [0, ridge], length + 0.6, rust);
  slope(kit, [half + 0.35, eave - 0.1], [0, ridge], length + 0.6, rust);
  const posts = Math.max(2, Math.round(length / 2.6) + 1);
  for (let k = 0; k < posts; k++) {
    const z = -length / 2 + (k * length) / (posts - 1);
    for (const s of [-1, 1]) {
      kit.box("wood", [0.11, eave, 0.11], [s * half, eave / 2, z], "#8a6c48");
      kit.bar("wood", [s * half, eave, z], [0, ridge - 0.06, z], 0.04, "#7d6242", 6);
    }
    kit.bar("wood", [-half, eave - 0.03, z], [half, eave - 0.03, z], 0.045, "#7d6242", 6);
  }
  for (const s of [-1, 1])
    kit.box("wood", [0.09, 0.1, length], [s * half, eave, 0], "#7d6242");
  kit.box("concrete", [half * 2 + 0.5, 0.1, length + 0.5], [0, 0.01, 0], "#b9b0a0");
  // a bulb over each half of the table
  for (const s of [-1, 1]) {
    const at = new THREE.Vector3(0, eave - 0.3, s * length * 0.25);
    kit.add("glow", BULB, { at: at.toArray(), color: WARM });
    kit.bar("paint", [0, at.y + 0.03, at.z], [0, ridge - 0.06, at.z], 0.006, "#141210", 4);
    at.applyMatrix4(kit.base);
    built.bulbs.push({ at, color: WARM, size: 1.6 });
    built.lamps.push({ at, light: WARM.clone().multiplyScalar(12), range: 7.5 });
  }
  stand(kit, 0.62, 0, length - 0.8, VEGETABLES, r);
  const { base } = kit;
  const turned = base.clone();
  base.multiply(new THREE.Matrix4().makeRotationY(Math.PI));
  stand(kit, 0.62, 0, length - 0.8, VEGETABLES, r);
  base.copy(turned);
}

/** Walls, roof, posts, sign and lights of one shop. */
function raise(kit: Kit, shop: Shop, i: number, built: Built): void {
  const { width: w, lift, rust } = shop;
  const r = seededRandom(500 + i);
  const half = w / 2;
  const stall = i === 0;
  const eave = 2.75 + lift;
  const ridge = 3.95 + lift;
  const toWorld = (x: number, y: number, z: number) =>
    new THREE.Vector3(x, y, z).applyMatrix4(kit.base);

  // floor: a low concrete step
  kit.box("concrete", [6.1, 0.12, w], [9.15, 0.002, 0], "#c4bdb0");

  // tin walls with wooden corner posts
  const wall = (size: [number, number, number], at: [number, number, number]) =>
    kit.box("tin", size, at, rust);
  for (const s of [-1, 1]) {
    wall([3.7, eave, 0.04], [10.25, eave / 2, s * (half - 0.03)]);
    gable(kit, s * (half - 0.03), eave, ridge, rust);
    kit.box(
      "wood",
      [0.12, eave, 0.12],
      [8.45, eave / 2, s * (half - 0.08)],
      "#7d6242",
    );
  }
  wall([0.04, eave, w], [12.1, eave / 2, 0]);
  if (!stall) {
    // the front wall, with a wide opening
    const side = 0.55 + r() * 0.3;
    for (const s of [-1, 1])
      wall([0.04, eave, side], [8.4, eave / 2, s * (half - side / 2)]);
  }
  wall([0.04, 0.55, w], [8.4, eave - 0.24, 0]);
  kit.box("wood", [0.1, 0.1, w], [8.38, eave - 0.52, 0], "#7d6242");

  // the main roof: two slopes, the ridge runs along the road
  slope(kit, [8.05, eave - 0.05], [10.25, ridge], w + 0.3, rust);
  slope(kit, [12.45, eave - 0.05], [10.25, ridge], w + 0.3, rust);
  kit.bar(
    "metal",
    [10.25, ridge + 0.02, -half - 0.15],
    [10.25, ridge + 0.02, half + 0.15],
    0.07,
    "#6d5648",
  );
  // the veranda roof
  const front = 2.36 + lift * 0.5;
  slope(kit, [5.62, front], [8.45, eave - 0.12], w + 0.1, rust);
  const post = r() < 0.4 && !stall ? "concrete" : "wood";
  const posts = stall || shop.trade === "press" ? [-1, 1] : [-1, 0, 1];
  for (const s of posts)
    kit.box(
      post,
      [0.12, front + 0.1, 0.12],
      [6.12, front / 2, s * (half - 0.12)],
      post === "wood" ? "#8a6c48" : "#b8b2a6",
    );
  kit.box("wood", [0.09, 0.11, w], [6.12, front + 0.07, 0], "#7d6242");
  for (let k = 0; k <= 4; k++) {
    const z = -half + 0.15 + (k * (w - 0.3)) / 4;
    const a = Math.atan2(eave - 0.12 - front, 2.83);
    kit.box(
      "wood",
      [2.85, 0.06, 0.05],
      [7.03, (front + eave - 0.12) / 2 - 0.05, z],
      "#7d6242",
      [0, 0, a],
    );
  }

  // the sign on the front edge of the roof
  if (shop.trade !== "press" && (stall || r() < 0.62)) {
    const sw = Math.min(3.1, w - 1);
    const sh = sw / 4;
    const g = new THREE.PlaneGeometry(sw, sh);
    const uv = g.attributes.uv;
    const col = shop.sign % 2;
    const row = Math.floor(shop.sign / 2);
    for (let k = 0; k < uv.count; k++)
      uv.setXY(k, (uv.getX(k) + col) / 2, 1 - (1 - uv.getY(k) + row) / 4);
    const y = front + 0.12 + sh / 2;
    kit.add("sign", g, { at: [5.6, y, 0], turn: [0, -Math.PI / 2, 0] });
    kit.box("wood", [0.03, sh + 0.05, sw + 0.05], [5.625, y, 0], "#5d4630");
    for (const s of [-1, 1])
      kit.bar(
        "wood",
        [5.65, y - 0.1, s * sw * 0.4],
        [6.3, front + 0.27, s * sw * 0.4],
        0.02,
        "#5d4630",
      );
  }

  // a string of bulbs under the edge of the veranda
  const cool = !stall && r() < 0.22;
  const color = cool ? WHITE : WARM;
  const count = Math.round(w / 0.75);
  const wire: [number, number, number][] = [];
  for (let k = 0; k < count; k++) {
    const z = -half + (w * (k + 0.5)) / count;
    const y = front - 0.07 - Math.sin((k + 0.5) * 1.7) * 0.02;
    wire.push([6.0, y + 0.06, z]);
    kit.add("glow", BULB, { at: [6.0, y - 0.035, z], color });
    kit.bar("paint", [6.0, y, z], [6.0, y + 0.06, z], 0.013, "#1d1a18", 6);
    built.bulbs.push({
      at: toWorld(6.0, y - 0.035, z),
      color,
      size: cool ? 2 : 1.6,
    });
  }
  if (wire.length > 1) kit.tube("paint", wire, 0.006, "#141210", 4);
  const groups = 3;
  for (let k = 0; k < groups; k++)
    built.lamps.push({
      at: toWorld(6.05, front - 0.16, -half + (w * (k + 0.5)) / groups),
      light: color
        .clone()
        .multiplyScalar((count / groups) * (cool ? 3.4 : 3.6) * 1.0),
      range: 7.5,
    });

  // a bulb or a tube in the room
  const tube = !stall && r() < 0.45;
  const lampAt: [number, number, number] = [9.6, eave - 0.35, 0];
  if (tube) {
    kit.bar(
      "glow",
      [9.6, lampAt[1], -0.6],
      [9.6, lampAt[1], 0.6],
      0.018,
      WHITE,
    );
    kit.box("paint", [0.06, 0.04, 1.3], [9.6, lampAt[1] + 0.04, 0], "#b9bdc0");
  } else {
    kit.add("glow", BULB, { at: lampAt, color: WARM });
    kit.bar(
      "paint",
      [9.6, lampAt[1] + 0.03, 0],
      [9.6, eave + 0.6, 0],
      0.006,
      "#141210",
      4,
    );
  }
  built.lamps.push({
    at: toWorld(...lampAt),
    light: (tube ? WHITE : WARM).clone().multiplyScalar(tube ? 9 : 10),
    range: 7,
  });

  // what stops the light
  const screen = (
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    z0 = -half,
    z1 = half,
  ) => {
    const a = toWorld(x0, y0, z0);
    const b = toWorld(x1, y1, z1);
    built.screens.push({
      x0: a.x,
      y0,
      x1: b.x,
      y1,
      z0: Math.min(a.z, b.z),
      z1: Math.max(a.z, b.z),
    });
  };
  screen(5.62, front, 8.45, eave - 0.12);
  screen(8.05, eave - 0.05, 10.25, ridge);
  screen(10.25, ridge, 12.45, eave - 0.05);
  screen(12.1, 0, 12.1, eave);
  for (const s of [-1, 1]) {
    const z = toWorld(0, 0, s * half).z;
    const xs = [toWorld(8.4, 0, 0).x, toWorld(12.1, 0, 0).x].sort(
      (a, b) => a - b,
    );
    built.screens.push({
      x0: xs[0],
      x1: xs[1],
      y0: 0,
      y1: ridge,
      z0: z,
      z1: z,
    });
  }
}

const BULB = new THREE.SphereGeometry(0.034, 10, 8);

/** A tin roof plane from its lower to its upper edge (x, y). */
function slope(
  kit: Kit,
  low: [number, number],
  high: [number, number],
  width: number,
  color: string,
): void {
  const dx = high[0] - low[0];
  const dy = high[1] - low[1];
  const length = Math.hypot(dx, dy);
  // real waves in the sheet, so its edge is not a straight line
  const waves = Math.round(width / 0.11);
  const g = new THREE.PlaneGeometry(width, length, waves * 4, 1);
  const p = g.attributes.position;
  const uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    p.setZ(i, Math.sin((p.getX(i) / 0.11) * Math.PI * 2) * 0.011);
    uv.setXY(
      i,
      p.getX(i) / 3.2 + low[0] * 0.31 + kit.base.elements[14] * 0.17,
      p.getY(i) / 4.2 + low[0] * 0.13,
    );
  }
  // Stand the sheet up so that its "up" runs from the lower to the upper edge.
  const up = new THREE.Vector3(dx, dy, 0).normalize();
  const out = new THREE.Vector3(-dy, dx, 0).normalize();
  if (out.y < 0) out.negate();
  const along = up.clone().cross(out);
  g.applyMatrix4(new THREE.Matrix4().makeBasis(along, up, out));
  g.computeVertexNormals();
  kit.add("tin", g, {
    at: [(low[0] + high[0]) / 2, (low[1] + high[1]) / 2, 0],
    color,
  });
}

/** The three-cornered piece of wall under the roof. */
function gable(
  kit: Kit,
  z: number,
  eave: number,
  ridge: number,
  color: string,
): void {
  const g = new THREE.BufferGeometry();
  const x = [8.4, 12.1, 10.25];
  const y = [eave - 0.02, eave - 0.02, ridge - 0.05];
  g.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(
      x.flatMap((v, i) => [v, y[i], z]),
      3,
    ),
  );
  g.setAttribute(
    "uv",
    new THREE.Float32BufferAttribute(
      x.flatMap((v, i) => [v / 3.2, y[i] / 4.2]),
      2,
    ),
  );
  g.setIndex(z > 0 ? [0, 1, 2] : [0, 2, 1]);
  g.computeVertexNormals();
  kit.add("tin", g, { color });
}
