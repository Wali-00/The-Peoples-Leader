import type { Point } from "../../world/valopur/plan";
import type { Villager } from "../villagers";
import type { Call } from "./CallScene";
import type { Line } from "./Film";
import { INVITES } from "./InviteScene";
import { SAYS } from "./peaceLines";

/** The two old people to whom the northern and the southern hamlet listen. */
export type Elder = "rahim" | "granny";
export const ELDERS: Elder[] = ["rahim", "granny"];

/** How Shanto wins one of them. */
export interface Persuasion {
  /** The red signal, and what the map calls it. */
  at: Point;
  place: string;
  call: Call;
  /** What he can say. Only `right` helps, and only that is spoken. */
  answers: string[];
  right: number;
  said: Line;
  refuses: Line;
  agrees: Line;
}

export const PERSUASIONS: Record<Elder, Persuasion> = {
  rahim: {
    at: [32.6, -125],
    place: "উত্তর পাড়া, রহিম চাচার বাড়ি",
    call: {
      ...INVITES.rahim,
      hint: "রহিম চাচাকে মিছিলে ডাকতে লাল চিহ্নের কাছে যাও",
      parts: [["guest", SAYS.fire, "worried", "surprised"]],
    },
    answers: ["তাহলে আপনারাও লাঠি নিয়ে তৈরি থাকেন।", "ভয় পেলে হাটের দিন ঘরে বসে থাকেন।", SAYS.whoSaid.text],
    right: 2,
    said: SAYS.whoSaid,
    refuses: SAYS.rahimNo,
    agrees: SAYS.rahimYes,
  },
  granny: {
    at: [-29, 64.2],
    place: "দক্ষিণ পাড়া, দাদির বাড়ি",
    call: {
      hint: "দাদিকে মিছিলে ডাকতে লাল চিহ্নের কাছে যাও",
      guest: [-27.1, 63.7],
      from: [-31.3, 62.4],
      hero: [-28.25, 63.7],
      side: [0, 1],
      parking: [-34, 61.4, 1.4],
      stranger: true,
      parts: [["guest", SAYS.insult, "sad", "worried"]],
    },
    answers: ["অপমান তো একটু সহ্য করতেই হবে, দাদি।", SAYS.sideBySide.text, "ওদের কথা বাদ দেন। আপনারাও আর যাবেন না।"],
    right: 1,
    said: SAYS.sideBySide,
    refuses: SAYS.grannyNo,
    agrees: SAYS.grannyYes,
  },
};

/** What can stand on the placards. Angry words make those who carry them angry, too. */
export const SLOGANS: { text: string; angry: boolean }[] = [
  { text: "দুই পাড়া এক গ্রাম", angry: false },
  { text: "মতি সর্দারকে ধরো", angry: true },
  { text: "মারামারি চাই না", angry: false },
  { text: "রক্তের বদলা চাই", angry: true },
  { text: "গুজবে কান দেব না", angry: false },
  { text: "ওদের হাটে উঠতে দেব না", angry: true },
];
export const SIGNS = 3;
export const FIRST_SIGNS = [0, 2, 4];

/** Only a full set of different signs can be painted. */
export const readSigns = (saved: unknown): number[] | undefined => {
  if (!Array.isArray(saved) || saved.length !== SIGNS || new Set(saved).size !== SIGNS) return undefined;
  return saved.every((i) => SLOGANS[i as number]) ? (saved as number[]) : undefined;
};

/** From the school along the lane to the main road, and there into the bazaar. */
export const ROUTE: Point[] = [
  [13.6, -52.6], [18.4, -51.6], [20.3, -44], [19.6, -35], [18.4, -27], [16.6, -14], [16.4, -2], [15.4, 5.2], [11, 8], [4, 8.3], [-3, 8.2],
];

/** People beside the way: they join if Shanto passes near them. */
export const JOINERS: { who: Villager; near: Point; at: Point }[] = [
  { who: "sohel", near: [33.2, -29.6], at: [23.4, -41] },
  { who: "apa1", near: [49.5, -53.2], at: [15.6, -37] },
  { who: "rickshawala", near: [-62.8, 52.3], at: [21.8, -31] },
  { who: "matbor", near: [-61.6, 51.8], at: [14.9, -22] },
  { who: "apa2", near: [-6.2, 49.6], at: [20, -13.4] },
  { who: "majhi", near: [3.2, 16.95], at: [13.6, -7.6] },
  { who: "rakib", near: [8.3, -0.55], at: [9.4, 4.7] },
  { who: "imam_chacha", near: [2.6, 13.4], at: [6.8, 11.9] },
];

/** Where a man of Moti Sardar waits with a stone, how far the march has come when he throws it, and where he runs then. */
export const THROWS: { gone: number; from: Point; away: Point }[] = [
  { gone: 14, from: [25.3, -34], away: [35, -14] },
  { gone: 36, from: [12.3, -11.8], away: [25.4, 11.2] },
  { gone: 56, from: [23, 5.7], away: [46, 6] },
];
