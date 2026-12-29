import * as THREE from "three";
import { seededRandom } from "../layout";
import { type Kit, turned } from "./Kit";

type Random = () => number;

/** What a shop sells. */
export type Trade =
  | "tea"
  | "vegetables"
  | "grocery"
  | "pots"
  | "fruit"
  | "medicine"
  | "cloth"
  | "hardware"
  /** No goods: the printing house has its own things, see PrintShop.ts. */
  | "press";

/** The same shapes with fewer triangles, for a place that is played, not filmed. */
export const LIGHT_SHAPES = new Map<
  THREE.BufferGeometry,
  THREE.BufferGeometry
>();

/** A turned shape that also has a lighter twin. */
function shaped(
  profile: [number, number][],
  sides: number,
  smooth = 0,
): THREE.BufferGeometry {
  const full = turned(profile, sides, smooth);
  LIGHT_SHAPES.set(
    full,
    turned(profile, Math.ceil(sides * 0.62), Math.ceil(smooth * 0.45)),
  );
  return full;
}

const ROUGH_BALL = new THREE.SphereGeometry(1, 8, 6);
LIGHT_SHAPES.set(ROUGH_BALL, new THREE.SphereGeometry(1, 6, 4));
/** An open sack with a rolled rim. */
const SACK = shaped(
  [
    [0.02, 0],
    [0.23, 0.0],
    [0.28, 0.08],
    [0.3, 0.3],
    [0.27, 0.52],
    [0.255, 0.6],
    [0.285, 0.645],
    [0.29, 0.605],
    [0.25, 0.56],
  ],
  18,
  26,
);
const TIED_SACK = shaped(
  [
    [0.02, 0],
    [0.24, 0.01],
    [0.3, 0.12],
    [0.31, 0.4],
    [0.26, 0.62],
    [0.1, 0.74],
    [0.05, 0.78],
    [0.12, 0.88],
    [0.03, 0.88],
  ],
  16,
  24,
);
const HEAP = shaped(
  [
    [0.26, 0],
    [0.2, 0.07],
    [0.1, 0.125],
    [0.001, 0.15],
  ],
  16,
);
/** The round water pot (kolshi). */
const POT = shaped(
  [
    [0.03, 0],
    [0.1, 0.005],
    [0.17, 0.07],
    [0.195, 0.16],
    [0.165, 0.255],
    [0.09, 0.305],
    [0.082, 0.335],
    [0.12, 0.365],
    [0.108, 0.37],
    [0.07, 0.33],
    [0.06, 0.26],
  ],
  18,
  30,
);
/** The wide cooking pot (hari). */
const BOWL = shaped(
  [
    [0.02, 0],
    [0.11, 0.01],
    [0.19, 0.08],
    [0.205, 0.15],
    [0.18, 0.2],
    [0.205, 0.225],
    [0.19, 0.225],
    [0.16, 0.18],
  ],
  18,
  22,
);
const BASKET = shaped(
  [
    [0.02, 0],
    [0.24, 0.0],
    [0.33, 0.16],
    [0.345, 0.17],
    [0.33, 0.175],
    [0.24, 0.02],
  ],
  18,
);
export const GLASS = shaped(
  [
    [0.005, 0.002],
    [0.024, 0.0],
    [0.026, 0.02],
    [0.034, 0.088],
    [0.031, 0.088],
    [0.024, 0.03],
  ],
  14,
);
const JAR = shaped(
  [
    [0.01, 0],
    [0.085, 0.0],
    [0.09, 0.02],
    [0.09, 0.18],
    [0.07, 0.205],
    [0.07, 0.215],
  ],
  14,
);
const LID = new THREE.CylinderGeometry(0.075, 0.075, 0.03, 14);
const KETTLE = shaped(
  [
    [0.02, 0],
    [0.12, 0.0],
    [0.15, 0.05],
    [0.14, 0.13],
    [0.08, 0.185],
    [0.075, 0.2],
    [0.02, 0.215],
    [0.018, 0.24],
    [0.001, 0.245],
  ],
  20,
  30,
);

const pick = <T>(list: T[], r: Random): T =>
  list[Math.floor(r() * list.length)];
const shade = (color: string, r: Random, by = 0.25) =>
  new THREE.Color(color).multiplyScalar(1 - by / 2 + r() * by);

