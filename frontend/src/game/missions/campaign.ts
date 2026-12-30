import type { Point } from "../../world/valopur/plan";
import type { MissionProgress } from "../missionStore";
import type { Villager } from "../villagers";
import type { Line } from "./Film";
import type { ElectionSymbol } from "./nomination";
import { SAYS } from "./pollLines";

/** The three parts of the village where Shanto stops with his van. */
export const HAMLETS = ["north", "ghat", "south"] as const;
export type Hamlet = (typeof HAMLETS)[number];

/** What he tells the people there: what he can really do, far too much, or he buys them. */
export const PLEDGES = ["honest", "big", "gift"] as const;
export type Pledge = (typeof PLEDGES)[number];

/** What he has done in his campaign; the election day counts it. */
export interface Campaign {
  pledges: Partial<Record<Hamlet, Pledge>>;
  /** Beside the way they have heard him: positions in SPOTS. */
  heard: number[];
  /** So many lies of Moti Sardar he has answered at once with the right proof. */
  proofs: number;
}

export const NO_CAMPAIGN: Campaign = { pledges: {}, heard: [], proofs: 0 };

/** Somebody of the village and where he usually is; the place where he stands now. */
export type Listener = [who: Villager, near: Point, at: Point];

export interface Stop {
  name: string;
  /** Here the van has to stop, and this way it drives on afterwards. */
  van: Point;
  on: number;
  /** Shanto before the people, and the one who looks for all of them. */
  hero: Point;
  people: Listener[];
  /** The camera stands behind the van or beside the people. */
  camera: Point;
  /** What is wrong there, and what he can say to it, in the order of PLEDGES. */
  trouble: string;
  answers: Record<Pledge, string>;
}

export const STOPS: Record<Hamlet, Stop> = {
  north: {
    name: "উত্তর পাড়া",
    van: [25.2, -125.4],
    on: 0,
    hero: [28.2, -125.5],
    people: [
      ["farmer", [36.2, -127], [30.6, -126]],
      ["apa2", [34.5, -128], [30.5, -124.8]],
      ["sohel", [33.2, -29.6], [30.1, -127.3]],
      ["rickshawala", [-98.4, 58], [30, -123.6]],
      ["apa1", [49.5, -53.2], [31.5, -123.2]],
    ],
    camera: [25.9, -122.4],
    trouble: "উত্তর পাড়া: বর্ষায় প্রতি বছর ধানের জমি ডুবে যায়",
    answers: {
      honest: "বাঁধের ভাঙা অংশ আগে মেরামত করব",
      big: "এক মাসে নতুন পাকা বাঁধ করে দেব",
      gift: "ভোট দিলে ঘরে ঘরে টাকা পাবেন",
    },
  },
  ghat: {
    name: "ঘাট পাড়া",
    van: [74.6, -49.2],
    on: -Math.PI / 2,
    hero: [76.8, -46.8],
    people: [
      ["majhi", [81.4, -48.6], [79, -45.9]],
      ["apa1", [-80.6, -55.6], [78.1, -44.8]],
      ["dokandar", [110.4, 26.4], [79.4, -48]],
      ["matbor", [-7.4, -15], [77, -44.3]],
      ["apa2", [-79.4, -55.4], [79.6, -44.6]],
    ],
    camera: [73.6, -46.6],
    trouble: "ঘাট পাড়া: রাতে রোগী নিয়ে নদী পার হওয়া যায় না",
    answers: {
      honest: "ঘাটে রাতের নৌকা রাখব, সেতুর জন্য লড়ব",
      big: "ছয় মাসে বিশাল সেতু বানিয়ে দেব",
      gift: "ভোট দিলে সবাইকে নতুন শাড়ি আর লুঙ্গি দেব",
    },
  },
  south: {
    name: "দক্ষিণ পাড়া",
    van: [-33.6, 52.2],
    on: Math.PI / 2,
    hero: [-34.6, 55.2],
    people: [
      ["apa1", [-47.6, 56.9], [-35.3, 57.6]],
      ["matbor", [-61.6, 51.8], [-34, 57.7]],
      ["rickshawala", [-62.8, 52.3], [-36.7, 57]],
      ["apa2", [-6.2, 49.6], [-37.5, 55.9]],
      ["majhi", [127.5, 24.34], [-35.2, 58.9]],
    ],
    camera: [-31.6, 53.9],
    trouble: "দক্ষিণ পাড়া: ত্রাণের চাল আবার চুরি হওয়ার ভয়",
    answers: {
      honest: "চালের তালিকা সবার সামনে টাঙিয়ে রাখব",
      big: "সবাইকে সারা জীবন ফ্রি চাল দেব",
      gift: "আজই ভোটের বদলে এক বস্তা চাল নেন",
    },
  },
};

