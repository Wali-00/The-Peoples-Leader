import { NAMES } from "../../cinematic/script";
import type { Line } from "./Film";

/** What is said in mission থ, ঘুষের খাম. */
export const SAYS = {
  // at the place of the work
  dust: {
    file: "bribe-dust.mp3",
    shapes: "bribeDust",
    name: NAMES.mason,
    text: "এই ইট তো হাতেই গুঁড়া হইয়া যায়, ভাই!",
    length: 2.93,
  },
  some: {
    file: "bribe-some.mp3",
    shapes: "bribeSome",
    name: NAMES.contractor,
    text: "একটু খারাপ মাল তো সব কাজেই থাকে, চেয়ারম্যান সাহেব।",
    length: 3.71,
  },
  back: {
    file: "bribe-back.mp3",
    shapes: "bribeBack",
    name: NAMES.shanto,
    text: "সব খারাপ ইট ফেরত যাবে। আজই!",
    length: 2.93,
  },
  // the envelope, in the evening before the house
  offer: {
    file: "bribe-offer.mp3",
    shapes: "bribeOffer",
    name: NAMES.contractor,
    text: "দুই লাখ আছে। চোখটা একটু বন্ধ রাখলেই হবে।",
    length: 3.47,
  },
  never: {
    file: "bribe-never.mp3",
    shapes: "bribeNever",
    name: NAMES.mitu,
    text: "টাকাটা ছুঁলে আমাকে আর পাবে না, শান্ত।",
    length: 3.79,
  },
  out: {
    file: "bribe-out.mp3",
    shapes: "bribeOut",
    name: NAMES.shanto,
    text: "এই টাকায় মানুষের রক্ত লেগে আছে। বেরিয়ে যান!",
    length: 3.0,
  },
  keep: {
    file: "bribe-keep.mp3",
    shapes: "bribeKeep",
    name: NAMES.shanto,
    text: "খামটা রাখুন। মিতু, সবটা উঠেছে তো?",
    length: 3.16,
  },
  all: {
    file: "bribe-all.mp3",
    shapes: "bribeAll",
    name: NAMES.mitu,
    text: "একটা কথাও বাদ যায়নি।",
    length: 1.96,
  },
  moti: {
    file: "bribe-moti.mp3",
    shapes: "bribeMoti",
    name: NAMES.contractor,
    text: "মতি সর্দার তো বলছিল, আপনি মানবেন!",
    length: 3.24,
  },
  // a month later
  bridge: {
    file: "bribe-bridge.mp3",
    shapes: "bribeBridge",
    name: NAMES.mother,
    text: "আর ডর নাই, বাবা!",
    length: 2.19,
  },
  road: {
    file: "bribe-road.mp3",
    shapes: "bribeRoad",
    name: NAMES.farmer,
    text: "দেখো বাবা, ভ্যান দৌড়ায়!",
    length: 2.35,
  },
} satisfies Record<string, Line>;
