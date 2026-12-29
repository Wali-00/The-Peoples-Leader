import type { Sneak } from "../../game/ShopVisit";

/** Beyond this the man with the torch is nearly sure. */
const NEARLY = 5;

/** Whether the man with the torch notices him, and how much Shanto has seen already. */
export function SneakMeter({ notices, seen }: Sneak) {
  const danger = notices >= NEARLY;
  return (
    <div className={danger ? "chase-meter sneak danger" : "chase-meter sneak"}>
      <b>{notices > 0 ? "সে টের পাচ্ছে, সরে যাও!" : "সে তোমাকে দেখেনি"}</b>
      <div className="load-bar notices">
        <i style={{ width: `${notices * 10}%` }} />
      </div>
      <div className="chase-ends">
        <span>লোকটাকে চেনা</span>
      </div>
      <div className="load-bar">
        <i style={{ width: `${seen * 10}%` }} />
      </div>
    </div>
  );
}
