import type { ClipName, Extra } from "../engine/AssetLoader";
import type { Point } from "../world/valopur/plan";
import { TEA_X } from "../world/valopur/structures";

/** Which way somebody looks. */
export const NORTH = Math.PI;
export const SOUTH = 0;
export const EAST = Math.PI / 2;
export const WEST = -Math.PI / 2;

/** The simpler figures, and people of the story: Mitu, the farmer Rahim and কালু, a man of Moti Sardar. */
export type Villager = Extra | "mitu" | "farmer" | "goon2";

/** Somebody who stays at one place. */
export interface Standing {
  who: Villager;
  height: number;
  at: Point;
  turn: number;
  /** talks = he has the most to say of those who stand together. */
  does: "stands" | "sits" | "talks";
  /** Under a roof: takes the light of the room and is not seen from far away. */
  indoor?: boolean;
  /** A film shows his face from nearby: he is the finer figure. */
  fine?: boolean;
  /** He is at work and cannot go away with Shanto. */
  works?: boolean;
  /** A mission calls him to other places; he does not go away with Shanto either. */
  called?: boolean;
  /** At night he is still up; everybody else is at home then. */
  late?: boolean;
  /** What else he does in a film. */
  more?: ClipName[];
}

const BAZAAR: Standing[] = [
  { who: "sohel", height: 1.74, at: [-3.2, 16.95], turn: NORTH, does: "stands" },
  { who: "majhi", height: 1.66, at: [3.2, 16.95], turn: NORTH, does: "talks", late: true },
  { who: "imam_chacha", height: 1.7, at: [2.6, 13.4], turn: SOUTH, does: "talks", late: true },
  { who: "rakib", height: 1.72, at: [8.3, -0.55], turn: SOUTH, does: "talks" },
  { who: "apa1", height: 1.56, at: [8.9, 2.85], turn: NORTH, does: "talks" },
  { who: "neta", height: 1.72, at: [-14.5, 4.5], turn: 1.5, does: "talks", late: true },
  { who: "matbor", height: 1.7, at: [-13.4, 4.45], turn: -1.5, does: "stands", late: true },
  // the tea stall: its owner behind the counter, guests on the bench
  { who: "dokandar", height: 1.68, at: [TEA_X + 2.3, -0.2], turn: SOUTH, does: "stands", fine: true, called: true, late: true },
  { who: "henna_dada", height: 1.66, at: [TEA_X - 1, 1.52], turn: SOUTH, does: "sits", late: true },
  { who: "rickshawala", height: 1.65, at: [TEA_X - 0.2, 1.52], turn: SOUTH, does: "sits", late: true },
  // the vegetable market
  { who: "apa2", height: 1.54, at: [-14.6, -15.1], turn: NORTH + 3.1, does: "talks" },
  { who: "sohel", height: 1.7, at: [-17.9, -9.1], turn: SOUTH + 3.1, does: "stands" },
  { who: "matbor", height: 1.7, at: [-7.4, -15], turn: 0.2, does: "stands" },
  { who: "majhi", height: 1.66, at: [-8.2, -18.7], turn: NORTH, does: "talks" },
];