export function sack(
  kit: Kit,
  x: number,
  y: number,
  z: number,
  r: Random,
  fill?: string,
): void {
  const size = 0.95 + r() * 0.2;
  kit.add("jute", fill ? SACK : TIED_SACK, {
    at: [x, y, z],
    turn: [(r() - 0.5) * 0.06, r() * 6, (r() - 0.5) * 0.06],
    size: [size, size * (0.95 + r() * 0.12), size],
    color: shade("#e8dcc4", r, 0.3),
  });
  if (fill)
    kit.add("paint", HEAP, {
      at: [x, y + 0.56 * size, z],
      size: [size, size, size],
      color: fill,
    });
}

/** A basket or crate full of round things. */
function heap(
  kit: Kit,
  x: number,
  y: number,
  z: number,
  r: Random,
  kind: Produce,
  container: "basket" | "crate",
): void {
  if (container === "basket")
    kit.add("jute", BASKET, { at: [x, y, z], color: shade("#c79a56", r) });
  else {
    for (const s of [-1, 1]) {
      kit.box(
        "wood",
        [0.6, 0.16, 0.02],
        [x, y + 0.08, z + s * 0.24],
        "#c9a878",
      );
      kit.box(
        "wood",
        [0.02, 0.16, 0.48],
        [x + s * 0.3, y + 0.08, z],
        "#c9a878",
      );
    }
    kit.box("wood", [0.6, 0.02, 0.48], [x, y + 0.01, z], "#a08058");
  }
  const { size, color } = kind;
  const biggest = Math.max(size[0], size[2]);
  const small = Math.min(...size);
  const rows = 3;
  for (let layer = 0; layer < rows; layer++) {
    const reach = 0.27 - layer * 0.085;
    const count = Math.min(
      34,
      Math.ceil(((reach * reach * 3.14) / (biggest * small * 4)) * 1.15),
    );
    for (let i = 0; i < count; i++) {
      const a = i * 2.4 + layer;
      const d = reach * Math.sqrt((i + 0.4) / count);
      kit.add(kind.shiny ? "shiny" : "paint", ROUGH_BALL, {
        at: [
          x + Math.cos(a) * d,
          y + 0.1 + layer * Math.min(0.075, small * 1.5) + r() * 0.015,
          z + Math.sin(a) * d * 0.92,
        ],
        turn: [r() * 0.5, r() * 6, r() * 0.5],
        size,
        color: shade(pick(color, r), r, 0.35),
      });
    }
  }
}

interface Produce {
  size: [number, number, number];
  color: string[];
  shiny?: boolean;
}

export const VEGETABLES: Produce[] = [
  { size: [0.04, 0.036, 0.04], color: ["#b8200f", "#c8381a"], shiny: true }, // tomato
  { size: [0.045, 0.035, 0.036], color: ["#a5834f", "#8f6d3d"] }, // potato
  { size: [0.075, 0.034, 0.034], color: ["#351338", "#4a1a4c"], shiny: true }, // aubergine
  { size: [0.13, 0.052, 0.052], color: ["#7fa04a", "#93b25e"] }, // gourd
  { size: [0.1, 0.085, 0.1], color: ["#8fb06a", "#a7c283"] }, // cabbage
  { size: [0.035, 0.032, 0.035], color: ["#8a3040", "#a04a52"] }, // onion
  { size: [0.05, 0.01, 0.01], color: ["#2f6a1c", "#3f7d24"], shiny: true }, // chilli
  { size: [0.08, 0.022, 0.022], color: ["#3d6b25", "#57823a"] }, // okra, cucumber
  { size: [0.09, 0.03, 0.03], color: ["#c65a18", "#d06a22"] }, // carrot
  { size: [0.075, 0.07, 0.08], color: ["#e6e0c8", "#d8d2b4"] }, // cauliflower
];

const FRUITS: Produce[] = [
  { size: [0.042, 0.04, 0.042], color: ["#a81a14", "#c43a1e"], shiny: true }, // apple
  { size: [0.042, 0.04, 0.042], color: ["#d8781a", "#e08c22"] }, // orange
  { size: [0.055, 0.045, 0.045], color: ["#c79a28", "#8d9a30"] }, // mango
  { size: [0.05, 0.047, 0.05], color: ["#86a03a", "#9db04a"] }, // guava
  { size: [0.02, 0.02, 0.02], color: ["#3a1440", "#4f1f4e"], shiny: true }, // grapes
  { size: [0.12, 0.11, 0.11], color: ["#2c4a1c", "#3c5f28"], shiny: true }, // melon
];

