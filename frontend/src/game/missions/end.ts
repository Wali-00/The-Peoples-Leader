import type { Point } from "../../world/valopur/plan";
import type { Place } from "./Crew";

/** Mission প, জনতার নেতা: the places of the last night and the last day. */

/** Before the house of Mitu: she comes home along the lane, and a car stops beside her. */
export const WALKS: { from: Point; to: Point } = { from: [-53.2, 35.4], to: [-53.0, 26.8] };
/** The way of the car: from the north past the house, and on to the south. */
export const DRIVE: Point[] = [[-56.2, 4], [-56.2, 30], [-58, 49], [-58.6, 56]];
/** It stops after so many metres. */
export const STOPS = 21.6;

/** Raju stands before his own house in the west of the village. */
export const HOME: Place = [-88.6, -55.2, 0.35];
/** Along this lane he runs to Shanto. */
export const RUNS: Point[] = [[-86.4, -53.2], [-80, -53], [-71.4, -53]];
/** A field without a house near it. */
export const FIELD: Place = [-89.8, -100, Math.PI / 2];

/** The yard of the old house at the river, where Moti Sardar has his fire. */
export const CAMP: Point = [60.9, -82.6];
export const SARDAR: Place = [58.7, -83.1, 1.4];
export const HUNTER: Place = [62.2, -82.0, -1.9];
export const THIRD: Place = [60.7, -79.9, 3.1];
/** Behind the corner of the house somebody listens. */
export const LISTENS: Place = [63.35, -86.0, -0.5];
/** He does not get far. */
export const SNEAKS: Point[] = [[65.2, -87.2], [66.8, -88.4]];
export const CAUGHT: Place = [66.8, -88.4, 0.6];
/** The bank, and the river before it. */
export const BANK: Point = [73.2, -88];
export const RIVER: Point = [76.4, -88];

/** Mitu is tied to a chair behind the old house. */
export const CAPTIVE: Place = [57.6, -84.2, 0];

/** Behind the microphone; there he falls, too. */
export const SPEAKER: Point = [-4, -65.22];
export const LIES: Point = [-4, -66.0];

/** On the lane in the west the village carries Raju to his grave, and there it is. */
export const LAST_WAY: Point = [-64, -53];
export const GRAVE: Point = [-93, -82];

/** The police come to the old house, and where they lead Moti Sardar away. */
export const RAID: { from: Point; to: Point } = { from: [39, -79.6], to: [52.4, -79.6] };
export const LED: Point = [60.6, -81.4];
