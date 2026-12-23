import type { AttackName } from "../combat/attacks";
import type { FighterOptions } from "../entities/Fighter";
import { NAMES } from "../cinematic/script";

export type GoonId = "goon1" | "goon2" | "goon3" | "goon4" | "goon5" | "goon6";

/**
 * The six men from the opening film. Heights match the film.
 * The first three fight; each of them falls in his own way.
 */
export const GOONS: Record<GoonId, FighterOptions> = {
  goon6: {
    model: "goon6",
    name: NAMES.goon6,
    height: 1.83,
    maxHealth: 70,
    death: "backward",
  },
  goon3: {
    model: "goon3",
    name: NAMES.goon3,
    height: 1.74,
    maxHealth: 55,
    death: "forward",
  },
  goon4: {
    model: "goon4",
    name: NAMES.goon4,
    height: 1.72,
    maxHealth: 55,
    death: "headshot",
  },
  goon2: { model: "goon2", name: NAMES.goon2, height: 1.76, prop: "lathi" },
  goon5: { model: "goon5", name: NAMES.goon5, height: 1.81, prop: "lathi" },
  goon1: { model: "goon1", name: NAMES.goon1, height: 1.79 },
};

/** What the frozen screen asks for. */
export interface Prompt {
  key: "1" | "2" | "3" | "4" | "5";
  title: string;
  text: string;
}

export interface PunchLesson extends Prompt {
  attack: AttackName;
}

/** The three punches, taught one after the other. */
export const PUNCHES: PunchLesson[] = [
  {
    key: "1",
    attack: "jab",
    title: "সোজা ঘুষি",
    text: "সে মারতে আসছে! 1 চেপে আগে মারো",
  },
  {
    key: "2",
    attack: "cross",
    title: "জোরে ঘুষি",
    text: "আবার আসছে! এবার 2 চাপো",
  },
  {
    key: "3",
    attack: "hook",
    title: "পাশ থেকে ঘুষি",
    text: "আরেকবার! এবার 3 চাপো",
  },
];

export const BLOCK: Prompt = {
  key: "5",
  title: "ব্লক",
  text: "দুজন একসাথে মারছে! 5 চেপে ঠেকাও",
};

export const KICK: Prompt = {
  key: "4",
  title: "লাথি",
  text: "4 চেপে এক লাথিতে দুজনকে ফেলো",
};

/** Short reminders during the free fights: [text, key, text, key, ...]. */
export const HINTS = {
  first: [
    "এবার নিজে লড়ো! ",
    "1",
    " ",
    "2",
    " ",
    "3",
    ` চেপে ${NAMES.goon6}কে হারাও।`,
  ],
  pair: [
    "",
    "1",
    " ",
    "2",
    " ",
    "3",
    " ঘুষি, ",
    "4",
    " লাথি, ",
    "5",
    " চেপে ধরে ব্লক। দুজনকেই হারাও।",
  ],
};

/** Words of the last scene. The length is the length of the recording. */
export const LAST_WORDS = {
  threat: {
    file: "flee-threat.mp3",
    shapes: "fleeThreat",
    name: NAMES.goon1,
    text: "তোকে দেখে নিবো! তোকে আমি দেখে নিবো!",
    length: 3.2,
  },
  answer: {
    file: "flee-answer.mp3",
    shapes: "fleeAnswer",
    name: NAMES.shanto,
    text: "যা করার করে নিস।",
    length: 1.76,
  },
} as const;
