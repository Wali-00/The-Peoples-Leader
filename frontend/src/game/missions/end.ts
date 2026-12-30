import type { Point } from "../../world/valopur/plan";
import type { Place } from "./Crew";

/** Mission প, জনতার নেতা: the places of the last night and the last day. */

/** On the lane behind the kitchen lies the camera of Mitu; the wheels of a van begin here. */
export const LOST: Point = [-24.4, 52.0];
export const WHEELS: Point[] = [[-24.6, 53.0], [-27, 53.2], [-30, 53.4], [-34, 53.6]];

/** Mitu is tied to a chair in the yard of the old house at the river, beside a fire. */
export const CAPTIVE: Place = [57.6, -84.4, 0];
export const CAMP: Point = [60.9, -82.6];
/** The van that has brought her. */
export const VAN = { x: 52.7, z: -81.2, turned: Math.PI - 0.28 };

/** Raju sits before his own house in the west of the village. */
export const HOME: Place = [-88.6, -56.2, 0];

/** The river below the landing place, where Moti Sardar speaks with his man. */
export const SARDAR: Place = [83.0, -54.2, 1.9];
export const HUNTER: Place = [83.5, -55.2, 1.5];
export const LISTENS: Point = [79.6, -50.6];
/** Here the red gamcha floats. */
export const DRIFTS: Point = [92.5, -56.5];

/** The people with lanterns stand here in the last night. */
export const NIGHT_PLACE: Point = [-4, -62.6];
