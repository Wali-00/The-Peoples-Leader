import type { Point } from "../../world/valopur/plan";
import type { MissionProgress } from "../missionStore";
import type { Villager } from "../villagers";
import { trust } from "./campaign";
import type { ElectionSymbol } from "./nomination";
import { RIVAL, type Share, candidates } from "./vote";

/** Mission ন, বড় নির্বাচন: before the village he answers for everything he has done. */
export const ASKERS = ["rahim", "granny", "majhi"] as const;
export type Asker = (typeof ASKERS)[number];

/** What somebody wants to know, and what Shanto can say; only the first answer is the plain truth. */
export interface Question {
  who: Asker;
  ask: string;
  answers: [truth: string, big: string, dodge: string];
}

/** The questions fit to what he has built. */
export function questions({ built = "bridge" }: MissionProgress): Question[] {
  const work = built === "bridge" ? "সেতু" : "রাস্তা";
  return [
    {
      who: "rahim",
      ask: "রহিম চাচা জানতে চান, এলাকার টাকা কোথায় খরচ হলো",
      answers: [`${work} হয়েছে। খরচের খাতা পরিষদে খোলা আছে, যে কেউ দেখতে পারো`, "সব আমি একা করেছি, আমাকে ধন্যবাদ দাও", "টাকার কথা ভোটের পরে হবে"],
    },
    {
      who: "granny",
      ask: "দাদি জানতে চান, বাঁধের চল্লিশ লাখ টাকা কে খেয়েছে",
      answers: ["মতি সর্দার। ফাইলে তার সই আছে, বিচার আদালত করবে", "জিতলে আমি নিজের হাতে ওর বিচার করব", "ওসব পুরোনো কথা, বাদ দেন"],
    },
    {
      who: "majhi",
      ask: "মাঝি চাচা জানতে চান, এমপি হলে গ্রামের কথা মনে থাকবে কিনা",
      answers: ["প্রতি মাসে এই মাঠে বসে তোমাদের কাছে হিসাব দেব", "ঘরে ঘরে পাকা বাড়ি করে দেব", "আগে জিতি, তারপর দেখা যাবে"],
    },
  ];
}

/** Old people who cannot walk so far: Shanto brings them to the vote with the van. */
export const ELDERS = ["rahim", "granny", "jakir"] as const;
export type Elder = (typeof ELDERS)[number];

export interface Pickup {
  name: string;
  /** Here the van has to stop, and this way it drives on. */
  van: Point;
  on: number;
  /** Beside the road the old one waits. */
  waits: Point;
  place: string;
}

export const PICKUPS: Record<Elder, Pickup> = {
  rahim: { name: "রহিম চাচা", van: [25.2, -125.4], on: 0, waits: [28.4, -125], place: "উত্তর পাড়া" },
  granny: { name: "দাদি", van: [-55.2, 34], on: Math.PI, waits: [-52.8, 34.3], place: "দক্ষিণ পাড়া" },
  jakir: { name: "জাকির স্যার", van: [-62, 7.2], on: Math.PI / 2, waits: [-62.6, 3.6], place: "স্বাস্থ্য কেন্দ্রের সামনে" },
};

/** The van beside the gate of the school: here he begins, and here he brings everybody. */
export const VAN: [x: number, z: number, turned: number] = [21.4, -56.6, Math.PI];
export const GATE: Point = [20.4, -52.2];
/** When all of them are there, Shanto goes through the gate. */
export const AFOOT: Point = [14.4, -52];

/** The vote is open from two to four o'clock; so many minutes go by in one second. */
export const OPENS = 14 * 60;
export const CLOSES = 16 * 60;
export const PER_SECOND = 0.5;

/** They wait in the line behind the old ones. */
export const QUEUE: [who: Villager, home: Point][] = [
  ["apa1", [-47.6, 56.9]],
  ["sohel", [33.2, -29.6]],
  ["imam_chacha", [2.6, 13.4]],
  ["apa2", [-6.2, 49.6]],
];

/** The camp fire of the last evening, in the yard before the house of Shanto. */
export const FIRE: Point = [-7, 53];

/** The whole country round ভালোপুর votes now. */
const VOTES = 86420;

/** The result: honest answers count more than anything else he has done today. */
export function result(state: MissionProgress): Share[] {
  const symbol: ElectionSymbol = state.symbol ?? "kite";
  const part = Math.min(78, 47 + (trust(state) - 5) * 0.18 + (state.honest ?? 0) * 4) / 100;
  const own = Math.round(VOTES * part);
  const third = Math.round((VOTES - own) * 0.14);
  const votes: Record<string, number> = { শান্ত: own, [RIVAL]: VOTES - own - third };
  return candidates(symbol)
    .map((one) => ({ ...one, votes: votes[one.name] ?? third }))
    .sort((a, b) => b.votes - a.votes);
}
