import type { Point } from "../../world/valopur/plan";
import type { MissionProgress } from "../missionStore";
import type { Work } from "./choice";

/** What Shanto does with the envelope in mission থ: he throws the man out, or keeps it as a proof. */
export const REFUSALS = ["refused", "proof"] as const;
export type Refusal = (typeof REFUSALS)[number];

/** Position of the mission in MISSIONS; in its last step the work is finished. */
const BRIBE = 16;
const OPENED = 2;

/** The new bridge or the new road is there now, whatever mission he plays. */
export function isFinished({ now, step, done }: Pick<MissionProgress, "now" | "step" | "done">): boolean {
  // whoever plays the choice once more finds the village as it was
  if (now === BRIBE - 1) return false;
  return now === BRIBE ? step >= OPENED : done > BRIBE;
}

/** Bricks that he tests, in this order: true = a good one. */
export const BRICKS = [true, false, true, false, false];

/** Where the new thing is opened, and who stands where. */
export interface Opening {
  /** The ribbon: its middle, the way it looks, how wide it is. */
  ribbon: [x: number, z: number, turned: number];
  wide: number;
  /** Shanto stands before it and looks at it. */
  hero: { from: Point; at: Point; turned: number };
  mitu: [x: number, z: number, turned: number];
  kalu: [x: number, z: number, turned: number];
  /** The one who has waited for it for years. */
  glad: [x: number, z: number, turned: number];
  crowd: Point[];
  parking: [x: number, z: number, turned: number];
  /** The first picture, and the one while he cuts. */
  wide1: { from: [number, number, number]; look: [number, number, number] };
  cuts: { from: [number, number, number]; look: [number, number, number] };
  /** Here he stands afterwards. */
  after: { at: Point; turned: number };
}

const [NORTH, EAST, WEST] = [Math.PI, Math.PI / 2, -Math.PI / 2];

export const OPENINGS: Record<Work, Opening> = {
  bridge: {
    ribbon: [74.7, -11, WEST],
    wide: 1.5,
    hero: { from: [71.2, -11.5], at: [74.0, -11], turned: EAST },
    mitu: [73.4, -12.3, 1.9],
    kalu: [72.9, -9.8, 1.2],
    glad: [73.9, -9.7, 1.9],
    crowd: [[71.9, -12.9], [71.6, -10.2], [70.6, -12.2], [70.4, -10.9], [72.2, -8.7]],
    parking: [66.2, -15.4, 0.6],
    wide1: { from: [79.4, 2.6, -5.4], look: [73.8, 0.9, -11.4] },
    cuts: { from: [76.5, 1.62, -11.35], look: [74.0, 1.16, -11.0] },
    after: { at: [73.2, -11.2], turned: EAST },
  },
  road: {
    ribbon: [21.75, -84.6, 0],
    wide: 4.1,
    hero: { from: [21.4, -80.9], at: [21.75, -83.9], turned: NORTH },
    mitu: [20.3, -83.2, 2.9],
    kalu: [23.2, -83.1, -2.9],
    glad: [22.8, -84.0, -2.4],
    crowd: [[19.6, -82.0], [23.9, -81.9], [19.7, -80.4], [23.3, -80.6], [18.9, -83.3]],
    parking: [18.2, -78.2, 0.2],
    wide1: { from: [26.2, 2.7, -89.4], look: [21.6, 0.9, -83.4] },
    cuts: { from: [23.0, 1.6, -85.9], look: [21.8, 1.2, -84.1] },
    after: { at: [21.6, -82.4], turned: NORTH },
  },
};
