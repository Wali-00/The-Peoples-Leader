import { useEffect, useState } from "react";
import { AudioManager } from "../../audio/AudioManager";
import { SONG } from "../../audio/Song";
import { useMissions } from "../../game/missionStore";
import { SONG_CREDIT, TEAM } from "../team";
import { useUi } from "../uiStore";
import { MenuButton } from "./MenuButton";

const PICTURES = `${import.meta.env.BASE_URL}images/ending/`;
/** Seconds that each of these pages stays, as in menu.css. */
const LONG = 7.6;
const MIX = { voice: 0.5, music: 0.36 };

/** One page: the words, and the poster that comes from the front and settles beside them. */
interface Page {
  words: string;
  picture: string;
  name: string;
  under: string;
}

/** What became of ভালোপুর. */
const PAGES: Page[] = [
  { words: "জনতার নেতা মরে না।", picture: "shanto", name: "শান্ত", under: "জনতার নেতা" },
  {
    words: "শান্তর পাঠানো প্রমাণ আর মিতুর সাক্ষ্যে মতি সর্দার আর তার লোকদের বিচার হলো।",
    picture: "mitu",
    name: "মিতু",
    under: "সত্যের সাক্ষী",
  },
  { words: "স্কুলে রাজুর নামে একটা পাঠাগার হলো।", picture: "raju", name: "রাজু", under: "রাজু স্মৃতি পাঠাগার" },
  { words: "নৌকা ঘাটের নাম এখন কালুর ঘাট।", picture: "kalu", name: "কালু", under: "কালুর ঘাট" },
  { words: "ভালোপুরের মানুষ থামেনি। শান্ত ঠিক সেটাই চেয়েছিল।", picture: "village", name: "ভালোপুর", under: "আমরা থামব না" },
];

/** After the last film: posters and some words on a black picture, and the people who have made the game. */
export function EndingScreen() {
  const [page, setPage] = useState(0);
  const last = page >= PAGES.length;

  useEffect(() => {
    // every picture is there before its page begins
    for (const { picture } of PAGES) new Image().src = `${PICTURES}${picture}.webp`;
    const { song } = AudioManager.get();
    // it simply goes on from the film; in a saved game it has to begin
    if (!song.plays) song.jump(SONG.heart, 1.2);
    song.mix(MIX, 1);
  }, []);

  useEffect(() => {
    if (last) return;
    const next = setTimeout(() => setPage(page + 1), LONG * 1000);
    return () => clearTimeout(next);
  }, [page, last]);

  const toMenu = () => {
    AudioManager.get().stopSong();
    useMissions.getState().forget();
    useUi.getState().goTo("menu");
  };

  if (last)
    return (
      <div className="ending">
        <div className="ending-team-page">
          <h1>জনতার নেতা</h1>
          <h2>THE PEOPLE'S LEADER</h2>
          <p className="ending-team">{TEAM.join(" · ")}</p>
          <small>AOOP Project · United International University</small>
          <small>{SONG_CREDIT}</small>
          <p>খেলার জন্য ধন্যবাদ</p>
          <MenuButton bn="মূল মেনু" en="Main menu" onClick={toMenu} />
        </div>
      </div>
    );

  const { words, picture, name, under } = PAGES[page];
  return (
    <div className="ending">
      <button
        key={page}
        className={page % 2 ? "ending-page turned" : "ending-page"}
        onClick={() => setPage(page + 1)}
      >
        <figure className="ending-poster">
          <img src={`${PICTURES}${picture}.webp`} alt="" />
          <figcaption>
            <b>{name}</b>
            <span>{under}</span>
          </figcaption>
        </figure>
        <p className={page === 0 ? "ending-words first" : "ending-words"}>{words}</p>
      </button>
    </div>
  );
}
