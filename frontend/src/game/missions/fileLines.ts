import { NAMES } from "../../cinematic/script";
import type { Line } from "./Film";

/** What is said in mission ধ, হারানো ফাইল. */
export const SAYS = {
  // in the office
  stolen: {
    file: "file-stolen.mp3",
    shapes: "fileStolen",
    name: NAMES.secretary,
    text: "চেয়ারম্যান সাহেব, বাঁধের ফাইলটা রাতে চুরি হইয়া গেছে! চল্লিশ লাখ টাকার হিসাব ছিল!",
    length: 6.19,
  },
  prints: {
    file: "file-prints.mp3",
    shapes: "filePrints",
    name: NAMES.shanto,
    text: "চোর জানালা দিয়ে এসেছিল। কাদার ছাপ নদীর দিকে গেছে।",
    length: 4.13,
  },
  // at the trunk
  eaten: {
    file: "file-eaten.mp3",
    shapes: "fileEaten",
    name: NAMES.shanto,
    text: "বাঁধের চল্লিশ লাখ টাকা মতি সর্দার খেয়েছে!",
    length: 3.08,
  },
  // in the evening
  papers: {
    file: "file-papers.mp3",
    shapes: "filePapers",
    name: NAMES.mitu,
    text: "কাল সকালে এটা সব পত্রিকায় ছাপা হবে।",
    length: 3.08,
  },
  threat: {
    file: "file-threat.mp3",
    shapes: "fileThreat",
    name: NAMES.goon1,
    text: "ফাইল পাইছোস, ভালো। এমপি হইলে তোর কাছের মানুষ একটা একটা কইরা হারাইবি।",
    length: 5.88,
  },
  stand: {
    file: "file-stand.mp3",
    shapes: "fileStand",
    name: NAMES.shanto,
    text: "ভয় দেখিয়ে আমাকে থামাতে পারবে না, সর্দার।",
    length: 2.93,
  },
} satisfies Record<string, Line>;
