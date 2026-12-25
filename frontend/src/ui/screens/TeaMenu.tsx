import type { TeaVisit } from "../../game/TeaVisit";
import { FOODS } from "../../game/foods";
import { useHero } from "../../game/heroStore";
import { bangla } from "../../game/styles";

/** What the tea stall sells: a click buys it. */
export function TeaMenu({ visit }: { visit: TeaVisit }) {
  const money = useHero((s) => s.money);
  return (
    <>
      <div
        className="turn-area"
        onPointerMove={(e) => {
          if (e.buttons & 1) visit.turnCamera(e.movementX * 0.006);
        }}
      />
      <aside className="shop-menu">
        <h2>মায়ের দোয়া চা ঘর</h2>
        <div className="styles">
          {FOODS.map(({ id, name, price }) => (
            <button
              key={id}
              className="style"
              disabled={price > money}
              onClick={() => visit.order(id)}
            >
              <b>{name}</b>
              <span>৳ {bangla(price)}</span>
            </button>
          ))}
        </div>
        <button className="stand-up" onClick={() => visit.leave()}>
          উঠে যাও
        </button>
        <p className="hint">যেটা খাবে সেটাতে ক্লিক করো</p>
      </aside>
    </>
  );
}
