import { NAMES } from "../../cinematic/script";
import type { Line } from "./Film";

/** What is said in mission প, জনতার নেতা. */
export const SAYS = {
  // in the night
  tracks: {
    file: "end-tracks.mp3",
    shapes: "endTracks",
    name: NAMES.goon2,
    text: "এইডা মতির ভ্যানের দাগ! নদীর গুদামে নিছে!",
    length: 3.0,
  },
  home: {
    file: "end-home.mp3",
    shapes: "endHome",
    name: NAMES.mitu,
    text: "শান্ত, ওরা রাজুর বাড়ি গেছে!",
    length: 2.69,
  },
  unheard: {
    file: "end-unheard.mp3",
    shapes: "endUnheard",
    name: NAMES.goon6,
    text: "ভাই... আপনের ভাষণটা আর শোনা হইলো না।",
    length: 3.87,
  },
  promise: {
    file: "end-promise.mp3",
    shapes: "endPromise",
    name: NAMES.shanto,
    text: "রাজু সামনে দাঁড়াতে চেয়েছিল। ভাষণ আমি দেবই।",
    length: 4.13,
  },
  // at the river
  bullet: {
    file: "end-bullet.mp3",
    shapes: "endBullet",
    name: NAMES.goon1,
    text: "আইজ ভাষণের মাঝখানে, এক গুলি।",
    length: 3.47,
  },
  brother: {
    file: "end-brother.mp3",
    shapes: "endBrother",
    name: NAMES.goon2,
    text: "একবার বেইমানি করছি, আর না। উনি আমার ভাই।",
    length: 5.33,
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
  eyes: {
    file: "end-eyes.mp3",
    shapes: "endEyes",
    name: NAMES.mitu,
    text: "চোখ খোলো, এমপি সাহেব...",
    length: 3.16,
  },
  just: {
    file: "end-just.mp3",
    shapes: "endJust",
    name: NAMES.shanto,
    text: "শুধু... শান্ত।",
    length: 2.43,
  },
  // with torches
  all: {
    file: "end-all.mp3",
    shapes: "endAll",
    name: NAMES.mitu,
    text: "ওরা একজন শান্তকে মেরেছে। আজ আমরা সবাই শান্ত।",
    length: 4.83,
  },
  teacher: {
    file: "end-teacher.mp3",
    shapes: "endTeacher",
    name: NAMES.teacher,
    text: "আমিও শান্ত।",
    length: 1.23,
  },
  granny: {
    file: "end-granny.mp3",
    shapes: "endGranny",
    name: NAMES.granny,
    text: "আমিও শান্ত।",
    length: 2.12,
  },
} satisfies Record<string, Line>;
