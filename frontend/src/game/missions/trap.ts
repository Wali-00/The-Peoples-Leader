import type { Point } from "../../world/valopur/plan";

/** Those who knew what the tin has cost: one of them tells Moti Sardar everything. */
export const SUSPECTS = ["kalu", "teaman", "ironman"] as const;
export type Suspect = (typeof SUSPECTS)[number];

/** The places for a secret meeting that never takes place. */
export const SPOTS = ["ghat", "press", "field"] as const;
export type Spot = (typeof SPOTS)[number];

/** Who is told which place; each of them hears of another one. */
export type Trap = Record<Suspect, Spot>;

/** What happens to the traitor: he stays in the party, or he has to leave it. */
export const SENTENCES = ["keep", "out"] as const;
export type Sentence = (typeof SENTENCES)[number];

/** It was he, whatever the player believes. */
export const TRAITOR: Suspect = "ironman";

/** The trap before the player has changed it. */
export const FIRST_TRAP: Trap = { kalu: "press", teaman: "ghat", ironman: "field" };

export const SUSPECT_NAMES: Record<Suspect, string> = {
  kalu: "কালু",
  teaman: "চায়ের দোকানদার",
  ironman: "লোহার দোকানদার",
};

/** A place of the trap as it is in the night. */
export interface Lookout {
  name: string;
  /** What the map calls it, and where its red sign stands. */
  at: Point;
  /** Between these two points the man of Moti Sardar walks up and down. */
  beat: [Point, Point];
  /** In the film he stands here, and Shanto hides there. */
  post: Point;
  hides: Point;
  /** Lamps shine here: the film needs only this share of light. */
  lit?: number;
  /** After he was caught he begins again here, and his bicycle stands there. */
  start: Point;
  cycle: [x: number, z: number, turned: number];
}

export const LOOKOUTS: Record<Spot, Lookout> = {
  ghat: { name: "নৌকার ঘাট", at: [82, -47.4], beat: [[78.6, -47.6], [86, -47.2]], post: [84, -47.5], hides: [76.7, -44.4], start: [54, -42], cycle: [52.6, -42.6, 1.5] },
  press: { name: "ছাপাখানার সামনে", at: [39, 4.8], beat: [[35.6, 4.7], [42.8, 4.7]], post: [39.6, 4.7], hides: [34, 11.6], lit: 0.55, start: [6, 8.4], cycle: [3.6, 9.4, 1.5] },
  field: { name: "মন্দিরের পেছনের মাঠ", at: [48, -79], beat: [[44, -79.4], [52, -78.6]], post: [47, -78.8], hides: [40.6, -75.4], start: [28, -60], cycle: [27, -61.5, 2.4] },
};

/** He gives somebody a place, and whoever had it before takes over the old one. */
export function assign(trap: Trap, who: Suspect, spot: Spot): Trap {
  const other = SUSPECTS.find((one) => trap[one] === spot)!;
  return { ...trap, [other]: trap[who], [who]: spot };
}

/** A trap as it was saved; anything else is none. */
export function readTrap(saved: unknown): Trap | undefined {
  if (typeof saved !== "object" || saved === null) return undefined;
  const trap = saved as Partial<Trap>;
  const known = SPOTS.every((spot) => SUSPECTS.some((who) => trap[who] === spot));
  return known ? { kalu: trap.kalu!, teaman: trap.teaman!, ironman: trap.ironman! } : undefined;
}
