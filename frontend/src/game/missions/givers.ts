import type { MissionProgress } from "../missionStore";
import type { Call } from "./CallScene";
import { INVITES } from "./InviteScene";
import { SAYS } from "./roofLines";
import type { Point } from "../../world/valopur/plan";

/** Those who give money for the roof of the school. Kalu comes only if Shanto has saved him first. */
export type Giver = "rahim" | "majhi" | "teaman" | "headman" | "mother" | "kalu";

/** Mitu and Shanto begin with their own savings. */
export const OWN = 500;

interface Gift {
  id: Giver;
  name: string;
  place: string;
  at: Point;
  call: Call;
  amount: (state: MissionProgress) => number;
}

const { rahim, majhi, teaman } = INVITES;

export const GIFTS: Gift[] = [
  {
    id: "teaman",
    name: "বাজারের দোকানদাররা",
    place: "মায়ের দোয়া চা ঘর",
    at: [27.3, 4.6],
    amount: ({ united }) => (united ? 2500 : 1000),
    call: {
      ...teaman,
      hint: "চাচার কাছে ছাদের জন্য চাঁদা চাইতে লাল চিহ্নের কাছে যাও",
      parts: [["shanto", SAYS.uncle, "calm", "curious"]],
    },
  },
  {
    id: "headman",
    name: "মাতব্বর চাচা",
    place: "মাতব্বর বাড়ি",
    at: [9.3, 33.6],
    amount: () => 1500,
    call: {
      hint: "মাতব্বর চাচার কাছে চাঁদা চাইতে লাল চিহ্নের কাছে যাও",
      guest: [8.15, 33.2],
      from: [11.6, 35.4],
      hero: [9.3, 33.7],
      side: [-0.3, 1],
      parking: [12.9, 31.2, 0.4],
      parts: [
        ["shanto", SAYS.uncle, "calm", "curious"],
        ["guest", SAYS.village, "happy", "happy"],
      ],
    },
  },
  {
    id: "mother",
    name: "খোকার মা",
    place: "দক্ষিণ পাড়া",
    at: [-48.35, 55.7],
    amount: () => 300,
    call: {
      hint: "খোকার মায়ের সাথে কথা বলতে লাল চিহ্নের কাছে যাও",
      guest: [-47.6, 56.9],
      from: [-49.9, 53.4],
      hero: [-48.3, 55.85],
      side: [1, -0.6],
      parking: [-51.6, 52.4, 1.6],
      parts: [
        ["shanto", SAYS.aunt, "calm", "curious"],
        ["guest", SAYS.eggs, "happy", "happy"],
      ],
    },
  },
  {
    id: "rahim",
    name: "রহিম চাচা",
    place: "রহিম চাচার বাড়ি",
    at: [32.6, -125],
    amount: () => 800,
    call: {
      ...rahim,
      hint: "রহিম চাচার কাছে চাঁদা চাইতে লাল চিহ্নের কাছে যাও",
      parts: [
        ["shanto", SAYS.uncle, "calm", "curious"],
        ["guest", SAYS.land, "happy", "happy"],
      ],
    },
  },
  {
    id: "majhi",
    name: "মাঝি চাচা",
    place: "নৌকা ঘাট",
    at: [79.9, -47.9],
    amount: () => 400,
    call: {
      ...majhi,
      hint: "মাঝি চাচার কাছে চাঁদা চাইতে লাল চিহ্নের কাছে যাও",
      parts: [
        ["shanto", SAYS.uncle, "calm", "curious"],
        ["guest", SAYS.boat, "calm", "happy"],
      ],
    },
  },
  {
    id: "kalu",
    name: "কালু",
    place: "বাজার",
    at: [20.2, 11.2],
    amount: () => 500,
    call: {
      hint: "কালু কিছু বলতে চায়। লাল চিহ্নের কাছে যাও",
      guest: [21.45, 11.35],
      from: [17.9, 10.7],
      hero: [20.2, 11.15],
      side: [0, -1],
      parking: [15.4, 13.4, 0.2],
      byRoad: true,
      friend: true,
      parts: [
        ["guest", SAYS.earned, "worried", "surprised"],
        ["shanto", SAYS.dearest, "happy", "happy"],
      ],
    },
  },
];

/** Who gives something, after everything that has happened. */
export const giversOf = (state: MissionProgress): Gift[] =>
  GIFTS.filter(({ id }) => id !== "kalu" || state.kalu === "first");

/** All the money of the village when everybody has given. */
export const wholeFund = (state: MissionProgress): number =>
  giversOf(state).reduce((sum, { amount }) => sum + amount(state), OWN);

export type { Gift };
