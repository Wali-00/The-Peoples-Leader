import { useState } from "react";
import { LOOKOUTS, SPOTS, SUSPECTS, SUSPECT_NAMES, type Trap, assign } from "../../game/missions/trap";

/** Three men, three places: each of them has to hear of another one. */
export function TrapMenu({ first, onLay }: { first: Trap; onLay: (trap: Trap) => void }) {
  const [trap, setTrap] = useState(first);
  return (
    <aside className="budget trap">
      <header>
        <h2>কাকে কোন জায়গা বলবে?</h2>
        <p>মনে রেখো কাকে কী বলছ, রাতে কাজে লাগবে</p>
      </header>
      {SUSPECTS.map((who) => (
        <section key={who}>
          <h3>{SUSPECT_NAMES[who]}</h3>
          <div>
            {SPOTS.map((spot) => (
              <button
                key={spot}
                className={trap[who] === spot ? "chosen" : ""}
                onClick={() => setTrap(assign(trap, who, spot))}
              >
                <b>{LOOKOUTS[spot].name}</b>
              </button>
            ))}
          </div>
        </section>
      ))}
      <footer>
        <button className="buy" onClick={() => onLay(trap)}>
          ফাঁদ পাতো
        </button>
      </footer>
    </aside>
  );
}
