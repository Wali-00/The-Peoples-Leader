import type { AttackName } from "../combat/attacks";
import type { Gesture } from "../combat/MouseFight";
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
    maxHealth: 95,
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

/** How a button of the mouse is used. */
export type MouseUse = Gesture | "block";

/** What the frozen screen asks for. */
export interface Prompt {
  use: MouseUse;
  title: string;
  text: string;
}

export interface PunchLesson extends Prompt {
  /** Shanto's answer: these blows, one after the other. */
  blows: AttackName[];
}

/** The left button, taught one use after the other. */
export const PUNCHES: PunchLesson[] = [
  {
    use: "click",
    blows: ["jab"],
    title: "ঘুষি",
    text: "সে মারতে আসছে! মাউসের বাম বোতাম (LMB) চেপে আগে মারো",
  },
  {
    use: "double",
    blows: ["jab", "hook"],
    title: "কম্বো",
    text: "আবার আসছে! এবার LMB দ্রুত দুবার চাপো",
  },
  {
    use: "hold",
    blows: ["kick"],
    title: "লাথি",
    text: "আরেকবার! এবার LMB একটু চেপে ধরে রাখো",
  },
];

export const BLOCK: Prompt = {
  use: "block",
  title: "ব্লক",
  text: "দুজন একসাথে মারছে! মাউসের ডান বোতাম (RMB) চেপে ঠেকাও",
};

export const KICK: Prompt = {
  use: "hold",
  title: "লাথি",
  text: "LMB চেপে ধরে এক লাথিতে দুজনকে ফেলো",
};

/** What the mouse does in a fight, in one line. */
export const FIGHT_KEYS = "LMB ঘুষি, দ্রুত দুবার LMB কম্বো, LMB চেপে ধরে লাথি, RMB চেপে ধরে ব্লক";

/** Short reminders during the free fights. */
export const HINTS = {
  first: `এবার নিজে লড়ো! LMB ঘুষি, দ্রুত দুবার LMB কম্বো, LMB চেপে ধরে লাথি। ${NAMES.goon6}কে হারাও।`,
  pair: `${FIGHT_KEYS}। দুজনকেই হারাও।`,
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