const PUBLIC: Standing[] = [
  // health centre: doctor and patient, the man at the desk, people who wait
  { who: "master_moshai", height: 1.69, at: [-57.6, -15.92], turn: SOUTH, does: "sits", indoor: true, late: true },
  { who: "apa2", height: 1.54, at: [-58.1, -14.4], turn: NORTH, does: "sits", indoor: true },
  { who: "sohel", height: 1.72, at: [-64, -16.67], turn: SOUTH, does: "sits", indoor: true },
  { who: "matbor", height: 1.7, at: [-71.2, -7.55], turn: SOUTH, does: "sits", indoor: true },
  { who: "apa1", height: 1.56, at: [-73.8, -7.55], turn: SOUTH, does: "sits", indoor: true },
  // Union Parishad: the secretary in his office, the chairman, and two with a wish
  { who: "rakib", height: 1.72, at: [30.4, -39.22], turn: SOUTH, does: "sits", indoor: true },
  { who: "dokandar", height: 1.68, at: [30.1, -37.45], turn: NORTH, does: "sits", indoor: true },
  { who: "neta", height: 1.72, at: [42.1, -39.62], turn: SOUTH, does: "sits", indoor: true },
  { who: "henna_dada", height: 1.66, at: [42.1, -37.82], turn: NORTH, does: "sits", indoor: true },
  { who: "sohel", height: 1.72, at: [33.2, -29.6], turn: 0.6, does: "talks" },
  // a lesson at school
  { who: "rakib", height: 1.72, at: [-3.9, -81.2], turn: EAST, does: "talks", indoor: true },
  { who: "meye1", height: 1.36, at: [-2.42, -82.1], turn: WEST, does: "sits", indoor: true },
  { who: "meye2", height: 1.4, at: [-1.32, -82.9], turn: WEST, does: "sits", indoor: true },
  { who: "meye3", height: 1.32, at: [-1.32, -82.1], turn: WEST, does: "sits", indoor: true },
  { who: "chele3", height: 1.4, at: [-2.42, -79.3], turn: WEST, does: "sits", indoor: true },
  { who: "chele3", height: 1.36, at: [-1.32, -79.9], turn: WEST, does: "sits", indoor: true },
  // a relative beside a bed of the ward
  { who: "apa1", height: 1.56, at: [-72.35, -16.9], turn: EAST, does: "stands", indoor: true, late: true },
  // the teacher in front of the school
  { who: "master_moshai", height: 1.69, at: [11.2, -57.4], turn: 0.9, does: "stands", fine: true, called: true, more: ["run", "crouch"] },
  // the temple; the mosque stays empty
  { who: "apa1", height: 1.56, at: [49.5, -53.2], turn: Math.PI + 0.35, does: "stands", indoor: true },
];

const HAMLETS: Standing[] = [
  // Mitu and her mother in front of their house
  { who: "mitu", height: 1.6, at: [-49.9, 23.9], turn: 0.1, does: "stands", late: true, more: ["crouch", "run"] },
  { who: "apa1", height: 1.56, at: [-49.7, 25.2], turn: -2.95, does: "talks" },
  // the headman on his veranda, with a guest
  { who: "matbor", height: 1.7, at: [5.14, 32.65], turn: EAST, does: "sits", fine: true, more: ["walk"] },
  { who: "henna_dada", height: 1.66, at: [5.14, 31.95], turn: EAST, does: "sits", fine: true },
  // Rahim rests in front of his cottage; his neighbour has come over
  { who: "farmer", height: 1.62, at: [36.2, -127], turn: WEST, does: "sits", called: true },
  { who: "apa2", height: 1.54, at: [34.5, -128], turn: 1.05, does: "stands" },
  { who: "majhi", height: 1.66, at: [127.5, 24.34], turn: SOUTH, does: "sits" },
  { who: "apa1", height: 1.56, at: [-47.6, 56.9], turn: -2.6, does: "stands" },
  { who: "rickshawala", height: 1.65, at: [-98.4, 58], turn: 2.9, does: "stands" },
  { who: "apa2", height: 1.54, at: [-6.2, 49.6], turn: 0.7, does: "stands" },
  { who: "apa1", height: 1.56, at: [-80.6, -55.6], turn: 1.4, does: "talks" },
  { who: "apa2", height: 1.54, at: [-79.4, -55.4], turn: -1.7, does: "stands" },
  { who: "matbor", height: 1.7, at: [-61.6, 51.8], turn: -1.2, does: "talks" },
  { who: "rickshawala", height: 1.65, at: [-62.8, 52.3], turn: 1.9, does: "stands" },
  { who: "dokandar", height: 1.68, at: [110.4, 26.4], turn: -0.6, does: "stands" },
  // at the steps of the pond, and at the landing place
  { who: "chele2", height: 1.33, at: [48.1, 25.4], turn: 1.3, does: "talks" },
  { who: "chele1", height: 1.36, at: [49.2, 25.7], turn: -1.8, does: "stands" },
  { who: "majhi", height: 1.66, at: [81.4, -48.6], turn: 1.2, does: "stands", fine: true, called: true },
  // he comes only when the story needs him
  { who: "goon2", height: 1.74, at: [12.5, 34.5], turn: WEST, does: "stands", called: true, more: ["run", "sneak", "death_forward", "death_backward"] },
];