/** A tilted wooden stand with rows of baskets. */
export function stand(
  kit: Kit,
  x: number,
  z: number,
  length: number,
  kinds: Produce[],
  r: Random,
): void {
  const step = 0.72;
  const count = Math.floor(length / step);
  for (let row = 0; row < 3; row++) {
    const y = 0.42 + row * 0.2;
    const rx = x + row * 0.62;
    kit.box("wood", [0.64, 0.035, length], [rx, y, z], "#b89468");
    for (const s of [-1, 1])
      kit.box(
        "wood",
        [0.06, y, 0.06],
        [rx, y / 2, z + s * (length / 2 - 0.08)],
        "#8f7048",
      );
    for (let i = 0; i < count; i++)
      heap(
        kit,
        rx,
        y + 0.02,
        z + (i - (count - 1) / 2) * step,
        r,
        pick(kinds, r),
        r() < 0.65 ? "basket" : "crate",
      );
  }
  kit.box("wood", [0.03, 0.4, length], [x - 0.32, 0.22, z], "#9a7a50");
}

/** Shelves against a wall, full of packets, tins and bottles. */
export function shelves(
  kit: Kit,
  x: number,
  z: number,
  length: number,
  height: number,
  r: Random,
  colors: string[],
  things: ("box" | "jar" | "bottle")[] = ["box", "jar", "bottle"],
): void {
  const rows = Math.floor(height / 0.42);
  for (let row = 0; row <= rows; row++)
    kit.box("wood", [0.32, 0.03, length], [x, 0.35 + row * 0.42, z], "#a88560");
  for (const s of [-1, 0, 1])
    kit.box(
      "wood",
      [0.32, height + 0.35, 0.035],
      [x, (height + 0.35) / 2, z + (s * length) / 2],
      "#94724c",
    );
  for (let row = 0; row < rows; row++) {
    const y = 0.365 + row * 0.42;
    let at = -length / 2 + 0.12;
    while (at < length / 2 - 0.15) {
      const thing = pick(things, r);
      const color = shade(pick(colors, r), r, 0.6)
        .multiplyScalar(0.5)
        .lerp(new THREE.Color("#6b5a48"), 0.25 + r() * 0.3);
      if (thing === "box") {
        const w = 0.08 + r() * 0.1;
        const h = 0.12 + r() * 0.2;
        kit.box(
          "paint",
          [0.16, h, w],
          [x - 0.04, y + h / 2, z + at + w / 2],
          color,
        );
        at += w + 0.012;
      } else if (thing === "jar") {
        kit.add("shiny", JAR, { at: [x - 0.03, y, z + at + 0.09], color });
        kit.add("shiny", LID, {
          at: [x - 0.03, y + 0.225, z + at + 0.09],
          color: pick(["#a02018", "#1d4f8a", "#c98a1a"], r),
        });
        at += 0.2;
      } else {
        const h = 0.2 + r() * 0.08;
        kit.bar(
          "shiny",
          [x - 0.03, y, z + at + 0.045],
          [x - 0.03, y + h, z + at + 0.045],
          0.035,
          color,
        );
        kit.bar(
          "shiny",
          [x - 0.03, y + h, z + at + 0.045],
          [x - 0.03, y + h + 0.06, z + at + 0.045],
          0.014,
          "#ddd8c8",
        );
        at += 0.095;
      }
    }
  }
}

export function bench(
  kit: Kit,
  x: number,
  z: number,
  length: number,
  alongZ = true,
  height = 0.46,
): void {
  const size = (l: number, h: number, w: number): [number, number, number] =>
    alongZ ? [w, h, l] : [l, h, w];
  kit.seat([x, height, z], length, alongZ);
  kit.box("wood", size(length, 0.045, 0.3), [x, height - 0.022, z], "#b48c5c");
  for (const s of [-1, 1])
    for (const t of [-1, 1]) {
      const a = s * (length / 2 - 0.14);
      const b = t * 0.1;
      kit.box(
        "wood",
        [0.05, height - 0.04, 0.05],
        [x + (alongZ ? b : a), (height - 0.04) / 2, z + (alongZ ? a : b)],
        "#94703f",
      );
    }
  kit.box("wood", size(length - 0.3, 0.05, 0.03), [x, 0.18, z], "#94703f");
}

