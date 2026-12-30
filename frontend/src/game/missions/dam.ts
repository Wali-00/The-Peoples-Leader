import type { Point } from "../../world/valopur/plan";

/** Mission দ, নদীর বাঁধ: where the water comes through the bank, from south to north. */
export const HOLES = [-103.5, -106, -108.6, -114.4, -117, -119.8, -122.6, -125.4];
/** The first two are open from the beginning, then one more after so many seconds. */
export const ORDER = [2, 3, 1, 5, 4, 0, 6, 7];
export const NEXT = 6.5;
/** One open hole raises the water so much in a second; at 100 the hamlet is under water. */
export const RISES = 0.52;
export const FULL = 100;

/** Everybody waits here for Shanto, near the heap of bags. */
export const MEET: Point = [56.4, -109.2];
/** The camp fire of the evening, on the meadow behind the bank. */
export const FIRE: Point = [54.2, -101.6];
/** When the bank has held he stands here. */
export const AFTER: Point = [56.6, -107.4];
