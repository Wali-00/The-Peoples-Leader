import type { Point } from "../../world/valopur/plan";

/** Mission ধ, হারানো ফাইল: the number of the van opens the trunk. */
export const CODE = 482;

/** The muddy feet of the thief, from the back window of the office to the old house at the river. */
export const TRAIL: Point[] = [
  [30.2, -42.7], [31.4, -43.7], [35, -44.2], [40, -44.6], [45, -46.6], [50, -48.4], [54, -51], [54.8, -56],
  [54.8, -62], [54.6, -68], [53.8, -73], [54.2, -77], [55.4, -80], [56.8, -82.2], [57.5, -83.4],
];
/** The trunk stands before the veranda, and the van beside the way to it. */
export const TRUNK: Point = [57.6, -84.8];
export const VAN = { x: 52.7, z: -81.2, turned: Math.PI - 0.28 };
