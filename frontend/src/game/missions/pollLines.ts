import { NAMES } from "../../cinematic/script";
import type { Line } from "./Film";

/** What is said in mission ঢ, ভোটের প্রচার. */
export const SAYS = {
  // the van with the loudspeaker is ready
  mic: {
    file: "poll-mic.mp3",
    shapes: "pollMic",
    name: NAMES.goon2,
    text: "ভাই, মাইকটা আমারে দেন! এই গলায় আগে ডর দেখাইতাম, আইজ ভোট চামু।",
    length: 5.8,
  },
  sweets: {
    file: "poll-sweets.mp3",
    shapes: "pollSweets",
    name: NAMES.goon6,
    text: "তুমি জিতলে আমার মায়ে সবাইরে মিষ্টি খাওয়াইব।",
    length: 3.55,
  },
  listen: {
    file: "poll-listen.mp3",
    shapes: "pollListen",
    name: NAMES.shanto,
    text: "চলো। ভোট কিনব না, আগে মানুষের কথা শুনব।",
    length: 4.13,
  },
  // what Kalu calls over the loudspeaker
  drum: {
    file: "poll-drum.mp3",
    shapes: "pollDrum",
    name: NAMES.goon2,
    text: "চেয়ারম্যান পদে শান্ত ভাই! ঢোল মার্কায় ভোট দিন!",
    length: 3.87,
  },
  kite: {
    file: "poll-kite.mp3",
    shapes: "pollKite",
    name: NAMES.goon2,
    text: "চেয়ারম্যান পদে শান্ত ভাই! ঘুড়ি মার্কায় ভোট দিন!",
    length: 3.84,
  },
  pot: {
    file: "poll-pot.mp3",
    shapes: "pollPot",
    name: NAMES.goon2,
    text: "চেয়ারম্যান পদে শান্ত ভাই! কলস মার্কায় ভোট দিন!",
    length: 3.97,
  },
  // in the hamlets
  honest: {
    file: "poll-honest.mp3",
    shapes: "pollHonest",
    name: NAMES.shanto,
    text: "যা পারব, শুধু সেটুকুই বলব। মিথ্যা আশা দেব না।",
    length: 4.28,
  },
  // Moti Sardar in the bazaar, and the proofs of Shanto
  rice: {
    file: "poll-rice.mp3",
    shapes: "pollRice",
    name: NAMES.goon1,
    text: "ত্রাণের চাইল চুরি গেল, তখন এই পোলা কী করছে?",
    length: 3.55,
  },
  photos: {
    file: "poll-photos.mp3",
    shapes: "pollPhotos",
    name: NAMES.shanto,
    text: "এই ছবি তুলেছি। বস্তাগুলো আপনার ডিলারের হাতে।",
    length: 3.55,
  },
  thief: {
    file: "poll-thief.mp3",
    shapes: "pollThief",
    name: NAMES.goon1,
    text: "ছাদের টাকা সে নিজে খাইছে! পোস্টার দেখেন নাই?",
    length: 3.24,
  },
  receipts: {
    file: "poll-receipts.mp3",
    shapes: "pollReceipts",
    name: NAMES.shanto,
    text: "এই যে প্রতিটা রসিদ। মিথ্যা পোস্টার লাগিয়েছেন আপনি।",
    length: 3.63,
  },
  poor: {
    file: "poll-poor.mp3",
    shapes: "pollPoor",
    name: NAMES.goon1,
    text: "আমি গরিবের বন্ধু। কারও এক হাত জমিও নেই নাই!",
    length: 3.71,
  },
  deed: {
    file: "poll-deed.mp3",
    shapes: "pollDeed",
    name: NAMES.shanto,
    text: "রহিম চাচার এই দলিলটা তাহলে চিনতে পারছেন?",
    length: 3.55,
  },
  witness: {
    file: "poll-witness.mp3",
    shapes: "pollWitness",
    name: NAMES.goon2,
    text: "চান্দার টাকা আমি নিজে তোমার হাতে দিছি, মতি ভাই। আইজ আমি সাক্ষী!",
    length: 4.52,
  },
  price: {
    file: "poll-price.mp3",
    shapes: "pollPrice",
    name: NAMES.goon1,
    text: "কালু! নিমকহারাম। এই কথার দাম তুই পাবি।",
    length: 4.05,
  },
} satisfies Record<string, Line>;
