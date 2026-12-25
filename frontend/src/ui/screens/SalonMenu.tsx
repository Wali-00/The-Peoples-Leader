import { useState } from "react";
import type { SalonVisit } from "../../game/SalonVisit";
import { useHero } from "../../game/heroStore";
import {
  BEARDS,
  HAIRS,
  type Look,
  type Style,
  bangla,
  priceOf,
} from "../../game/styles";

/** The barber's list: try a hair style or a beard on, then pay. */
export function SalonMenu({ visit }: { visit: SalonVisit }) {
  const { money, look } = useHero();
  const [tab, setTab] = useState<"hair" | "beard">("hair");
  const [trying, setTrying] = useState<Look>(look);
  const price = priceOf(look, trying);

  const tryOn = (next: Look) => {
    setTrying(next);
    visit.tryOn(next);
  };

  const list = <Id extends string>(
    styles: Style<Id>[],
    now: string,
    chosen: string,
    choose: (id: Id) => void,
  ) =>
    styles.map((s) => (
      <button
        key={s.id}
        className={s.id === chosen ? "style on" : "style"}
        onClick={() => choose(s.id)}
      >
        <b>{s.name}</b>
        <span>{s.id === now ? "এখন আছে" : `৳ ${bangla(s.price)}`}</span>
      </button>
    ));

  return (
    <>
      <div
        className="turn-area"
        onPointerMove={(e) => {
          if (e.buttons & 1) visit.turnCamera(e.movementX * 0.007);
        }}
      />
      <aside className="shop-menu">
        <h2>ভালো মানুষের হেয়ার কাটিং</h2>
        <div className="tabs">
          <button
            className={tab === "hair" ? "active" : ""}
            onClick={() => setTab("hair")}
          >
            চুল
          </button>
          <button
            className={tab === "beard" ? "active" : ""}
            onClick={() => setTab("beard")}
          >
            দাড়ি
          </button>
        </div>
        <div className="styles">
          {tab === "hair"
            ? list(HAIRS, look.hair, trying.hair, (hair) =>
                tryOn({ ...trying, hair }),
              )
            : list(BEARDS, look.beard, trying.beard, (beard) =>
                tryOn({ ...trying, beard }),
              )}
        </div>
        <button
          className="pay"
          disabled={price === 0 || price > money}
          onClick={() => visit.pay()}
        >
          {price === 0
            ? "একটা স্টাইল বেছে নাও"
            : price > money
              ? "টাকা কম আছে"
              : `কাটাও · ৳ ${bangla(price)}`}
        </button>
        <button className="stand-up" onClick={() => visit.leave()}>
          উঠে পড়ো
        </button>
        <p className="hint">মাউস চেপে টানলে চারপাশ থেকে দেখা যাবে</p>
      </aside>
    </>
  );
}
