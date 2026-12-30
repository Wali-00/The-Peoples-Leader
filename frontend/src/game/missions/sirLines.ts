import { NAMES } from "../../cinematic/script";
import type { Line } from "./Film";

/** What is said in mission ড, স্যারের ডাক. */
export const SAYS = {
  // at the bed of the professor
  called: {
    file: "sir-called.mp3",
    shapes: "sirCalled",
    name: NAMES.jakir,
    text: "শান্ত... এসেছ? জামিন পেয়েই তোমার গ্রামে চলে এলাম।",
    length: 4.83,
  },
  ill: {
    file: "sir-ill.mp3",
    shapes: "sirIll",
    name: NAMES.shanto,
    text: "স্যার! আপনার এই অবস্থা!",
    length: 2.43,
  },
  stand: {
    file: "sir-stand.mp3",
    shapes: "sirStand",
    name: NAMES.jakir,
    text: "আমার সময় কম। আজ চারটার মধ্যে চেয়ারম্যান পদের ফরম জমা দিতে হবে। তুমি দাঁড়াবে?",
    length: 5.96,
  },
  again: {
    file: "sir-again.mp3",
    shapes: "sirAgain",
    name: NAMES.jakir,
    text: "না। রাগ বা ভক্তি দিয়ে গ্রাম চলে না। আবার ভাবো।",
    length: 5.15,
  },
  rights: {
    file: "sir-rights.mp3",
    shapes: "sirRights",
    name: NAMES.shanto,
    text: "মানুষের হক মানুষের হাতে ফিরিয়ে দিতে চাই, স্যার।",
    length: 3.97,
  },
  pen: {
    file: "sir-pen.mp3",
    shapes: "sirPen",
    name: NAMES.jakir,
    text: "এইটাই শুনতে চেয়েছিলাম। আমার কলমটা নাও, এটা দিয়েই সই করবে।",
    length: 4.83,
  },
  // two marks on the form, and the money
  thumb: {
    file: "sir-thumb.mp3",
    shapes: "sirThumb",
    name: NAMES.farmer,
    text: "প্রস্তাবক? আমি তো লিখতে জানি না বাবা। টিপসই চলব?",
    length: 4.13,
  },
  grandson: {
    file: "sir-grandson.mp3",
    shapes: "sirGrandson",
    name: NAMES.granny,
    text: "আমার নাতির জন্য আমিই সমর্থক। দে, টিপ দেই।",
    length: 4.21,
  },
  deposit: {
    file: "sir-deposit.mp3",
    shapes: "sirDeposit",
    name: NAMES.goon2,
    text: "ভাই, জামানতের টাকা। আমি আর রাজু মিলে জমাইছি।",
    length: 4.75,
  },
  earned: {
    file: "sir-earned.mp3",
    shapes: "sirEarned",
    name: NAMES.goon6,
    text: "আগে মানুষের টাকা কাইড়া নিতাম। আজ প্রথম নিজের কামাই দিলাম।",
    length: 5.49,
  },
  // in the office of the Union Parishad
  symbol: {
    file: "sir-symbol.mp3",
    shapes: "sirSymbol",
    name: NAMES.secretary,
    text: "চারটা বাজতে চলল! কাগজ তো ঠিক আছে। মার্কা কোনটা নেবেন?",
    length: 4.36,
  },
  seat: {
    file: "sir-seat.mp3",
    shapes: "sirSeat",
    name: NAMES.goon1,
    text: "এই চেয়ারে আমি বসুম। ভোটের দিন দেখা হইব, শান্ত।",
    length: 4.83,
  },
  people: {
    file: "sir-people.mp3",
    shapes: "sirPeople",
    name: NAMES.shanto,
    text: "চেয়ার মানুষের। তারা যাকে দেবে, সে-ই বসবে।",
    length: 3.87,
  },
} satisfies Record<string, Line>;