/**
 * Beside the way people listen when the van comes by slowly: which of those who usually walk along
 * the lanes, where they stand, and what they look at.
 */
export const SPOTS: { people: [who: number, at: Point][]; road: Point }[] = [
  { people: [[0, [21, -20.3]], [1, [20.7, -21.9]]], road: [17.4, -20.5] },
  { people: [[2, [24.8, -69.4]]], road: [21.2, -70] },
  { people: [[5, [27, -100.2]]], road: [23, -100.6] },
  { people: [[8, [40, -49.8]]], road: [40.5, -47] },
  { people: [[3, [20, 27.6]], [4, [20.2, 28.8]]], road: [16.5, 28] },
  { people: [[6, [2.4, 49.3]]], road: [1.6, 46.6] },
  { people: [[7, [-19.4, 44.6]]], road: [-19, 47.2] },
];

/** What Kalu calls over the loudspeaker. */
export const HORN: Record<ElectionSymbol, Line> = { drum: SAYS.drum, kite: SAYS.kite, pot: SAYS.pot };

/** The people in the bazaar, round Shanto and Moti Sardar. */
export const BAZAAR: Listener[] = [
  ["farmer", [36.2, -127], [9.6, 11.4]],
  ["apa2", [34.5, -128], [4.3, 11.7]],
  ["apa1", [49.5, -53.2], [5.6, 11.9]],
  ["sohel", [33.2, -29.6], [6.9, 11.6]],
  ["matbor", [-7.4, -15], [8.2, 11.9]],
  ["majhi", [81.4, -48.6], [10.9, 11.7]],
  ["apa1", [-47.6, 56.9], [4.6, 4.7]],
  ["rickshawala", [-62.8, 52.3], [6, 4.5]],
  ["apa2", [-6.2, 49.6], [8.6, 4.5]],
  ["dokandar", [110.4, 26.4], [10, 4.8]],
];

/** What Shanto can hold up before the people. */
export const PROOFS = ["deed", "form", "photos", "book"] as const;
export type Proof = (typeof PROOFS)[number];
export const PROOF_NAMES: Record<Proof, string> = {
  deed: "রহিম চাচার জমির দলিল",
  form: "মনোনয়নপত্রের কপি",
  photos: "নদীর ধারের গুদামে তোলা ছবি",
  book: "স্কুলের ছাদের হিসাবের খাতা",
};

/** The lies of Moti Sardar in the bazaar, and what proves that they are lies. */
export const LIES: { says: Line; proof: Proof; answer: Line }[] = [
  { says: SAYS.rice, proof: "photos", answer: SAYS.photos },
  { says: SAYS.thief, proof: "book", answer: SAYS.receipts },
  { says: SAYS.poor, proof: "deed", answer: SAYS.deed },
];

/** What each deed is worth, in parts of a hundred. */
const WORTH: Record<Pledge, number> = { honest: 8, big: 3, gift: -6 };
const HEARD = 3;
const PROVED = 5;
const RELIEF = { people: 6, chairman: 4, dealer: 2 };

/** How many of a hundred people trust Shanto: everything he has done in the village counts. */
export function trust(state: MissionProgress): number {
  const { united, relief, kalu, mercy, roof, wronged, marchers = 0 } = state;
  const { pledges, heard, proofs } = state.campaign ?? NO_CAMPAIGN;
  let part = 16;
  if (united) part += 4;
  if (relief) part += RELIEF[relief];
  if (kalu === "first") part += 3;
  if (mercy) part += 3;
  if (roof && roof.fallen === 0) part += 3;
  if (wronged) part -= 4;
  part += Math.min(5, Math.round(marchers / 3));
  for (const pledge of Object.values(pledges)) part += WORTH[pledge];
  part += heard.length * HEARD + proofs * PROVED;
  return Math.max(5, Math.min(100, part));
}

/** What was saved may be broken or older. */
export function readCampaign(saved: unknown): Campaign | undefined {
  if (typeof saved !== "object" || saved === null) return undefined;
  const { pledges = {}, heard = [], proofs = 0 } = saved as Partial<Campaign>;
  const made: Campaign["pledges"] = {};
  for (const hamlet of HAMLETS) {
    const pledge = PLEDGES.find((one) => one === pledges[hamlet]);
    if (pledge) made[hamlet] = pledge;
  }
  const spots = Array.isArray(heard) ? SPOTS.map((_, i) => i).filter((i) => heard.includes(i)) : [];
  return { pledges: made, heard: spots, proofs: Math.max(0, Math.min(LIES.length, Number(proofs) || 0)) };
}
