/**
 * The map of ভালোপুর in metres, seen from above: x runs to the east, z to the south.
 * Ground, water, plants, people and the small round map are all made from these numbers.
 */
export type Point = readonly [x: number, z: number];
export type Rect = readonly [x0: number, z0: number, x1: number, z1: number];

/** The hero stays inside. */
export const LIMIT: Rect = [-111, -140, 142, 89];
/** The part of the land that is painted and seen on the map. */
export const SHEET: Rect = [-130, -162, 162, 108];

/** The middle of the paved main road, which runs along x. */
export const ROAD_Z = 8.2;
/** Here the village road crosses the main road. */
export const CROSS_X = 16.3;

/** A road of earth. */
export interface Lane {
  points: Point[];
  /** Half its width. */
  half: number;
}

export const LANES: Lane[] = [
  // to the school and on to the fields in the north
  {
    points: [
      [CROSS_X, 8],
      [CROSS_X, -14],
      [18.5, -27],
      [20.6, -46],
      [21.4, -80],
      [24, -112],
      [27, -141],
    ],
    half: 2.7,
  },
  // to the mosque and the pond
  {
    points: [
      [CROSS_X, 8],
      [16.6, 40],
      [19.5, 48],
      [22.4, 58],
      [22.6, 76],
    ],
    half: 2.6,
  },
  // past the Union Parishad and over the bamboo bridge
  {
    points: [
      [18.2, -24.5],
      [44, -24.8],
      [58, -19.5],
      [72, -11.4],
      [77, -11],
      [92, -11],
      [101, -4],
      [104, 7],
    ],
    half: 1.5,
  },
  // to the fishermen, and to the old store at the river
  {
    points: [
      [21.4, -78],
      [34, -75.5],
      [48, -75],
      [59, -80],
    ],
    half: 1.4,
  },
  // past the temple to the landing place at the river
  {
    points: [
      [20.6, -47],
      [48, -47],
      [70, -48.5],
      [84, -50],
    ],
    half: 1.9,
  },
  // to the western hamlet
  {
    points: [
      [-43, 8],
      [-43, -42],
      [-49, -51],
      [-70, -53],
      [-112, -53],
    ],
    half: 1.8,
  },
  // through the southern hamlet
  {
    points: [
      [17, 43.5],
      [4, 46],
      [-10, 50.5],
      [-28, 53],
      [-58, 49],
      [-84, 53],
      [-112, 52],
    ],
    half: 1.5,
  },
  {
    points: [
      [-58, 49],
      [-55, 30],
      [-56, 9],
    ],
    half: 1.5,
  },
  // to the houses in the south-east
  {
    points: [
      [91, 9],
      [92, 20],
      [100, 28],
      [114, 30],
      [124, 32],
    ],
    half: 1.4,
  },
  // the way to the steps of the pond
  {
    points: [
      [51, 9],
      [51, 27],
    ],
    half: 2.2,
  },
  // along the pond, in front of the mosque
  {
    points: [
      [22, 47],
      [27, 47],
    ],
    half: 2.2,
  },
];

/** Trampled earth where people live, play and trade. */
export const YARDS: Rect[] = [
  [-20.5, -75.5, 15.5, -31], // the school field
  [-23, -28.5, 13, -5.5], // the vegetable market
  [-79, -27, -49, 4], // the health centre
  [26.5, -42, 46.5, -25], // Union Parishad
  [45.5, -43, 53, -34.5], // the store behind it, and the way round the house
  [22, -45.8, 47, -42.5],
  [21.5, -44, 27, -26],
  [39.5, -69, 56.5, -47], // temple
  [3.5, 52.5, 20, 73], // mosque
  [-20.5, 37, 4.5, 60], // Shanto's home
  [-104, -66, -92, -44],
  [-84, -67, -58, -44],
  [-46, 35, -34, 47],
  [-78, 30, -64, 46],
  [-100, 38, -88, 48],
  [-72, 57, -56, 72],
  [-36, 58, -22, 74],
  [104, 14, 120, 27],
  [40, -92, 55, -78],
  [55, -92.5, 65, -78.5], // the old store at the river
  [42, -112, 58, -98],
  [-54, 17.5, -37, 34], // Mitu's home
  [-4, 21.5, 14.5, 36.5], // the headman
  [-96, -67, -83, -53],
  [-106, 53, -91, 69],
  [-53, 51, -40, 69],
  [122.5, 17, 136.5, 31],
  [28, -133, 44.5, -117],
];

