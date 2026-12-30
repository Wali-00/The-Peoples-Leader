import type { Point } from "../../world/valopur/plan";
import type { MissionProgress } from "../missionStore";
import type { Villager } from "../villagers";
import { trust } from "./campaign";
import { type ElectionSymbol, SYMBOLS } from "./nomination";

/** The place where people vote on the school field: they come from the gate in the east and go to the west. */
export const TABLE: Point = [-4.6, -62];
export const BOX: Point = [-4.5, -64.5];
/** Whoever gets his ballot stands here, before the table. */
export const FRONT: Point = [-3.75, -62];
/** The first of those who wait, and so far they stand from each other. */
export const LINE: { first: Point; apart: number } = { first: [-2.25, -62], apart: 0.98 };
export const inLine = (i: number): Point => [LINE.first[0] + i * LINE.apart, LINE.first[1] + (i % 2 ? 0.1 : -0.08)];
/** The teacher behind the table: he leads the election here. */
export const TEACHER: Point = [-5.45, -62.45];

/** One of the crowd: who, where he usually is, and where he stands now. */
export type Placed = [who: Villager, home: Point, at: Point];

/** They wait in the line before Shanto comes. */
export const QUEUE: [who: Villager, home: Point][] = [
  ["apa1", [-47.6, 56.9]],
  ["majhi", [81.4, -48.6]],
  ["sohel", [33.2, -29.6]],
  ["imam_chacha", [2.6, 13.4]],
  ["apa2", [-6.2, 49.6]],
  ["matbor", [-61.6, 51.8]],
];

/** They hear the result in the evening. */
export const HEARERS: Placed[] = [
  ["farmer", [36.2, -127], [0.7, -63.9]],
  ["apa1", [-47.6, 56.9], [1.2, -65]],
  ["majhi", [81.4, -48.6], [0.9, -62.8]],
  ["sohel", [33.2, -29.6], [2.2, -64.3]],
  ["imam_chacha", [2.6, 13.4], [2, -63.2]],
  ["apa2", [-6.2, 49.6], [0.2, -65.4]],
  ["matbor", [-61.6, 51.8], [1.9, -62.1]],
  ["rickshawala", [-62.8, 52.3], [3.2, -63.7]],
  ["dokandar", [110.4, 26.4], [3.1, -62.6]],
  ["apa1", [49.5, -53.2], [2.2, -65.5]],
];

/** A line of the voter list, as it lies before Shanto. */
export interface Voter {
  /** The picture in the list. */
  photo: string;
  name: string;
  age: number;
  area: string;
  /** The list says that this voter has had a ballot already. */
  voted: boolean;
}

/** Those who come to the table: a villager of QUEUE, or one of the men of Moti Sardar (0..2). */
export const VOTERS: { body: { villager: number } | { man: number }; real: boolean; entry: Voter }[] = [
  {
    body: { villager: 0 },
    real: true,
    entry: { photo: "amena", name: "আমেনা খাতুন", age: 38, area: "দক্ষিণ পাড়া", voted: false },
  },
  {
    body: { man: 0 },
    real: false,
    entry: { photo: "karim", name: "করিম শেখ", age: 74, area: "উত্তর পাড়া", voted: false },
  },
  {
    body: { villager: 1 },
    real: true,
    entry: { photo: "kashem", name: "কাশেম মাঝি", age: 52, area: "ঘাট পাড়া", voted: false },
  },
  {
    body: { man: 1 },
    real: false,
    entry: { photo: "belal", name: "বেলাল হোসেন", age: 31, area: "বাজার", voted: true },
  },
  {
    body: { villager: 3 },
    real: true,
    entry: { photo: "yunus", name: "ইউনুস আলী", age: 66, area: "বাজার", voted: false },
  },
  {
    body: { man: 2 },
    real: false,
    entry: { photo: "habib", name: "হাবিব মিয়া", age: 45, area: "দক্ষিণ পাড়া", voted: false },
  },
  {
    body: { villager: 2 },
    real: true,
    entry: { photo: "sohel", name: "সোহেল রানা", age: 29, area: "উত্তর পাড়া", voted: false },
  },
];
/** So many of them are false. */
export const FALSE_VOTERS = VOTERS.filter(({ real }) => !real).length;

/** Somebody on the ballot paper. */
export interface Candidate {
  name: string;
  symbol: ElectionSymbol;
}

export const RIVAL = "মতি সর্দার";

/** The ballot paper: the two others have the symbols that Shanto has left. */
export function candidates(symbol: ElectionSymbol): Candidate[] {
  const [rival, third] = SYMBOLS.filter((one) => one !== symbol);
  return [
    { name: "আকবর আলী", symbol: third },
    { name: RIVAL, symbol: rival },
    { name: "শান্ত", symbol },
  ];
}

/** How many votes one of them has got. */
export interface Share extends Candidate {
  votes: number;
}

/** So many have voted. */
const VOTES = 1184;
/** The least and the most that Shanto can get, in parts of a hundred. */
const LEAST = 51;
const MOST = 86;

/** The result: what he has done since the first mission counts, and how well he has watched the list. */
export function tally(state: MissionProgress): Share[] {
  const symbol = state.symbol ?? "kite";
  const { caught = 0 } = state;
  const part = Math.min(MOST, LEAST + (trust(state) - 5) * 0.3 + caught * 2) / 100;
  const own = Math.round(VOTES * part);
  const third = Math.round((VOTES - own) * 0.13);
  const votes: Record<string, number> = { শান্ত: own, [RIVAL]: VOTES - own - third };
  return candidates(symbol)
    .map((one) => ({ ...one, votes: votes[one.name] ?? third }))
    .sort((a, b) => b.votes - a.votes);
}
