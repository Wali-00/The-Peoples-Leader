import { NAMES } from "../../cinematic/script";
import type { Line } from "./Film";

/** What is said in mission গ, রহিম চাচার জমি. */
export const SAYS = {
  // at Rahim's house
  hello: {
    file: "land-hello.mp3",
    shapes: "landHello",
    name: NAMES.shanto,
    text: "আসসালামু আলাইকুম চাচা। কী হয়েছে, এত চিন্তিত কেন?",
    length: 3.89,
  },
  moved: {
    file: "land-moved.mp3",
    shapes: "landMoved",
    name: NAMES.farmer,
    text: "বাবা, রাতের আঁধারে ওরা আমার জমির খুঁটি সরিয়ে দিয়েছে।",
    length: 5.17,
  },
  trunk: {
    file: "land-trunk.mp3",
    shapes: "landTrunk",
    name: NAMES.farmer,
    text: "দলিল একটা ছিল, পুরোনো ট্রাংকে। আমি তো পড়তে পারি না।",
    length: 5.22,
  },
  proof: {
    file: "land-proof.mp3",
    shapes: "landProof",
    name: NAMES.shanto,
    text: "চিন্তা করবেন না চাচা, প্রমাণ আমি খুঁজে বের করব।",
    length: 3.29,
  },
  // the deed, and the old posts
  deed: {
    file: "land-deed.mp3",
    shapes: "landDeed",
    name: NAMES.shanto,
    text: "এই তো দলিল! জমির মাপ আর খুঁটির জায়গা সব লেখা আছে।",
    length: 4.44,
  },
  stub: {
    file: "land-stub.mp3",
    shapes: "landStub",
    name: NAMES.shanto,
    text: "এই তো, পুরোনো খুঁটির গোড়া! দলিলের সাথে মিলে গেছে।",
    length: 3.97,
  },
  // back at Rahim's house, with the news
  found: {
    file: "land-found.mp3",
    shapes: "landFound",
    name: NAMES.shanto,
    text: "চাচা, পুরোনো তিনটা খুঁটির গোড়াই পেয়েছি। দলিলের সাথে সব মিলে গেছে।",
    length: 5.15,
  },
  again: {
    file: "land-again.mp3",
    shapes: "landAgain",
    name: NAMES.farmer,
    text: "সত্যি বাবা? কিন্তু সর্দারের লোকেরা তো আবার আসবে।",
    length: 3.92,
  },
  promise: {
    file: "land-promise.mp3",
    shapes: "landPromise",
    name: NAMES.shanto,
    text: "ভয় পাবেন না চাচা। আপনার জমি আপনারই থাকবে, আমি কথা দিলাম।",
    length: 4.57,
  },
  boatman: {
    file: "land-boatman.mp3",
    shapes: "landBoatman",
    name: NAMES.farmer,
    text: "ঘাটের মাঝি রাতে নৌকায় থাকে। সে হয়তো কিছু দেখেছে।",
    length: 4.39,
  },
  go: {
    file: "land-go.mp3",
    shapes: "landGo",
    name: NAMES.shanto,
    text: "তাহলে আমি এখনই মাঝি চাচার কাছে যাচ্ছি।",
    length: 2.66,
  },
  // at the landing place of the boats
  night: {
    file: "land-night.mp3",
    shapes: "landNight",
    name: NAMES.shanto,
    text: "চাচা, সেই রাতে আপনি কিছু দেখেছিলেন?",
    length: 3.47,
  },
  afraid: {
    file: "land-afraid.mp3",
    shapes: "landAfraid",
    name: NAMES.majhi,
    text: "আমি সব দেখেছি, কিন্তু বললে ওরা আমাকে ছাড়বে না।",
    length: 4.13,
  },
  refuse: {
    file: "land-refuse.mp3",
    shapes: "landRefuse",
    name: NAMES.majhi,
    text: "না বাবা, আমাকে এর মধ্যে টেনো না।",
    length: 3.08,
  },
  beside: {
    file: "land-beside.mp3",
    shapes: "landBeside",
    name: NAMES.shanto,
    text: "আপনি একা না, আমি পাশে থাকব।",
    length: 2.48,
  },
  will: {
    file: "land-will.mp3",
    shapes: "landWill",
    name: NAMES.majhi,
    text: "ঠিক আছে বাবা, আমি মাতব্বরের সামনে বলব।",
    length: 4.18,
  },
  // the verdict
  tell: {
    file: "land-tell.mp3",
    shapes: "landTell",
    name: NAMES.matbor,
    text: "বলো শান্ত, কী প্রমাণ এনেছ?",
    length: 2.51,
  },
  show: {
    file: "land-show.mp3",
    shapes: "landShow",
    name: NAMES.shanto,
    text: "এই যে দলিল। আর মাটিতে পুরোনো খুঁটির গোড়াও পাওয়া গেছে।",
    length: 4.08,
  },
  saw: {
    file: "land-saw.mp3",
    shapes: "landSaw",
    name: NAMES.majhi,
    text: "আমি নিজের চোখে দেখেছি, ওরা রাতে খুঁটি তুলেছে।",
    length: 3.6,
  },
  verdict: {
    file: "land-verdict.mp3",
    shapes: "landVerdict",
    name: NAMES.matbor,
    text: "দলিল আছে, সাক্ষীও আছে। জমি রহিমের।",
    length: 3.47,
  },
  bless: {
    file: "land-bless.mp3",
    shapes: "landBless",
    name: NAMES.farmer,
    text: "আল্লাহ তোমার ভালো করুক, বাবা।",
    length: 2.61,
  },
  threat: {
    file: "land-threat.mp3",
    shapes: "landThreat",
    name: NAMES.goon2,
    text: "কাজটা ভালো করলে না শান্ত। সর্দার সব শুনবে।",
    length: 4.02,
  },
} satisfies Record<string, Line>;