export function table(
  kit: Kit,
  x: number,
  z: number,
  length: number,
  width: number,
  height = 0.74,
): void {
  kit.box("wood", [width, 0.045, length], [x, height - 0.022, z], "#b98f5e");
  for (const s of [-1, 1])
    for (const t of [-1, 1])
      kit.box(
        "wood",
        [0.06, height - 0.04, 0.06],
        [
          x + t * (width / 2 - 0.07),
          (height - 0.04) / 2,
          z + s * (length / 2 - 0.1),
        ],
        "#94703f",
      );
}

export function glass(kit: Kit, x: number, y: number, z: number): void {
  kit.add("shiny", GLASS, { at: [x, y, z], color: "#9a4d1c" });
}

/** A hanging bunch of bananas. */
export function bananas(kit: Kit, x: number, y: number, z: number): void {
  kit.bar("wood", [x, y + 0.5, z], [x, y - 0.35, z], 0.014, "#7a7a30");
  // five "hands" of bananas around the stalk, all bending upwards
  for (let hand = 0; hand < 5; hand++)
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * Math.PI * 2 + hand * 0.4;
      const h = y - hand * 0.105;
      const wide = 1 - Math.abs(hand - 1.5) * 0.1;
      const c = Math.cos(a) * wide;
      const s = Math.sin(a) * wide;
      const green = new THREE.Color("#8f8a24").lerp(
        new THREE.Color("#b8901c"),
        ((i * 7 + hand * 3) % 10) / 10,
      );
      kit.tube(
        "paint",
        [
          [x + c * 0.02, h - 0.02, z + s * 0.02],
          [x + c * 0.07, h - 0.045, z + s * 0.07],
          [x + c * 0.12, h - 0.02, z + s * 0.12],
          [x + c * 0.14, h + 0.045, z + s * 0.14],
          [x + c * 0.135, h + 0.075, z + s * 0.135],
        ],
        0.019,
        green,
        6,
        8,
      );
    }
}

export function kettle(
  kit: Kit,
  x: number,
  y: number,
  z: number,
  color = "#b9bcc0",
): void {
  kit.add("metal", KETTLE, { at: [x, y, z], color });
  kit.tube(
    "metal",
    [
      [x - 0.11, y + 0.07, z],
      [x - 0.2, y + 0.11, z],
      [x - 0.23, y + 0.19, z],
    ],
    0.017,
    color,
    8,
  );
  kit.tube(
    "metal",
    [
      [x - 0.09, y + 0.17, z],
      [x - 0.07, y + 0.31, z],
      [x + 0.07, y + 0.31, z],
      [x + 0.09, y + 0.17, z],
    ],
    0.009,
    "#2c2623",
    6,
    18,
  );
}

const PACKETS = [
  "#a81d1a",
  "#1d56a0",
  "#c98f12",
  "#23743a",
  "#d8d2c2",
  "#7a2a7c",
  "#c4561a",
];
const MEDICINE = [
  "#d9e2e4",
  "#c8d9e6",
  "#e8e4da",
  "#2f78a8",
  "#3a9a6e",
  "#c0392b",
];

/**
 * Fills a shop. x grows away from the road: the front of the veranda is near 6.4,
 * the room starts at 8.4. z runs along the road, 0 is the middle of the shop.
 */