export const STANDING: Standing[] = [...BAZAAR, ...PUBLIC, ...HAMLETS];

/** Somebody who walks up and down the main road and stops at shops. */
export interface Walking {
  who: Extra;
  height: number;
  /** Metres per second. */
  pace: number;
  /** Which part of the road: distance from its middle. */
  lane: number;
  from: number;
  way: 1 | -1;
  /** Shops he stops at: place along the road, and the side. */
  stops: [x: number, side: number][];
  /** He walks here at night, too. */
  late?: boolean;
}

export const WALKING: Walking[] = [
  { who: "henna_dada", height: 1.66, pace: 1.05, lane: -2.9, from: -14, way: 1, stops: [[14.5, NORTH]] },
  { who: "master_moshai", height: 1.69, pace: 1.25, lane: 2.8, from: 16, way: -1, stops: [[-7.5, SOUTH]] },
  { who: "sohel", height: 1.7, pace: 1.4, lane: 3.3, from: -30, way: 1, stops: [[9.5, SOUTH]], late: true },
  { who: "rickshawala", height: 1.65, pace: 1.35, lane: -3.4, from: 24, way: -1, stops: [[-25.6, NORTH]], late: true },
  { who: "apa2", height: 1.54, pace: 1.15, lane: 3.1, from: -5, way: 1, stops: [[21, SOUTH], [-14, SOUTH]] },
  { who: "dokandar", height: 1.71, pace: 1.3, lane: -2.8, from: 33, way: -1, stops: [[-21, NORTH]] },
];

/** Somebody who goes along the earth roads of the village and back again. */
export interface Stroll {
  who: Extra;
  height: number;
  pace: number;
  path: Point[];
  /** Metres to the left of the path. */
  beside: number;
  /** How far along the path he is at first, 0 to 1. */
  from: number;
  /** He walks here at night, too. */
  late?: boolean;
}

const TO_SCHOOL: Point[] = [
  [16.3, 3],
  [16.3, -14],
  [18.5, -27],
  [20.4, -44],
  [19.6, -52],
  [13.5, -52.4],
];
const TO_MOSQUE: Point[] = [
  [16.6, 14],
  [16.6, 40],
  [19.5, 48],
  [21.8, 57],
  [20.8, 62.4],
];

export const STROLLS: Stroll[] = [
  { who: "meye1", height: 1.33, pace: 1.05, path: TO_SCHOOL, beside: 0.45, from: 0.35 },
  { who: "meye2", height: 1.38, pace: 1.05, path: TO_SCHOOL, beside: -0.45, from: 0.352 },
  { who: "master_moshai", height: 1.69, pace: 1.2, path: TO_SCHOOL, beside: 1.3, from: 0.75 },
  { who: "matbor", height: 1.7, pace: 1, path: TO_MOSQUE, beside: 0.7, from: 0.3, late: true },
  { who: "chele3", height: 1.36, pace: 1.3, path: TO_MOSQUE, beside: -0.8, from: 0.8 },
  {
    who: "rickshawala",
    height: 1.65,
    pace: 1.25,
    path: [[-43, 3], [-43, -42], [-49, -51], [-70, -53], [-98, -53]],
    beside: 0.4,
    from: 0.2,
  },
  {
    who: "apa1",
    height: 1.56,
    pace: 1.05,
    path: [[15.4, 43.8], [4, 46], [-5, 48], [-12, 50.1], [-22, 50.1], [-29, 52.6], [-54, 49.4]],
    beside: 0.3,
    from: 0.4,
  },
  {
    who: "sohel",
    height: 1.66,
    pace: 1.3,
    path: [[21.5, -47], [48, -47], [70, -48.5]],
    beside: -0.5,
    from: 0.5,
  },
  {
    who: "dokandar",
    height: 1.71,
    pace: 1.15,
    path: [[19.5, -24.6], [44, -24.8], [58, -19.5], [72, -11.4], [77, -11], [92, -11], [101, -4], [104, 2]],
    beside: 0,
    from: 0.3,
  },
];
