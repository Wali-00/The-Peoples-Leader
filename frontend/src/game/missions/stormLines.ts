import { NAMES } from "../../cinematic/script";
import type { Line } from "./Film";

/** What is said in mission জ, ঝড়ের রাত. */
export const SAYS = {
  // the storm begins
  news: {
    file: "storm-news.mp3",
    shapes: "stormNews",
    name: NAMES.mitu,
    text: "শান্ত! নদীর পানি গ্রামে ঢুকে গেছে! পাড়ের মানুষ ঘরে আটকা পড়েছে!",
    length: 5.56,
  },
  school: {
    file: "storm-school.mp3",
    shapes: "stormSchool",
    name: NAMES.shanto,
    text: "মিতু, স্কুলটা খুলে দাও। এই গ্রামে ওটাই সবচেয়ে শক্ত দালান।",
    length: 4.60,
  },
  you: {
    file: "storm-you.mp3",
    shapes: "stormYou",
    name: NAMES.mitu,
    text: "আর তুমি? তুমি কোথায় যাচ্ছ?",
    length: 2.93,
  },
  boat: {
    file: "storm-boat.mp3",
    shapes: "stormBoat",
    name: NAMES.shanto,
    text: "ঘাটে। নৌকা লাগবে। পানি আরও বাড়ার আগেই সবাইকে আনতে হবে।",
    length: 4.91,
  },
  key: {
    file: "storm-key.mp3",
    shapes: "stormKey",
    name: NAMES.teacher,
    text: "চাবি আমার কাছে। আমি হারিকেন জ্বেলে রাখছি, আলো দেখে চলে এসো!",
    length: 4.83,
  },
  // at the landing place
  hand: {
    file: "storm-hand.mp3",
    shapes: "stormHand",
    name: NAMES.majhi,
    text: "গাছের ডাল পড়ে হাতটা গেছে বাবা। এই ঝড়ে আমি বৈঠা ধরতে পারব না।",
    length: 5.56,
  },
  row: {
    file: "storm-row.mp3",
    shapes: "stormRow",
    name: NAMES.shanto,
    text: "নৌকাটা আমাকে দেন চাচা। আমি নিজেই বাইব।",
    length: 3.24,
  },
  three: {
    file: "storm-three.mp3",
    shapes: "stormThree",
    name: NAMES.majhi,
    text: "একবারে তিনজনের বেশি তুলো না, নৌকা ডুবে যাবে। আর ভাসা গাছ থেকে সাবধান!",
    length: 5.64,
  },
  // on the water
  thanks: {
    file: "storm-thanks.mp3",
    shapes: "stormThanks",
    name: NAMES.farmer,
    text: "তুমি আইছ বাবা? আমি ভাবছিলাম আজ আর বাঁচুম না।",
    length: 5.25,
  },
  child: {
    file: "storm-child.mp3",
    shapes: "stormChild",
    name: NAMES.mother,
    text: "আমার বাচ্চাটাকে আগে তোলো! ও ঠান্ডায় কাঁপছে!",
    length: 3.79,
  },
  roofcall: {
    file: "storm-roofcall.mp3",
    shapes: "stormRoofcall",
    name: NAMES.villager,
    text: "এই যে! চালের উপরে! আমরা দুইজন এখানে!",
    length: 3.87,
  },
  full: {
    file: "storm-full.mp3",
    shapes: "stormFull",
    name: NAMES.shanto,
    text: "নৌকায় আর জায়গা নেই। এদের নামিয়েই আসছি, শক্ত করে ধরে থাকেন!",
    length: 4.60,
  },
  inside: {
    file: "storm-inside.mp3",
    shapes: "stormInside",
    name: NAMES.teacher,
    text: "এদিকে, এদিকে! সবাই স্কুলের ভেতরে যাও!",
    length: 3.55,
  },
  // Kalu in the river
  help: {
    file: "storm-help.mp3",
    shapes: "stormHelp",
    name: NAMES.goon2,
    text: "বাঁচাও! কেউ আছ? আমি আর ধরে রাখতে পারছি না!",
    length: 4.44,
  },
  now: {
    file: "storm-now.mp3",
    shapes: "stormNow",
    name: NAMES.shanto,
    text: "মানুষ আগে। একটু ধরে থাকো কালু!",
    length: 2.8,
  },
  // when the boat is beside him
  give: {
    file: "storm-give.mp3",
    shapes: "stormGive",
    name: NAMES.shanto,
    text: "কালু, হাত দাও!",
    length: 1.38,
  },
  later: {
    file: "storm-later.mp3",
    shapes: "stormLater",
    name: NAMES.shanto,
    text: "একটু ধরে থাকো কালু! এদের নামিয়েই আসছি।",
    length: 2.85,
  },
  saved: {
    file: "storm-saved.mp3",
    shapes: "stormSaved",
    name: NAMES.goon2,
    text: "তুমি... তুমি আমারে বাঁচাইলা?",
    length: 2.51,
  },
  waited: {
    file: "storm-waited.mp3",
    shapes: "stormWaited",
    name: NAMES.goon2,
    text: "ভাবছিলাম তুমি আর আসবা না।",
    length: 3.40,
  },
  // in the school
  all: {
    file: "storm-all.mp3",
    shapes: "stormAll",
    name: NAMES.mitu,
    text: "সবাই এসে গেছে শান্ত। একজনও হারায়নি।",
    length: 3.63,
  },
  eat: {
    file: "storm-eat.mp3",
    shapes: "stormEat",
    name: NAMES.granny,
    text: "নাও বাবা, গরম খিচুড়ি। তোমার আনা সেই চালেরই।",
    length: 4.44,
  },
  owe: {
    file: "storm-owe.mp3",
    shapes: "stormOwe",
    name: NAMES.goon2,
    text: "আমি হইলে তোমারে তুলতাম না। তুমি তুললা। এইটা ভুলব না।",
    length: 4.60,
  },
  last: {
    file: "storm-last.mp3",
    shapes: "stormLast",
    name: NAMES.goon2,
    text: "আমারে শেষে আনলা। তবু আনলা। এইটাও মনে রাখব।",
    length: 4.75,
  },
  drip: {
    file: "storm-drip.mp3",
    shapes: "stormDrip",
    name: NAMES.mother,
    text: "পানি! ছাদ দিয়ে পানি পড়ছে!",
    length: 2.69,
  },
  tin: {
    file: "storm-tin.mp3",
    shapes: "stormTin",
    name: NAMES.teacher,
    text: "বিশ বছরের পুরোনো টিন। এবার আর টিকল না।",
    length: 5.15,
  },
  fix: {
    file: "storm-fix.mp3",
    shapes: "stormFix",
    name: NAMES.shanto,
    text: "ঝড় থামুক স্যার। কাল এই ছাদ দিয়েই কাজ শুরু।",
    length: 3.47,
  },
} satisfies Record<string, Line>;
