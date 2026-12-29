import type { Point } from "../../world/valopur/plan";
import type { Failure } from "../ShopVisit";
import type { Line } from "./Film";
import type { Slope } from "./onRoof";
import { SAYS } from "./stormLines";

/** Seconds until the water is too high. */
export const TIME = 280;
/** The water rises from here to there meanwhile, in metres above the land. */
export const LEVEL = { first: 0.7, last: 1.45 };
/** So many hits sink the boat. */
export const HITS = 3;
/** More than so many make the boat too heavy. */
export const ROOM = 3;

export type Trapped = "rahim" | "mother" | "roof" | "kalu";

/** People who wait for the boat. */
export interface Rescuable {
  id: Trapped;
  name: string;
  /** Their signal on the water. */
  at: Point;
  /** Where each of them sits or hangs: x, height, z, and the way he looks. */
  spots: [x: number, y: number, z: number, turned: number][];
  /** They sit on a roof. */
  sit?: Slope;
  /** What the first of them calls when the boat is so near, and what he says in it. */
  calls?: { line: Line; near: number };
  says?: Line;
}

export const TRAPPED: Rescuable[] = [
  {
    id: "roof",
    name: "চালের উপরের দুজন",
    at: [48, -81.2],
    spots: [
      [47.3, 3.4, -85.85, 0.1],
      [48.5, 3.4, -85.85, -0.15],
    ],
    sit: { drop: 0.35, ahead: 0.6 },
    calls: { line: SAYS.roofcall, near: 24 },
  },
  {
    id: "mother",
    name: "মা আর বাচ্চা",
    at: [50, -101.4],
    spots: [
      [49.75, 3.25, -105.65, 0.05],
      [50.4, 3.25, -105.65, -0.1],
    ],
    sit: { drop: 0.29, ahead: 0.55 },
    calls: { line: SAYS.child, near: 15 },
  },
  {
    id: "rahim",
    name: "রহিম চাচা",
    at: [37.2, -117.6],
    // the straw of his roof is steep
    spots: [[37.3, 3.88, -122.7, 0.1]],
    sit: { drop: 0.46, ahead: 0.45 },
    says: SAYS.thanks,
  },
  { id: "kalu", name: "কালু", at: [76.3, -89.4], spots: [[0, 0, 0, 0]] },
];

/** The people get out here, and go on foot from there; the teacher waits where it is dry. */
export const LANDING: Point = [37, -76];
export const ASHORE: Point = [24.6, -75.2];
export const TEACHER_AT: [x: number, z: number, turned: number] = [21.2, -77.3, Math.PI / 2 - 0.1];

export const LATE: Failure = {
  title: "পানি অনেক বেড়ে গেছে",
  text: "সময় শেষ হওয়ার আগেই সবাইকে আনতে হবে। কাছের জনকে আগে তোলো, আর একবারে তিনজন করে আনার চেষ্টা করো।",
};
export const SUNK: Failure = {
  title: "নৌকা ডুবে গেছে",
  text: "ভাসা গাছ আর ঘরের দেয়াল থেকে দূরে থাকো। নৌকায় বেশি মানুষ থাকলে আস্তে চালাও।",
};
/** What a failure does not change. */
export const SAFE = "যারা স্কুলে পৌঁছে গেছে তারা নিরাপদ, শুধু বাকিদের আনতে হবে।";