export function fillShop(
  kit: Kit,
  trade: Trade,
  width: number,
  seed: number,
): void {
  const r = seededRandom(seed);
  const half = width / 2;
  const counter = (x: number, z: number, length: number) => {
    kit.box("wood", [0.5, 0.86, length], [x, 0.49, z], "#8d6a45");
    kit.box("wood", [0.62, 0.04, length + 0.08], [x, 0.94, z], "#b98f5e");
  };
  if (trade === "vegetables") {
    stand(kit, 6.7, -0.4, width - 1.4, VEGETABLES, r);
    for (let i = 0; i < 4; i++)
      sack(
        kit,
        5.75 + r() * 0.1,
        0,
        -half + 0.5 + i * 0.66,
        r,
        pick(["#a08050", "#8a3a44", "#a08a5c"], r),
      );
    shelves(kit, 11.6, 0, width - 0.8, 1.9, r, PACKETS);
  } else if (trade === "grocery") {
    const fills = [
      "#e6dfc8",
      "#c8641e",
      "#c99a1c",
      "#8a6a34",
      "#ded0a4",
      "#6a3a1c",
    ];
    for (let row = 0; row < 3; row++)
      for (let i = 0; i < Math.floor((width - 1.6) / 0.64); i++)
        sack(
          kit,
          6.0 + row * 0.66,
          row * 0.02,
          -half + 0.6 + i * 0.64 + r() * 0.05,
          r,
          row === 0 || r() < 0.5 ? pick(fills, r) : undefined,
        );
    for (let i = 0; i < 5; i++)
      sack(kit, 7.7, 0.02 + (i > 2 ? 0.6 : 0), -half + 0.7 + (i % 3) * 0.6, r);
    counter(8.7, 0.3, width - 2);
    shelves(kit, 11.6, 0, width - 0.7, 2.1, r, PACKETS);
  } else if (trade === "pots") {
    const clay = ["#b4552a", "#a8481f", "#bd6536", "#96421f"];
    const levels = [4, 3, 2];
    levels.forEach((high, row) => {
      for (let i = 0; i < Math.floor((width - 1.7) / 0.43); i++)
        for (let up = 0; up < high; up++) {
          if (up === high - 1 && r() < 0.3) continue;
          kit.add("paint", r() < 0.7 ? POT : BOWL, {
            at: [
              7.5 - row * 0.45 + (r() - 0.5) * 0.03,
              0.03 + up * 0.335,
              -half + 0.4 + i * 0.43 + (r() - 0.5) * 0.03,
            ],
            turn: [0, r() * 6, 0],
            size: 1.03 + r() * 0.08,
            color: shade(pick(clay, r), r, 0.3),
          });
        }
    });
    for (let i = 0; i < 14; i++)
      kit.add("paint", BOWL, {
        at: [9 + r() * 2.4, 0.06, -half + 0.6 + r() * (width - 1.2)],
        size: 1.2 + r() * 0.5,
        color: shade(pick(clay, r), r),
      });
    shelves(kit, 11.6, 0, width - 0.8, 1.9, r, clay, ["jar"]);
  } else if (trade === "fruit") {
    stand(kit, 6.6, 0, width - 1.6, FRUITS, r);
    for (let i = 0; i < 4; i++)
      bananas(
        kit,
        6.45,
        1.95 - r() * 0.1,
        -half + 0.9 + i * ((width - 1.8) / 3),
      );
    shelves(kit, 11.6, 0, width - 0.8, 1.9, r, PACKETS);
  } else if (trade === "medicine") {
    counter(8.0, 0, width - 1.4);
    shelves(kit, 11.5, 0, width - 0.6, 2.3, r, MEDICINE, [
      "box",
      "box",
      "bottle",
    ]);
    bench(kit, 6.8, -0.6, 1.6);
  } else if (trade === "cloth") {
    const cloth = [
      "#8a1c34",
      "#17608a",
      "#b8821a",
      "#2f7a4a",
      "#6a2c80",
      "#c8502a",
      "#d8cfc0",
    ];
    counter(7.9, 0, width - 1.6);
    for (let i = 0; i < 9; i++)
      for (let up = 0; up < 5; up++)
        kit.box(
          "paint",
          [0.4, 0.045, 0.36],
          [
            11.5,
            0.4 + up * 0.05 + Math.floor(i / 5) * 0.75,
            -half + 0.6 + (i % 5) * 0.85,
          ],
          shade(pick(cloth, r), r),
        );
    for (let i = 0; i < Math.floor((width - 1) / 0.62); i++) {
      // lungis and gamchas on a rope, with soft folds
      const g = new THREE.PlaneGeometry(0.5, 1.05, 12, 4);
      const p = g.attributes.position;
      for (let k = 0; k < p.count; k++)
        p.setZ(k, Math.sin(p.getX(k) * 26 + i) * 0.022 * (1.2 - p.getY(k)));
      g.computeVertexNormals();
      kit.add("paint", g, {
        at: [6.55, 1.72, -half + 0.7 + i * 0.62],
        turn: [0, -Math.PI / 2, 0],
        color: shade(pick(cloth, r), r).multiplyScalar(0.55),
      });
    }
    kit.bar(
      "wood",
      [6.56, 2.25, -half + 0.2],
      [6.56, 2.25, half - 0.2],
      0.012,
      "#8a7a5a",
    );
  } else if (trade === "hardware") {
    counter(8.2, 0.4, width - 2);
    shelves(kit, 11.6, 0, width - 0.7, 2.2, r, [
      "#8a8f94",
      "#b06a1c",
      "#2a4a7c",
      "#a02a1c",
      "#c8b040",
    ]);
    for (let i = 0; i < 9; i++)
      kit.bar(
        "metal",
        [6.6 + r() * 0.2, 0.05, half - 0.5 - i * 0.07],
        [6.95, 2.1, half - 0.5 - i * 0.07],
        0.022,
        pick(["#9aa0a4", "#6e7478", "#2d5f9a"], r),
      );
    for (let i = 0; i < 6; i++)
      kit.bar(
        "shiny",
        [6.7, 0.05, -half + 0.6 + i * 0.34],
        [6.7, 0.36, -half + 0.6 + i * 0.34],
        0.14,
        pick(["#b8bcc0", "#a02a1c", "#2a4a7c"], r),
        16,
      );
  }
}