export type Crop = "rice" | "ripe" | "mustard" | "soil" | "greens";
export interface Field {
  rect: Rect;
  crop: Crop;
}

/** Cuts a stretch of land into small fields with narrow banks of earth between them. */
function parcels(
  [x0, z0, x1, z1]: Rect,
  columns: number,
  rows: number,
  crops: string,
): Field[] {
  const names: Record<string, Crop> = {
    r: "rice",
    g: "ripe",
    m: "mustard",
    s: "soil",
    v: "greens",
  };
  const fields: Field[] = [];
  const w = (x1 - x0) / columns;
  const d = (z1 - z0) / rows;
  for (let c = 0; c < columns; c++) {
    // the banks of neighbouring columns do not meet
    const shift = c % 2 ? d * 0.33 : 0;
    for (let r = 0; r <= rows; r++) {
      const a = Math.max(z0, z0 + r * d - shift);
      const b = Math.min(z1, z0 + (r + 1) * d - shift);
      if (b - a < 2) continue;
      fields.push({
        rect: [x0 + c * w + 0.35, a + 0.35, x0 + (c + 1) * w - 0.35, b - 0.35],
        crop: names[crops[(c * 7 + r * 3) % crops.length]],
      });
    }
  }
  return fields;
}

export const FIELDS: Field[] = [
  ...parcels([-111, -141, 16, -90], 9, 4, "rrgmrsrgvrm"),
  ...parcels([-40.5, -72, -30, -6], 1, 6, "mrgrvs"),
  ...parcels([-111, -41, -81, 2], 3, 4, "rgmrsrv"),
  ...parcels([-74, -41, -47, -29], 3, 1, "mrg"),
  ...parcels([84, 38, 141, 88], 5, 4, "rmgrsvrg"),
  ...parcels([107, -14, 141, 2], 3, 1, "mvm"),
  ...parcels([112, -141, 141, -72], 3, 7, "rgmrvrsg"),
  ...parcels([-111, 11, -82, 34], 3, 2, "grm"),
];

/**
 * A field behind the school that nobody works on: at night people sit there who do not
 * want to be seen. Its earth is trampled, and there are ashes in the middle.
 */
export const DEN: Rect = [2.3, -101.6, 15.7, -90.5];
export const DEN_FIRE: Point = [8.6, -95.2];

/** Height of the surface of pond, canal and river. */
export const WATER = -1.2;
const DEEP = -3.3;

/** The pond, with rounded corners. */
export const POND: Rect = [28, 27.5, 65, 68];
const POND_ROUND = 3;

/** River and canal: points of their middle line with half of their width there. */
type Stream = [x: number, z: number, half: number][];
const RIVER: Stream = [
  [58, -300, 15],
  [66, -170, 14],
  [70, -135, 14],
  [76, -104, 14],
  [88, -76, 15],
  [101, -56, 16],
  [122, -38, 18],
  [152, -27, 19],
  [330, 6, 19],
];
const CANAL: Stream = [
  [108, -46, 7.5],
  [94, -29, 7.2],
  [83, -11, 6.5],
  [77.3, 4, 6.3],
  [76.6, 14, 6.3],
  [75.5, 24, 5.6],
];

/** The way the river runs beside this point, and how far off its middle that is: 1 = at its bank. */
export function course(x: number, z: number): { way: Point; off: number } {
  let [best, way]: [number, Point] = [Infinity, [0, 0]];
  for (let i = 0; i < RIVER.length - 1; i++) {
    const [ax, az, aw] = RIVER[i];
    const [dx, dz] = [RIVER[i + 1][0] - ax, RIVER[i + 1][1] - az];
    const long = Math.hypot(dx, dz);
    const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / long ** 2));
    const off = Math.hypot(x - ax - dx * t, z - az - dz * t) / aw;
    if (off < best) [best, way] = [off, [dx / long, dz / long]];
  }
  return { way, off: best };
}

/** Where the river runs at this point: a direction, as long as it is strong there (0..1). */
export function current(x: number, z: number): Point {
  const { way, off } = course(x, z);
  const strong = ease(1.25, 0.35, off);
  return [way[0] * strong, way[1] * strong];
}

