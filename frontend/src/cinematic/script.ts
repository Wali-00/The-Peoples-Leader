import type { CharacterId } from "../engine/AssetLoader";

/** A spoken line, in seconds from the start of its film. */
export interface Line {
  voice:
    | "farmer"
    | "boss"
    | "threat"
    | "shanto1"
    | "goon3"
    | "shanto2"
    | "goon4"
    | "arrest_shanto"
    | "arrest_mitu"
    | "release_jakir1"
    | "release_shanto1"
    | "release_jakir2"
    | "release_shanto2";
  who: CharacterId;
  start: number;
  length: number;
  name: string;
  text: string;
}

/** What everyone in the opening is called, in the film and in the game. */
export const NAMES = {
  shanto: "শান্ত",
  farmer: "রহিম চাচা",
  goon1: "মতি সর্দার",
  goon2: "কালু",
  goon3: "বাবু",
  goon4: "জসিম",
  goon5: "মন্টু",
  goon6: "রাজু",
  mitu: "মিতু",
  jakir: "অধ্যাপক জাকির",
  matbor: "মাতব্বর চাচা",
  majhi: "মাঝি চাচা",
  teaman: "চায়ের দোকানদার",
  druggist: "ওষুধের দোকানদার",
  fruiterer: "ফলের দোকানদার",
  ironman: "লোহার দোকানদার",
  teacher: "মাস্টার মশাই",
  villager: "গ্রামের লোক",
  granny: "বৃদ্ধা দাদি",
  secretary: "সচিব",
  chairman: "চেয়ারম্যান",
  dealer: "ডিলার",
  vanman: "ভ্যানচালক",
  mother: "বাচ্চার মা",
  printer: "ছাপাখানার চাচা",
  mason: "রাজমিস্ত্রি",
  contractor: "ঠিকাদার",
  crowd: "সবাই",
} as const;

export const FILM_LENGTH = 56;

export const LINES: Line[] = [
  {
    voice: "farmer",
    who: "farmer",
    start: 7.6,
    length: 9.56,
    name: NAMES.farmer,
    text: "বাবা, আমি খুব গরিব মানুষ। তোমরা আমার এই জমিটা ছাইড়া দাও। এই জমি গেলে আমি না খাইয়া মইরা যামু, বাবা…",
  },
  {
    voice: "boss",
    who: "goon1",
    start: 17.7,
    length: 3.47,
    name: NAMES.goon1,
    text: "কিছু করার নাই, চাচা। উপর থেকে অর্ডার আছে।",
  },
  {
    voice: "threat",
    who: "goon2",
    start: 21.6,
    length: 4.21,
    name: NAMES.goon2,
    text: "এই বুইড়া! সইরা যা এইখান থেইকা! নাইলে কিন্তু মইরা যাবি!",
  },
  {
    voice: "shanto1",
    who: "shanto",
    start: 36.4,
    length: 3.32,
    name: NAMES.shanto,
    text: "এখানে কী হচ্ছে? আপনারা ওনাকে হুমকি দিচ্ছেন কেন?",
  },
  {
    voice: "goon3",
    who: "goon3",
    start: 41,
    length: 2.93,
    name: NAMES.goon3,
    text: "তুই কে রে? তোর এত কিছু জানা লাগবো কেন?",
  },
  {
    voice: "shanto2",
    who: "shanto",
    start: 44.5,
    length: 3.4,
    name: NAMES.shanto,
    text: "একজন বৃদ্ধ মানুষের সাথে আপনারা এমন করতে পারেন না!",
  },
  {
    voice: "goon4",
    who: "goon4",
    start: 48.4,
    length: 2.35,
    name: NAMES.goon4,
    text: "তুই এত বেশি কথা বলিস কেন, হ্যাঁ?",
  },
];

export const ARREST_LENGTH = 60;

/** The police take Shanto away from the night bazaar. */
export const ARREST_LINES: Line[] = [
  {
    voice: "arrest_shanto",
    who: "shanto",
    start: 34.7,
    length: 1.76,
    name: NAMES.shanto,
    text: "আমাকে কেন অ্যারেস্ট করতেছেন?",
  },
  {
    voice: "arrest_mitu",
    who: "mitu",
    start: 37.2,
    length: 3.52,
    name: NAMES.mitu,
    text: "শান্তর কোনো দোষ নেই! ওকে কেন অ্যারেস্ট করছেন?",
  },
];

export const RELEASE_LENGTH = 60;

/** After 103 days in jail: Shanto's teacher sends him on his way. */
export const RELEASE_LINES: Line[] = [
  {
    voice: "release_jakir1",
    who: "jakir",
    start: 12.75,
    length: 2.25,
    name: NAMES.jakir,
    text: "অবশেষে আজ বের হচ্ছো!",
  },
  {
    voice: "release_shanto1",
    who: "shanto",
    start: 15.8,
    length: 1.45,
    name: NAMES.shanto,
    text: "জি, স্যার।",
  },
  {
    voice: "release_jakir2",
    who: "jakir",
    start: 21.0,
    length: 6.64,
    name: NAMES.jakir,
    text: "শান্ত, এই ১০৩ দিনে যা যা শিখিয়েছি, এই সব প্ল্যান মাথায় রেখে এগোতে হবে।",
  },
  {
    voice: "release_shanto2",
    who: "shanto",
    start: 28.3,
    length: 1.5,
    name: NAMES.shanto,
    text: "আচ্ছা, স্যার।",
  },
];

/** The line being spoken at a moment, for subtitles. */
export function lineAt(time: number, lines = LINES): Line | null {
  return (
    lines.find((l) => time >= l.start && time < l.start + l.length + 0.25) ??
    null
  );
}

/** Where everyone stands when the film ends and the fight begins: x, z, facing. */
export const FIGHT_PLACES: Record<
  | "shanto"
  | "farmer"
  | "goon1"
  | "goon2"
  | "goon3"
  | "goon4"
  | "goon5"
  | "goon6",
  [x: number, z: number, turn: number]
> = {
  shanto: [2.5, -2.3, 0.95],
  farmer: [9.2, 0.4, -1.75],
  goon1: [5.4, 0.2, -2.3],
  goon2: [5.9, 1.9, -2.4],
  goon3: [4.15, -1.2, -2.15],
  goon4: [4.2, 0.9, -2.65],
  goon5: [6.5, -1.9, -1.7],
  goon6: [4.3, -2.9, -1.25],
};
