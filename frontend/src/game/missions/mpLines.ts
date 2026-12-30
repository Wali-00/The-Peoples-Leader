import { NAMES } from "../../cinematic/script";
import type { Line } from "./Film";

/** What is said in mission ন, বড় নির্বাচন. */
export const SAYS = {
  // before the whole village
  dear: {
    file: "mp-dear.mp3",
    shapes: "mpDear",
    name: NAMES.goon2,
    text: "ভাইসব, আমাগো শান্ত ভাই আইজ এমপি প্রার্থী!",
    length: 4.21,
  },
  account: {
    file: "mp-account.mp3",
    shapes: "mpAccount",
    name: NAMES.shanto,
    text: "আমি টাকা দিতে আসিনি, হিসাব দিতে এসেছি।",
    length: 3.24,
  },
  // in the evening
  won: {
    file: "mp-won.mp3",
    shapes: "mpWon",
    name: NAMES.teacher,
    text: "আমাদের শান্ত এমপি নির্বাচিত!",
    length: 2.69,
  },
  // at night
  mother: {
    file: "mp-mother.mp3",
    shapes: "mpMother",
    name: NAMES.goon2,
    text: "ভাই, মা আইজ বাঁইচা থাকলে কত খুশি হইতো।",
    length: 4.05,
  },
  front: {
    file: "mp-front.mp3",
    shapes: "mpFront",
    name: NAMES.goon6,
    text: "কাইল আপনের ভাষণ, আমি একদম সামনে দাঁড়ামু।",
    length: 3.97,
  },
  sir: {
    file: "mp-sir.mp3",
    shapes: "mpSir",
    name: NAMES.mitu,
    text: "কাল থেকে তোমাকে এমপি সাহেব ডাকতে হবে?",
    length: 3.16,
  },
  only: {
    file: "mp-only.mp3",
    shapes: "mpOnly",
    name: NAMES.shanto,
    text: "তোমার কাছে আমি শুধু শান্ত।",
    length: 2.59,
  },
  scream: {
    file: "mp-scream.mp3",
    shapes: "mpScream",
    name: NAMES.mitu,
    text: "শান্ত!",
    length: 1.31,
  },
} satisfies Record<string, Line>;
