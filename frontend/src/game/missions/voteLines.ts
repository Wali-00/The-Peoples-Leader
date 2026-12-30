import { NAMES } from "../../cinematic/script";
import type { Line } from "./Film";

/** What is said in mission ণ, ভোটের দিন. */
export const SAYS = {
  // Shanto votes
  ballot: {
    file: "vote-ballot.mp3",
    shapes: "voteBallot",
    name: NAMES.teacher,
    text: "এই নাও তোমার ব্যালট, শান্ত। পর্দার ওপাশে গিয়ে সিল মারো।",
    length: 4.28,
  },
  dead: {
    file: "vote-dead.mp3",
    shapes: "voteDead",
    name: NAMES.teacher,
    text: "বাবা, মরা মানুষের নামেও ভোট পড়তেছে! তুমি একটু পাশে দাঁড়াও।",
    length: 4.99,
  },
  // false voters
  caught: {
    file: "vote-caught.mp3",
    shapes: "voteCaught",
    name: NAMES.villager,
    text: "ভুল হইয়া গেছে ভাই, যাইতেছি!",
    length: 2.77,
  },
  real: {
    file: "vote-real.mp3",
    shapes: "voteReal",
    name: NAMES.teacher,
    text: "না বাবা, উনি আসল ভোটার।",
    length: 2.85,
  },
  // the men of Moti Sardar want the ballot box
  coming: {
    file: "vote-coming.mp3",
    shapes: "voteComing",
    name: NAMES.goon6,
    text: "ভাই, মতির লোক আইতেছে! বাক্স নিয়া যাইব!",
    length: 3.71,
  },
  river: {
    file: "vote-river.mp3",
    shapes: "voteRiver",
    name: NAMES.goon1,
    text: "বাক্সটা নদীতে ফালা!",
    length: 1.88,
  },
  guard: {
    file: "vote-guard.mp3",
    shapes: "voteGuard",
    name: NAMES.goon2,
    text: "আমরা থাকতে বাক্সে হাত দিবি?",
    length: 2.12,
  },
  // the result
  result: {
    file: "vote-result.mp3",
    shapes: "voteResult",
    name: NAMES.teacher,
    text: "গোনা শেষ! ভালোপুরের নতুন চেয়ারম্যান, আমাদের শান্ত!",
    length: 4.83,
  },
  notOver: {
    file: "vote-notOver.mp3",
    shapes: "voteNotOver",
    name: NAMES.goon1,
    text: "চেয়ার পাইছো, শান্ত। খেলা এহনো শেষ হয় নাই।",
    length: 4.13,
  },
  sir: {
    file: "vote-sir.mp3",
    shapes: "voteSir",
    name: NAMES.mitu,
    text: "স্যার শুনলে আজ খুব খুশি হবেন।",
    length: 2.69,
  },
  yours: {
    file: "vote-yours.mp3",
    shapes: "voteYours",
    name: NAMES.shanto,
    text: "এই চেয়ার আমার না, আপনাদের। কাল থেকেই কাজ শুরু।",
    length: 3.87,
  },
} satisfies Record<string, Line>;
