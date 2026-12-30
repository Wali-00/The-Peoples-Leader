import { useEffect, useRef } from "react";
import type { Balance } from "../../game/ShopVisit";

/** How far he leans on the bridge of bamboo: at both ends of the bar he falls. */
export function BalanceMeter({ lean, leads }: Balance) {
  const mark = useRef<HTMLElement>(null);

  useEffect(() => {
    let request = 0;
    const draw = () => {
      request = requestAnimationFrame(draw);
      if (mark.current) mark.current.style.left = `${50 + lean.at * 50}%`;
    };
    draw();
    return () => cancelAnimationFrame(request);
  }, [lean]);

  return (
    <div className="nail-meter balance">
      <b>{leads ? "মেয়েটাকে নিয়ে ফিরে আসো" : "মেয়েটার কাছে যাও"}</b>
      <div className="nail-bar">
        <u ref={mark} />
      </div>
      <p>
        <span>A বামে</span>
        <span>D ডানে</span>
      </p>
    </div>
  );
}
