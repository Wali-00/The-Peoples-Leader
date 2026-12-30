import { useEffect, useState } from "react";
import type { Share } from "../../game/missions/vote";
import { bangla } from "../../game/styles";
import { SymbolIcon } from "./SymbolIcon";

/** Seconds in which all votes are counted. */
const COUNTS = 4.2;

/** The votes of all candidates; they are counted while one looks on. */
export function TallyPanel({ shares }: { shares: Share[] }) {
  const [part, setPart] = useState(0);
  useEffect(() => {
    const begin = performance.now();
    let frame = 0;
    const count = (now: number) => {
      const t = Math.min(1, (now - begin) / 1000 / COUNTS);
      setPart(1 - (1 - t) ** 2);
      if (t < 1) frame = requestAnimationFrame(count);
    };
    frame = requestAnimationFrame(count);
    return () => cancelAnimationFrame(frame);
  }, []);
  const all = shares.reduce((sum, { votes }) => sum + votes, 0);
  return (
    <aside className="tally">
      <h2>ভোটের ফলাফল</h2>
      {shares.map(({ name, symbol, votes }) => (
        <div key={name}>
          <SymbolIcon symbol={symbol} />
          <b>{name}</b>
          <div className="load-bar">
            <i style={{ width: `${(votes / all) * part * 100}%` }} />
          </div>
          <span>{bangla(Math.round(votes * part))}</span>
        </div>
      ))}
    </aside>
  );
}
