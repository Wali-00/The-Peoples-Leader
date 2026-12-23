import { useEffect, useState } from "react";
import { Preloader } from "../../engine/Preloader";
import type { CharacterId } from "../../engine/AssetLoader";
import { AudioManager } from "../../audio/AudioManager";
import { useUi } from "../uiStore";

const FILES = [
  "images/sangshad.jpg",
  "audio/music/intro-dark.mp3",
  "models/animations/idle.json",
  "models/animations/walk.json",
  "models/animations/run.json",
  "models/animations/jump.json",
  // The village
  ...[
    "dirt",
    "dirt_n",
    "field",
    "field_n",
    "grass",
    "rice",
    "tuft",
    "frond",
    "banana",
    "trees",
    "puff",
  ].map((n) => `textures/village/${n}.webp`),
  // Part 4: fight
  ...[
    "fight_idle",
    "jab",
    "cross",
    "hook",
    "kick",
    "block",
    "hit_head",
    "hit_stomach",
    "knockdown",
    "getup",
  ].map((n) => `models/animations/${n}.json`),
  ...["punch", "kick", "block", "fall"].map((n) => `audio/sfx/${n}.mp3`),
];

const CHARACTERS: CharacterId[] = [
  "shanto",
  "farmer",
  "goon1",
  "goon2",
  "goon3",
  "goon4",
  "goon5",
  "goon6",
];

const TIPS = [
  "সত্যের পথে একা হাঁটলেও, শেষে মানুষ পাশে আসে।",
  "প্রতিটি সিদ্ধান্ত জনগণের আস্থা বদলে দেয়।",
  "Esc চাপলে খেলা থামবে, সেখান থেকে সেভ করা যাবে।",
];

export function LoadingScreen() {
  const goTo = useUi((s) => s.goTo);
  const [progress, setProgress] = useState(0);
  const [ready, setReady] = useState(false);
  const [tip] = useState(() => TIPS[Math.floor(Math.random() * TIPS.length)]);

  useEffect(() => {
    new Preloader(FILES, CHARACTERS)
      .run(setProgress)
      .then(() => setReady(true));
  }, []);

  // The first click also unlocks sound in the browser, so the menu music can start.
  const enter = () => {
    if (!ready) return;
    AudioManager.get().click();
    goTo("menu");
  };

  useEffect(() => {
    if (!ready) return;
    const onKey = () => enter();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <div className="loading" onClick={enter}>
      <div className="loading-title">জনতার নেতা</div>
      <div className="loading-sub">THE PEOPLE'S LEADER</div>
      <div className="loading-bar">
        <div
          className="loading-fill"
          style={{ width: `${Math.round(progress * 100)}%` }}
        />
      </div>
      <div className="loading-text">
        {ready
          ? "শুরু করতে ক্লিক করুন বা যেকোনো কী চাপুন"
          : `লোড হচ্ছে... ${Math.round(progress * 100)}%`}
      </div>
      <div className="loading-tip">{tip}</div>
    </div>
  );
}
