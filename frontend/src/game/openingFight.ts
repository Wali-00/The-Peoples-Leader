import type { FighterOptions } from "../entities/Fighter";
import { NAMES, type FIGHT_PLACES } from "../cinematic/script";

type Place = keyof typeof FIGHT_PLACES;

export interface Goon {
  place: Place;
  /** The goons come in groups: 0 attacks first, then 1, then 2. */
  wave: number;
  options: FighterOptions;
}

/** The six men from the opening film. Heights match the film. */
export const GOONS: Goon[] = [
  {
    place: "goon6",
    wave: 0,
    options: { model: "goon6", name: NAMES.goon6, height: 1.83, maxHealth: 40 },
  },
  {
    place: "goon3",
    wave: 1,
    options: { model: "goon3", name: NAMES.goon3, height: 1.74, maxHealth: 35 },
  },
  {
    place: "goon4",
    wave: 1,
    options: { model: "goon4", name: NAMES.goon4, height: 1.72, maxHealth: 35 },
  },
  {
    place: "goon2",
    wave: 2,
    options: {
      model: "goon2",
      name: NAMES.goon2,
      height: 1.76,
      maxHealth: 40,
      prop: "lathi",
    },
  },
  {
    place: "goon5",
    wave: 2,
    options: {
      model: "goon5",
      name: NAMES.goon5,
      height: 1.81,
      maxHealth: 40,
      prop: "lathi",
    },
  },
  {
    place: "goon1",
    wave: 2,
    options: { model: "goon1", name: NAMES.goon1, height: 1.79, maxHealth: 50 },
  },
];

/** What the game teaches in each wave: [text, key, text, key, ...]. */
export const LESSONS: string[][] = [
  [
    "মারতে এলে ",
    "5",
    " চেপে ধরে ব্লক করো। তারপর ",
    "1",
    " ",
    "2",
    " ",
    "3",
    " দিয়ে ঘুষি মারো।",
  ],
  ["দুজন একসাথে এলে ", "4", " চেপে লাথি মারো। এক লাথিতে দুজনই পড়তে পারে।"],
  [
    "বাকি তিনজন আসছে। ঘিরে ফেলতে দিও না: ",
    "Shift",
    " চেপে দৌড়ে সরে যাও, একজন একজন করে মারো।",
  ],
];
