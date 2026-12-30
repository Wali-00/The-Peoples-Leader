import { useState } from "react";
import { AudioManager } from "../../audio/AudioManager";
import type { ElectionSymbol } from "../../game/missions/nomination";
import { candidates } from "../../game/missions/vote";
import { SymbolIcon } from "./SymbolIcon";

/** The ballot: one stamp beside one symbol, then it is folded. */
export function BallotPaper({ symbol, onVote }: { symbol: ElectionSymbol; onVote: (i: number) => void }) {
  const [stamped, setStamped] = useState<number | null>(null);
  const stamp = (i: number) => {
    if (stamped !== null) return;
    setStamped(i);
    AudioManager.get().playEffect("press.mp3", 0.35);
  };
  return (
    <aside className="form-paper ballot-paper">
      <header>
        <small>ভালোপুর ইউনিয়ন পরিষদ নির্বাচন</small>
        <h2>ব্যালট পেপার</h2>
      </header>
      <p>যাকে ভোট দেবে, তার মার্কার পাশে সিল মারো</p>
      {candidates(symbol).map((one, i) => (
        <button key={one.name} disabled={stamped !== null} onClick={() => stamp(i)}>
          <b>{one.name}</b>
          <SymbolIcon symbol={one.symbol} />
          <span>{stamped === i && <i className="ballot-stamp">✗</i>}</span>
        </button>
      ))}
      <button className="ballot-fold" disabled={stamped === null} onClick={() => onVote(stamped!)}>
        ব্যালট ভাঁজ করো
      </button>
    </aside>
  );
}
