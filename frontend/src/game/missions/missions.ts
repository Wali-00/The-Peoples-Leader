import type { Point } from "../../world/valopur/plan";

/** One part of a mission: what Shanto has to do next, and where. */
export interface Step {
  goal: string;
  /** The red signal of this step. */
  at: Point;
  /** Name of that place on the map. */
  place: string;
}

export interface Mission {
  /** Its sign on the map and in the list. */
  letter: string;
  title: string;
  /** Position in CHAPTERS. */
  chapter: number;
  /** Empty = this mission is not built yet. */
  steps: Step[];
}

/** The way of Shanto from an ordinary man to the top, with the missions of each part. */
const PLAN: { name: string; missions: string[] }[] = [
  {
    name: "সাধারণ মানুষ",
    missions: ["অধ্যাপকের কাগজ", "নতুন করে শুরু", "রহিম চাচার জমি", "নেশার আসর", "বাজারে চাঁদাবাজি"],
  },
  { name: "দলের সদস্য", missions: ["প্রথম সভা", "ত্রাণের চাল", "ঝড়ের রাত", "স্কুলের ছাদ"] },
  { name: "দলের নেতা", missions: ["মিথ্যা পোস্টার", "ঘরের শত্রু", "শান্তির মিছিল", "স্যারের ডাক"] },
  { name: "চেয়ারম্যান", missions: ["ভোটের প্রচার", "ভোটের দিন", "রাস্তা না সেতু", "ঘুষের খাম"] },
  { name: "এমপি", missions: ["নদীর বাঁধ", "হারানো ফাইল", "বড় নির্বাচন", "সংসদের প্রথম দিন"] },
  { name: "মন্ত্রী", missions: ["সবার জন্য ওষুধ", "বন্যার সাত দিন", "ক্ষমতার ভিতরের চোর"] },
  { name: "প্রধানমন্ত্রী", missions: ["শেষ নির্বাচন", "জনতার নেতা"] },
];

export const CHAPTERS: string[] = PLAN.map(({ name }) => name);

/** As many letters as there are missions. */
const LETTERS = [..."কখগঘঙচছজঝঞটঠডঢণতথদধনপফবভময"];

/** Missions that can be played, by their letter. */
const STEPS: Record<string, Step[]> = {
  ক: [
    {
      goal: "পড়ার টেবিলের সামনে লাল চিহ্নে দাঁড়াও",
      at: [-9.3, 40.62],
      place: "শান্তর পড়ার টেবিল",
    },
    {
      goal: "কাগজের ব্যাগটা মিতুর বাড়ি পৌঁছে দাও",
      at: [-50.7, 25.95],
      place: "মিতুর বাড়ি",
    },
  ],
  খ: [
    { goal: "আজকের দিন শেষ। বাড়ি গিয়ে বিছানায় ঘুমাও", at: [-10.7, 40.3], place: "শান্তর বিছানা" },
    { goal: "মিতুর সাথে দেখা করো", at: [-50.7, 25.95], place: "মিতুর বাড়ি" },
    { goal: "সেলুনে চুল আর দাড়ি দুটোই কাটাও", at: [0.45, -2.75], place: "সেলুন" },
    { goal: "আশা বস্ত্রালয় থেকে নতুন কাপড় কিনে পরো", at: [-9.55, -1.55], place: "আশা বস্ত্রালয়" },
    { goal: "মিতুর চিঠিটা মাতব্বর চাচাকে দাও", at: [6.3, 32.3], place: "মাতব্বর বাড়ি" },
  ],
  গ: [
    { goal: "রহিম চাচার বাড়ি যাও, তার কথা শোনো", at: [32.6, -125], place: "রহিম চাচার বাড়ি" },
    { goal: "চাচার পুরোনো ট্রাংকে জমির দলিল খোঁজো", at: [34, -123], place: "চাচার ট্রাংক" },
    { goal: "দলিলের নকশা দেখে পুরোনো খুঁটির গোড়া খুঁজে বের করো", at: [20, -122], place: "রহিম চাচার জমি" },
    { goal: "রহিম চাচাকে খুঁটির খবর দাও, তাকে ভরসা দাও", at: [32.6, -125], place: "রহিম চাচার বাড়ি" },
    { goal: "নৌকা ঘাটের মাঝি সেই রাতে কিছু দেখেছে কিনা জানো", at: [79.9, -47.9], place: "নৌকা ঘাট" },
    { goal: "দলিল আর সাক্ষী নিয়ে মাতব্বরের সালিশে যাও", at: [6.3, 32.3], place: "মাতব্বর বাড়ি" },
  ],
  ঘ: [
    { goal: "মিতুর সাথে দেখা করো, আজ রাতে একটা কাজ আছে", at: [-50.7, 25.95], place: "মিতুর বাড়ি" },
    { goal: "বাড়ি গিয়ে বিছানায় শুয়ে রাতের অপেক্ষা করো", at: [-10.7, 40.3], place: "শান্তর বিছানা" },
    { goal: "সাইকেল নিয়ে মিতুর বাড়ি যাও, মিতুকে পেছনে বসাও", at: [-53.6, 25.6], place: "মিতুর বাড়ি" },
    { goal: "মিতুকে সাইকেলে নিয়ে স্কুলের পিছনে যাও", at: [21.6, -90.5], place: "স্কুলের পিছনে" },
    { goal: "নেশার আসর ভেঙে দাও, চারজনকে থামাও", at: [12.5, -95], place: "নেশার আসর" },
    { goal: "মিতুকে সাইকেলে তার বাড়ি পৌঁছে দাও", at: [-53.6, 25.6], place: "মিতুর বাড়ি" },
    { goal: "বাড়ি গিয়ে বিছানায় ঘুমাও", at: [-10.7, 40.3], place: "শান্তর বিছানা" },
  ],
};

export const MISSIONS: Mission[] = PLAN.flatMap(({ missions }, chapter) =>
  missions.map((title) => ({ title, chapter })),
).map(({ title, chapter }, i) => ({
  letter: LETTERS[i],
  title,
  chapter,
  steps: STEPS[LETTERS[i]] ?? [],
}));
