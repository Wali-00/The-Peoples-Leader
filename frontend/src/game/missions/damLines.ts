import { NAMES } from "../../cinematic/script";
import type { Line } from "./Film";

/** What is said in mission দ, নদীর বাঁধ. */
export const SAYS = {
  // at the dam
  crack: {
    file: "dam-crack.mp3",
    shapes: "damCrack",
    name: NAMES.farmer,
    text: "বাবা, বাঁধ ফাটছে! আইজ রাইতে উত্তর পাড়া ডুইবা যাইবো!",
    length: 3.87,
  },
  bags: {
    file: "dam-bags.mp3",
    shapes: "damBags",
    name: NAMES.shanto,
    text: "সবাই বালুর বস্তা আনেন! বাঁধ আমরা ভাঙতে দেব না!",
    length: 4.21,
  },
  // the big hole
  big: {
    file: "dam-big.mp3",
    shapes: "damBig",
    name: NAMES.goon6,
    text: "ভাই! এইখানে বড় ফাটল!",
    length: 2.69,
  },
  turn: {
    file: "dam-turn.mp3",
    shapes: "damTurn",
    name: NAMES.goon2,
    text: "সেইবার আপনি আমারে নদী থেইকা তুলছিলেন। আইজ আমার পালা!",
    length: 4.44,
  },
  hold: {
    file: "dam-hold.mp3",
    shapes: "damHold",
    name: NAMES.shanto,
    text: "কালু! শক্ত করে ধর, আমি আছি!",
    length: 3.16,
  },
  held: {
    file: "dam-held.mp3",
    shapes: "damHeld",
    name: NAMES.farmer,
    text: "পানি থামছে! বাঁধ টিকা গেছে!",
    length: 3.08,
  },
  // in the evening, at the fire
  brother: {
    file: "dam-brother.mp3",
    shapes: "damBrother",
    name: NAMES.goon2,
    text: "আপনে আমার নেতা না, আপনে আমার ভাই।",
    length: 3.24,
  },
  vote: {
    file: "dam-vote.mp3",
    shapes: "damVote",
    name: NAMES.mitu,
    text: "গ্রামের সবাই চায়, এবার তুমি এমপি ভোটে দাঁড়াও।",
    length: 4.05,
  },
  fight: {
    file: "dam-fight.mp3",
    shapes: "damFight",
    name: NAMES.shanto,
    text: "তাহলে লড়ব। শেষ পর্যন্ত লড়ব।",
    length: 3.24,
  },
} satisfies Record<string, Line>;
