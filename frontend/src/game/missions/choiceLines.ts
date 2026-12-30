import { NAMES } from "../../cinematic/script";
import type { Line } from "./Film";

/** What is said in mission ত, রাস্তা না সেতু. */
export const SAYS = {
  // in the office of the Union Parishad
  budget: {
    file: "choice-budget.mp3",
    shapes: "choiceBudget",
    name: NAMES.secretary,
    text: "এ বছরের টাকায় একটাই কাজ হবে, চেয়ারম্যান সাহেব। রাস্তা, নইলে সেতু।",
    length: 5.72,
  },
  see: {
    file: "choice-see.mp3",
    shapes: "choiceSee",
    name: NAMES.shanto,
    text: "আগে নিজের চোখে দেখব।",
    length: 1.96,
  },
  // at the bamboo bridge
  stuck: {
    file: "choice-stuck.mp3",
    shapes: "choiceStuck",
    name: NAMES.mother,
    text: "বাবা শান্ত! মাইয়াডা সাঁকোর মাঝখানে আটকাইয়া গেছে!",
    length: 3.87,
  },
  sako: {
    file: "choice-sako.mp3",
    shapes: "choiceSako",
    name: NAMES.mother,
    text: "রোজ ডর লাগে, বাবা। একটা শক্ত সেতু যদি হইত!",
    length: 4.28,
  },
  // the van in the mud
  van: {
    file: "choice-van.mp3",
    shapes: "choiceVan",
    name: NAMES.farmer,
    text: "ধান লইয়া ভ্যানটা কাদায় আটকাইছে, বাবা। একটু ঠেলা দেও!",
    length: 3.71,
  },
  joke: {
    file: "choice-joke.mp3",
    shapes: "choiceJoke",
    name: NAMES.goon2,
    text: "চেয়ারম্যান হইয়াও কাদায় নামলা, ভাই!",
    length: 3.97,
  },
  paved: {
    file: "choice-paved.mp3",
    shapes: "choicePaved",
    name: NAMES.farmer,
    text: "রাস্তাডা পাকা হইলে ধান আর পচত না।",
    length: 2.59,
  },
  // what he decides, and what those say who have to wait
  bridge: {
    file: "choice-bridge.mp3",
    shapes: "choiceBridge",
    name: NAMES.shanto,
    text: "আগে সেতু হবে। বাচ্চাদের জীবন সবার আগে।",
    length: 3.55,
  },
  road: {
    file: "choice-road.mp3",
    shapes: "choiceRoad",
    name: NAMES.shanto,
    text: "আগে রাস্তা হবে। ধান বাজারে গেলে সবার ঘরে ভাত।",
    length: 4.05,
  },
  later: {
    file: "choice-later.mp3",
    shapes: "choiceLater",
    name: NAMES.farmer,
    text: "ঠিক আছে, বাবা। রাস্তা পরের বছর।",
    length: 2.69,
  },
  wait: {
    file: "choice-wait.mp3",
    shapes: "choiceWait",
    name: NAMES.mother,
    text: "আইচ্ছা, বাবা। সেতুর কথা ভুইলো না।",
    length: 3.08,
  },
} satisfies Record<string, Line>;
