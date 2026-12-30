import { NAMES } from "../../cinematic/script";
import type { Line } from "./Film";

/** What is said in mission প, জনতার নেতা. */
export const SAYS = {
  // before the house of Mitu
  seized: {
    file: "end-seized.mp3",
    shapes: "endSeized",
    name: NAMES.mitu,
    text: "কে তোমরা? ছাড়ো আমাকে! ছাড়ো!",
    length: 3.16,
  },
  // Raju
  secret: {
    file: "end-secret.mp3",
    shapes: "endSecret",
    name: "অচেনা কণ্ঠ",
    text: "রাজু ভাই, মিতুরে মতির লোক তুইলা নিছে! কাইল শান্ত ভাইরেও মারবো!",
    length: 5.22,
  },
  warn: {
    file: "end-warn.mp3",
    shapes: "endWarn",
    name: NAMES.goon6,
    text: "শান্ত ভাইরে এহনই জানাইতে হইবো!",
    length: 2.69,
  },
  brave: {
    file: "end-brave.mp3",
    shapes: "endBrave",
    name: NAMES.goon6,
    text: "আমারে মারলেও, শান্ত ভাই থামবো না!",
    length: 3.08,
  },
  // at the old house of Moti Sardar
  bullet: {
    file: "end-bullet.mp3",
    shapes: "endBullet",
    name: NAMES.goon1,
    text: "আইজ ভাষণের মাঝখানে, এক গুলি।",
    length: 3.47,
  },
  where: {
    file: "end-where.mp3",
    shapes: "endWhere",
    name: NAMES.goon1,
    text: "কই যাস, কালু?",
    length: 2.04,
  },
  brother: {
    file: "end-brother.mp3",
    shapes: "endBrother",
    name: NAMES.goon2,
    text: "একবার বেইমানি করছি, আর না। উনি আমার ভাই।",
    length: 5.33,
  },
  river: {
    file: "end-river.mp3",
    shapes: "endRiver",
    name: NAMES.goon1,
    text: "লাশটা গাঙে ভাসায়া দে।",
    length: 2.51,
  },
  // before the people
  absent: {
    file: "end-absent.mp3",
    shapes: "endAbsent",
    name: NAMES.shanto,
    text: "আজ আমার ভাই রাজু এখানে নেই।",
    length: 2.69,
  },
  leader: {
    file: "end-leader.mp3",
    shapes: "endLeader",
    name: NAMES.shanto,
    text: "আমি নেতা না। এই গ্রামের মানুষই আসল নেতা।",
    length: 3.24,
  },
  goOn: {
    file: "end-goOn.mp3",
    shapes: "endGoOn",
    name: NAMES.shanto,
    text: "আমি না থাকলেও তোমরা থেমো না।",
    length: 2.27,
  },
  cry: {
    file: "end-cry.mp3",
    shapes: "endCry",
    name: NAMES.teacher,
    text: "শান্ত! শান্ত বাবা!",
    length: 3.0,
  },
} satisfies Record<string, Line>;
