import { FUND, type Offer } from "../../game/missions/choice";
import { bangla } from "../../game/styles";

/** The money is enough for one thing only: Shanto has to choose what is built. */
export function WorkMenu({ offers, onChoose }: { offers: Offer[]; onChoose: (i: number) => void }) {
  return (
    <aside className="works">
      <h2>রাস্তা না সেতু?</h2>
      <p>
        এ বছরের টাকা <b>৳ {bangla(FUND)} লাখ</b>। একটাই কাজ হবে।
      </p>
      <div>
        {offers.map(({ work, name, price, helps, waits, word }, i) => (
          <button key={work} onClick={() => onChoose(i)}>
            <b>{name}</b>
            <span>৳ {bangla(price)} লাখ</span>
            <small className="helps">{helps}</small>
            <small className="waits">{waits}</small>
            {word && <em>{word}</em>}
          </button>
        ))}
      </div>
    </aside>
  );
}
