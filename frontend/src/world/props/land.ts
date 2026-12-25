import type { Point } from "../valopur/plan";

/** Where the lane beside Rahim's land begins. */
export const ROAD_EDGE = 22.6;

/** The three posts of the boundary as the deed has them, from north to south. */
export const OLD_POSTS: Point[] = [
  [21.9, -127.9],
  [21.6, -122],
  [21.5, -116.2],
];

/** Where the men of Moti Sardar have put them: the strip along the lane is gone. */
export const MOVED_POSTS: Point[] = [
  [16.5, -127.9],
  [16.4, -122],
  [16.5, -116.2],
];

/** Here somebody has dug as well, but nothing is in the ground. */
export const FALSE_SPOTS: Point[] = [
  [19.1, -125.2],
  [18.5, -118.4],
  [19.9, -113.7],
];
