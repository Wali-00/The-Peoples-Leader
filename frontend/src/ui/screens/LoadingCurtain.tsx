import { useState } from "react";
import { bangla } from "../../game/styles";

const TIPS = [
  "সত্যের পথে একা হাঁটলেও, শেষে মানুষ পাশে আসে।",
  "প্রতিটি সিদ্ধান্ত জনগণের আস্থা বদলে দেয়।",
  "M চাপলে পুরো গ্রামের ম্যাপ খোলে, সেখান থেকে রাস্তা বেছে নাও।",
  "রাস্তায় নামার আগে গাড়ি দেখে নাও।",
  "লাল চিহ্নের কাছে গেলে নতুন কাজ শুরু হয়।",
];

interface Props {
  /** A picture in public/images. */
  picture: string;
  title: string;
  /** What is happening, e.g. "গ্রাম তৈরি হচ্ছে". */
  text: string;
  /** From 0 to 1. */
  progress: number;
  done: boolean;
}

/** Covers the screen while a new part of the game loads, and shows how far it is. */
export function LoadingCurtain({ picture, title, text, progress, done }: Props) {
  const [tip] = useState(() => TIPS[Math.floor(Math.random() * TIPS.length)]);
  const url = `${import.meta.env.BASE_URL}images/${picture}`;
  return (
    <div className={done ? "curtain open" : "curtain"}>
      <div className="curtain-picture" style={{ backgroundImage: `url(${url})` }} />
      <div className="curtain-words">
        <h1>{title}</h1>
        <p>
          <span>{text}</span>
          <b>{bangla(Math.round(progress * 100))}%</b>
        </p>
        <div className="curtain-bar">
          <div style={{ transform: `scaleX(${progress})` }} />
        </div>
        <i>{tip}</i>
      </div>
    </div>
  );
}
