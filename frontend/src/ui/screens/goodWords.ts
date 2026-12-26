import { useEffect, useState } from "react";

/** Good thoughts to read while the game loads. */
const WORDS = [
  "সত্যের পথে একা হাঁটলেও, শেষে মানুষ পাশে আসে।",
  "মানুষের ভালোবাসাই একজন নেতার সবচেয়ে বড় শক্তি।",
  "ছোট একটা ভালো কাজও একটা গ্রাম বদলে দিতে পারে।",
  "সৎ মানুষ হারে না, সে হয় জেতে, নয় শেখে।",
  "যে সবার কথা শোনে, সবাই তার কথা শোনে।",
  "অন্ধকার যত গভীর হোক, ভোর আসবেই।",
  "সাহস মানে ভয় না পাওয়া নয়, ভয় পেয়েও এগিয়ে যাওয়া।",
  "একসাথে থাকলে কোনো কাজই কঠিন না।",
  "ক্ষমতা নয়, সেবাই নেতার আসল পরিচয়।",
  "আজকের একটা ভালো সিদ্ধান্ত কালকের সুন্দর গ্রাম।",
  "বিশ্বাস অর্জন করতে সময় লাগে, তাই প্রতিদিন সৎ থাকো।",
  "স্বপ্ন বড় হলে পথও একদিন তৈরি হয়ে যায়।",
];

/** Milliseconds that each one stays: long enough to read it twice. */
const STAY = 6000;

/** A good thought; while the player has to wait long, another one follows. */
export function useGoodWord(): string {
  const [at, setAt] = useState(() => Math.floor(Math.random() * WORDS.length));
  useEffect(() => {
    const timer = setInterval(() => setAt((i) => (i + 1) % WORDS.length), STAY);
    return () => clearInterval(timer);
  }, []);
  return WORDS[at];
}
