import { useEffect, useState } from "react";
import { useMissions } from "../../game/missionStore";
import { TEAM } from "../team";
import { useUi } from "../uiStore";
import { MenuButton } from "./MenuButton";

/** Seconds that each of these pages stays. */
const LONG = 6;
/** What became of ভালোপুর. */
const PAGES = [
  "জনতার নেতা মরে না।",
  "পরদিন গ্রামের মানুষ মিতুকে জীবিত খুঁজে পেল। তার সাক্ষ্য আর বাঁধের ফাইলে মতি সর্দার আর তার লোকদের বিচার হলো।",
  "স্কুলে রাজুর নামে একটা পাঠাগার হলো। নৌকা ঘাটের নাম এখন কালুর ঘাট।",
  "ভালোপুরের মানুষ থামেনি। শান্ত ঠিক সেটাই চেয়েছিল।",
];

/** After the last film: some words on a black picture, and the people who have made the game. */
export function EndingScreen() {
  const [page, setPage] = useState(0);
  const last = page >= PAGES.length;

  useEffect(() => {
    if (last) return;
    const next = setTimeout(() => setPage(page + 1), LONG * 1000);
    return () => clearTimeout(next);
  }, [page, last]);

  const toMenu = () => {
    useMissions.getState().forget();
    useUi.getState().goTo("menu");
  };

  return (
    <div className="ending">
      {last ? (
        <div className="ending-page stays">
          <h1>জনতার নেতা</h1>
          <h2>THE PEOPLE'S LEADER</h2>
          <p className="ending-team">{TEAM.join(" · ")}</p>
          <small>AOOP Project · United International University</small>
          <p>খেলার জন্য ধন্যবাদ</p>
          <MenuButton bn="মূল মেনু" en="Main menu" onClick={toMenu} />
        </div>
      ) : (
        <button key={page} className={page === 0 ? "ending-page first" : "ending-page"} onClick={() => setPage(page + 1)}>
          {PAGES[page]}
        </button>
      )}
    </div>
  );
}
