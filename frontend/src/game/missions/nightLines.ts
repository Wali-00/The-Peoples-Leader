import { NAMES } from "../../cinematic/script";
import type { Line } from "./Film";

/** What is said in mission ঘ, নেশার আসর. */
export const SAYS = {
  // by day, at Mitu's house
  ready: {
    file: "night-ready.mp3",
    shapes: "nightReady",
    name: NAMES.shanto,
    text: "মিতু, আজ রাতে একটা কাজে যেতে হবে। তুমি ক্যামেরা নিয়ে রেডি থেকো।",
    length: 4.57,
  },
  what: {
    file: "night-what.mp3",
    shapes: "nightWhat",
    name: NAMES.mitu,
    text: "রাতে? কী কাজ, শান্ত?",
    length: 2.95,
  },
  den: {
    file: "night-den.mp3",
    shapes: "nightDen",
    name: NAMES.shanto,
    text: "স্কুলের পিছনে রোজ রাতে নেশার আসর বসে। আজ সেটা বন্ধ করব।",
    length: 5.2,
  },
  okay: {
    file: "night-okay.mp3",
    shapes: "nightOkay",
    name: NAMES.mitu,
    text: "ঠিক আছে শান্ত। আমি ক্যামেরা নিয়ে তৈরি থাকব।",
    length: 3.16,
  },
  // at night he comes with his bicycle
  come: {
    file: "night-come.mp3",
    shapes: "nightCome",
    name: NAMES.mitu,
    text: "চলো শান্ত, আমি রেডি।",
    length: 2.09,
  },
  // behind the school
  there: {
    file: "night-there.mp3",
    shapes: "nightThere",
    name: NAMES.mitu,
    text: "ওই যে শান্ত, আগুনের পাশে চারজন বসে আছে।",
    length: 3.94,
  },
  film: {
    file: "night-film.mp3",
    shapes: "nightFilm",
    name: NAMES.shanto,
    text: "তুমি এখানে দাঁড়িয়ে ভিডিও করো। আমি যাচ্ছি।",
    length: 2.85,
  },
  who: {
    file: "night-who.mp3",
    shapes: "nightWho",
    name: NAMES.goon6,
    text: "এই কে রে? এত রাতে এখানে কী চাস?",
    length: 2.66,
  },
  stop: {
    file: "night-stop.mp3",
    shapes: "nightStop",
    name: NAMES.shanto,
    text: "স্কুলের পিছনে বসে নেশা করছিস! ওঠ, এই আসর এখনই বন্ধ কর।",
    length: 4.47,
  },
  teach: {
    file: "night-teach.mp3",
    shapes: "nightTeach",
    name: NAMES.goon6,
    text: "বন্ধ করব? ধর ওকে! আজ ওকে শিক্ষা দেব।",
    length: 3.55,
  },
  // during the fight
  careful: {
    file: "night-careful.mp3",
    shapes: "nightCareful",
    name: NAMES.mitu,
    text: "শান্ত, সাবধানে!",
    length: 2.19,
  },
  behind: {
    file: "night-behind.mp3",
    shapes: "nightBehind",
    name: NAMES.mitu,
    text: "শান্ত, তোমার পিছনে!",
    length: 2.35,
  },
  // after it
  never: {
    file: "night-never.mp3",
    shapes: "nightNever",
    name: NAMES.shanto,
    text: "আজ থেকে ভালোপুর গ্রামে কোনো নেশার আসর বসবে না!",
    length: 3.34,
  },
  sorry: {
    file: "night-sorry.mp3",
    shapes: "nightSorry",
    name: NAMES.goon6,
    text: "ভাই, আমরা আর কখনো নেশা করব না।",
    length: 3.5,
  },
  mercy: {
    file: "night-mercy.mp3",
    shapes: "nightMercy",
    name: NAMES.goon3,
    text: "মাফ করে দেন ভাই, আর কখনো করব না।",
    length: 3.32,
  },
  hurt: {
    file: "night-hurt.mp3",
    shapes: "nightHurt",
    name: NAMES.mitu,
    text: "সব ভিডিও হয়ে গেছে, শান্ত। তোমার লাগেনি তো?",
    length: 4.28,
  },
  fine: {
    file: "night-fine.mp3",
    shapes: "nightFine",
    name: NAMES.shanto,
    text: "আমি ঠিক আছি। চলো, তোমাকে বাসায় দিয়ে আসি।",
    length: 3.5,
  },
  // at Mitu's house again
  night: {
    file: "night-night.mp3",
    shapes: "nightNight",
    name: NAMES.mitu,
    text: "সাবধানে বাড়ি যেও, শান্ত। শুভ রাত্রি।",
    length: 3.79,
  },
} satisfies Record<string, Line>;
