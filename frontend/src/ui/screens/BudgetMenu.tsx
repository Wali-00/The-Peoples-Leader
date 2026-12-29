import { useState } from "react";
import { FIRST, PARTS, type Purchase, priceOf, strengthOf } from "../../game/missions/roofWork";
import { bangla } from "../../game/styles";

/** So strong a roof can be at most. */
const MOST = 4;

/** What the roof needs, and the money of the village: Shanto has to choose what is worth it. */
export function BudgetMenu({ money, onBuy }: { money: number; onBuy: (bought: Purchase) => void }) {
  const [bought, setBought] = useState<Purchase>(FIRST);
  const price = priceOf(bought);
  const left = money - price;
  const strong = strengthOf(bought);
  return (
    <aside className="budget">
      <header>
        <h2>ছাদের হিসাব</h2>
        <p>
          গ্রামের টাকা <b>৳ {bangla(money)}</b>
        </p>
      </header>
      {PARTS.map(({ id, name, goods }) => (
        <section key={id}>
          <h3>{name}</h3>
          <div>
            {goods.map((one, i) => (
              <button
                key={one.name}
                className={bought[id] === i ? "chosen" : ""}
                disabled={bought[id] !== i && priceOf({ ...bought, [id]: i }) > money}
                onClick={() => setBought({ ...bought, [id]: i })}
              >
                <b>{one.name}</b>
                <small>{one.about}</small>
                <span>৳ {bangla(one.price)}</span>
              </button>
            ))}
          </div>
        </section>
      ))}
      <footer>
        <p>
          ছাদ কত শক্ত হবে
          <span className="strong">
            {Array.from({ length: MOST }, (_, i) => (
              <i key={i} className={i < strong ? "on" : ""} />
            ))}
          </span>
        </p>
        <p>
          খরচ <b>৳ {bangla(price)}</b> বাকি <b>৳ {bangla(left)}</b>
        </p>
        <button className="buy" onClick={() => onBuy(bought)}>
          কিনে নাও
        </button>
      </footer>
    </aside>
  );
}