/** The tea stall where the scene happens. z = 0 is the middle of the shop. */
export function fillTeaStall(kit: Kit): void {
  const r = seededRandom(77);
  bench(kit, 6.72, -0.42, 2.1);
  // the counter with the clay stove
  kit.box("wood", [0.62, 0.8, 2.0], [7.72, 0.46, 1.85], "#8a6338");
  kit.box("wood", [0.78, 0.045, 2.12], [7.72, 0.88, 1.85], "#bd9462");
  kit.add(
    "paint",
    turned(
      [
        [0.26, 0],
        [0.27, 0.14],
        [0.2, 0.2],
        [0.15, 0.2],
      ],
      20,
    ),
    {
      at: [7.75, 0.9, 2.45],
      color: "#8b4a2c",
    },
  );
  kettle(kit, 7.75, 1.09, 2.45);
  kettle(kit, 7.55, 0.9, 1.95, "#a89a88");
  for (let i = 0; i < 9; i++)
    glass(kit, 7.5 + (i % 3) * 0.085, 0.905, 1.3 + Math.floor(i / 3) * 0.09);
  kit.add("metal", new THREE.CylinderGeometry(0.2, 0.18, 0.02, 24), {
    at: [7.58, 0.905, 1.39],
    color: "#8f9498",
  });
  const biscuits = ["#c08a44", "#a86c2c", "#d0a868", "#8a5424"];
  biscuits.forEach((color, i) => {
    const at: [number, number, number] = [
      7.9 - (i % 2) * 0.2,
      0.905,
      1.74 - Math.floor(i / 2) * 0.21,
    ];
    kit.add("shiny", JAR, { at, color });
    kit.add("shiny", LID, { at: [at[0], 1.13, at[2]], color: "#a02018" });
  });
  // strips of little packets hanging from the roof beam
  for (let i = 0; i < 6; i++)
    for (let k = 0; k < 7; k++)
      kit.box(
        "shiny",
        [0.014, 0.1, 0.085],
        [6.95 + (k % 2) * 0.006, 2.12 - k * 0.125, 1.2 + i * 0.14],
        shade(PACKETS[i], r, 0.6)
          .multiplyScalar(0.4)
          .lerp(new THREE.Color("#6e6250"), 0.3),
        [0, (r() - 0.5) * 0.5, 0],
      );
  bananas(kit, 6.95, 1.95, 2.35);
  bananas(kit, 7.1, 1.98, 2.75);
  // inside: a table, two benches and the shelves
  table(kit, 9.7, -1.2, 1.8, 0.7);
  bench(kit, 9.05, -1.2, 1.8);
  bench(kit, 10.35, -1.2, 1.8);
  for (const [x, z] of [
    [9.55, -1.6],
    [9.85, -0.9],
    [9.6, -0.7],
  ])
    glass(kit, x, 0.74, z);
  shelves(kit, 11.6, 0, 6, 2.1, r, PACKETS);
  sack(kit, 8.3, 0.05, -2.75, r, "#e6dfc8");
  sack(kit, 8.9, 0.05, -2.8, r);
}