/** Distance from the edge of the water, positive inside. */
function insideStream(x: number, z: number, stream: Stream): number {
  let best = -Infinity;
  for (let i = 0; i < stream.length - 1; i++) {
    const [ax, az, aw] = stream[i];
    const [bx, bz, bw] = stream[i + 1];
    const dx = bx - ax;
    const dz = bz - az;
    const t = Math.min(
      1,
      Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)),
    );
    const d = Math.hypot(x - ax - dx * t, z - az - dz * t);
    best = Math.max(best, aw + (bw - aw) * t - d);
  }
  return best;
}

export function insidePond(x: number, z: number): number {
  const [x0, z0, x1, z1] = POND;
  const dx = Math.max(x0 + POND_ROUND - x, x - x1 + POND_ROUND);
  const dz = Math.max(z0 + POND_ROUND - z, z - z1 + POND_ROUND);
  const out = Math.hypot(Math.max(dx, 0), Math.max(dz, 0));
  return POND_ROUND - out - Math.min(Math.max(dx, dz), 0);
}

const ease = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** How far a point lies inside the water's banks (metres), negative on land. */
export function insideBanks(x: number, z: number): number {
  return Math.max(
    insidePond(x, z),
    insideStream(x, z, RIVER),
    insideStream(x, z, CANAL),
  );
}

/** Brick steps down into the pond: where they begin, and whether they run along x. */
export const GHATS: [x: number, z: number, alongX: boolean][] = [
  [51, 28, false],
  [28.4, 47, true],
];

/** The bank of the pond is gentle, one can walk in; it is steep only under the steps. */
function pondBank(x: number, z: number): number {
  let near = Infinity;
  for (const [gx, gz, alongX] of GHATS)
    near = Math.min(near, alongX ? Math.abs(z - gz) + Math.max(0, x - gx - 8) : Math.abs(x - gx) + Math.max(0, z - gz - 8));
  return 1.9 + 2.9 * ease(3, 6.5, near);
}

/** Height of the bare land: flat, but sinking to the bottom of river, canal and pond. */
export function landHeight(x: number, z: number): number {
  if (x < 26 && z > -180) return 0;
  const wobble =
    Math.sin(x * 0.53 + z * 0.31) * 0.28 + Math.sin(z * 0.83 - x * 0.37) * 0.2;
  const pond = insidePond(x, z);
  const river = insideStream(x, z, RIVER) + wobble;
  const canal = insideStream(x, z, CANAL) + wobble * 0.7;
  const slope = (inside: number, bank: number, middle: number, deep: number) =>
    WATER * 1.08 * ease(0, bank, inside) +
    (deep - WATER * 1.08) * ease(bank * 0.9, middle, inside);
  const pondSlope = (inside: number, bank: number) =>
    slope(inside, bank, 4 + bank * 1.5, DEEP);
  return Math.min(
    pond > 0 ? pondSlope(pond, pondBank(x, z)) : 0,
    slope(river, 5.4, 12, DEEP - 0.5),
    slope(canal, 3.5, 6.2, -2.8),
  );
}

/** Buildings and rows of shops: no plant grows there, and the map shows them. */
export interface House {
  rect: Rect;
  /** Colour of the roof on the map. */
  roof: string;
}

/** The bridge of the main road over the canal, and the bamboo bridge north of it. */
export const BRIDGE: Rect = [69, 3.4, 85, 13];
export const BAMBOO_BRIDGE: Rect = [75, -11.65, 91.5, -10.35];
/** The landing place: a jetty of bamboo from the bank out to the boats. */
export const JETTY: Rect = [86, -51.2, 95.4, -49.7];

/** Points along a bent road, close enough together to look smooth. */
export function smoothLine(points: readonly Point[], step = 2): Point[] {
  const out: Point[] = [];
  const at = (i: number) => points[Math.min(points.length - 1, Math.max(0, i))];
  for (let i = 0; i < points.length - 1; i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const n = Math.max(1, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / step));
    for (let k = 0; k < n; k++) {
      const t = k / n;
      const mix = (j: 0 | 1) => {
        const m = (c[j] - a[j]) * 0.35;
        const q = (d[j] - b[j]) * 0.35;
        const t2 = t * t;
        const t3 = t2 * t;
        return (
          (2 * t3 - 3 * t2 + 1) * b[j] +
          (t3 - 2 * t2 + t) * m +
          (3 * t2 - 2 * t3) * c[j] +
          (t3 - t2) * q
        );
      };
      out.push([mix(0), mix(1)]);
    }
  }
  out.push(points[points.length - 1]);
  return out;
}
