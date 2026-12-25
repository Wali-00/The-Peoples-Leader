import { useState } from "react";
import type { FittingVisit } from "../../game/FittingVisit";
import { useHero } from "../../game/heroStore";
import {
  type Outfit,
  type Slot,
  type Style,
  bangla,
  outfitPrice,
  sameOutfit,
} from "../../game/styles";

/** One shelf of a shop: things of one kind. */
export interface Shelf {
  name: string;
  slot: Slot;
  goods: Style<string>[];
}

interface Props {
  title: string;
  shelves: Shelf[];
  /** What the button says before he has chosen something. */
  ask: string;
  visit: FittingVisit;
}

/** The menu of a shop where Shanto tries things on before he pays. */
export function FittingMenu({ title, shelves, ask, visit }: Props) {
  const { money, wears, owned } = useHero();
  const [open, setOpen] = useState(0);
  const [trying, setTrying] = useState<Outfit>(wears);
  const price = outfitPrice(trying, owned);
  const same = sameOutfit(trying, wears);
  const { slot, goods } = shelves[open];

  const tryOn = (id: string) => {
    const next = { ...trying, [slot]: id };
    setTrying(next);
    visit.tryOn(next);
  };

  const label = ({ id, price: taka }: Style<string>) => {
    if (id === wears[slot]) return "পরে আছ";
    return owned.includes(`${slot}:${id}`) ? "তোমার আছে" : `৳ ${bangla(taka)}`;
  };

  const offer = () => {
    if (same) return ask;
    if (price > money) return "টাকা কম আছে";
    return price === 0 ? "এটাই পরো" : `কিনে নাও · ৳ ${bangla(price)}`;
  };

  return (
    <>
      <div
        className="turn-area"
        onPointerMove={(e) => {
          if (e.buttons & 1) visit.turnCamera(e.movementX * 0.007);
        }}
      />
      <aside className="shop-menu">
        <h2>{title}</h2>
        <div className="tabs">
          {shelves.map(({ name }, i) => (
            <button
              key={name}
              className={i === open ? "active" : ""}
              onClick={() => setOpen(i)}
            >
              {name}
            </button>
          ))}
        </div>
        <div className="styles">
          {goods.map((s) => (
            <button
              key={s.id}
              className={s.id === trying[slot] ? "style on" : "style"}
              onClick={() => tryOn(s.id)}
            >
              <b>{s.name}</b>
              <span>{label(s)}</span>
            </button>
          ))}
        </div>
        <button
          className="pay"
          disabled={same || price > money}
          onClick={() => visit.pay()}
        >
          {offer()}
        </button>
        <button className="stand-up" onClick={() => visit.leave()}>
          বেরিয়ে যাও
        </button>
        <p className="hint">মাউস চেপে টানলে শান্ত ঘুরে দাঁড়াবে</p>
      </aside>
    </>
  );
}
