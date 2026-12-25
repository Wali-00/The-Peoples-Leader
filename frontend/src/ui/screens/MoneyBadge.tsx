import { useEffect, useRef, useState } from "react";
import { useHero } from "../../game/heroStore";
import { bangla } from "../../game/styles";

/** Shanto's money, at the top of the screen. It counts down when he pays. */
export function MoneyBadge() {
  const money = useHero((s) => s.money);
  const [shown, setShown] = useState(money);
  const from = useRef(money);

  useEffect(() => {
    const start = performance.now();
    const before = from.current;
    let request = 0;
    const tick = (now: number) => {
      const k = Math.min(1, Math.max(0, (now - start) / 700));
      from.current = Math.round(before + (money - before) * k);
      setShown(from.current);
      if (k < 1) request = requestAnimationFrame(tick);
    };
    request = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(request);
  }, [money]);

  return (
    <div className={shown === money ? "money" : "money changing"}>
      <span>৳</span> {bangla(shown)}
    </div>
  );
}
