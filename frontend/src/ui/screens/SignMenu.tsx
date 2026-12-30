import { useState } from "react";
import { SIGNS, SLOGANS } from "../../game/missions/peace";
import { bangla } from "../../game/styles";

/** Six sentences, and room for three of them on the placards. */
export function SignMenu({ first, onPaint }: { first: number[]; onPaint: (signs: number[]) => void }) {
  const [signs, setSigns] = useState(first);
  const toggle = (i: number) => setSigns(signs.includes(i) ? signs.filter((one) => one !== i) : [...signs, i]);
  return (
    <aside className="budget signs">
      <header>
        <h2>প্ল্যাকার্ডে কী লিখবে?</h2>
        <p>
          {bangla(signs.length)}/{bangla(SIGNS)}টা বেছেছ
        </p>
      </header>
      <section>
        <div>
          {SLOGANS.map(({ text }, i) => (
            <button
              key={text}
              className={signs.includes(i) ? "chosen" : ""}
              disabled={!signs.includes(i) && signs.length === SIGNS}
              onClick={() => toggle(i)}
            >
              <b>{text}</b>
            </button>
          ))}
        </div>
      </section>
      <footer>
        <p>রাগের কথা লিখলে মিছিলের লোকও তাড়াতাড়ি রেগে যাবে</p>
        <button className="buy" disabled={signs.length !== SIGNS} onClick={() => onPaint(signs)}>
          লিখে ফেলো
        </button>
      </footer>
    </aside>
  );
}
