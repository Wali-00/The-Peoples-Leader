import { useEffect, useRef } from "react";
import type { Nailing } from "../../game/ShopVisit";
import { PUSHES } from "../../game/missions/choice";
import { bangla } from "../../game/styles";
import { ROWS, SHEETS } from "../../world/props/RoofGround";

const TITLES: Record<Nailing["part"], string> = {
  sheet: "টিনটা জায়গামতো বসাও",
  nail: "পেরেক মারো",
  push: "একসাথে ঠেলা দাও",
};

const percent = (part: number) => `${part * 100}%`;

/** The needle runs from side to side; in the green part a blow hits the nail, or the sheet lies right. */
export function NailMeter({ part, needle, green, sheets, nails, bent }: Nailing) {
  const mark = useRef<HTMLElement>(null);

  useEffect(() => {
    let request = 0;
    const draw = () => {
      request = requestAnimationFrame(draw);
      if (mark.current) mark.current.style.left = percent(needle.at);
    };
    draw();
    return () => cancelAnimationFrame(request);
  }, [needle]);

  return (
    <div className="nail-meter">
      <b>{TITLES[part]}</b>
      <div className="nail-bar">
        <i style={{ left: percent(green.at - green.half), width: percent(green.half * 2) }} />
        <u ref={mark} />
      </div>
      {part === "push" ? (
        <p>
          <span>
            ভালো ঠেলা {bangla(nails)}/{bangla(PUSHES)}
          </span>
          <span className={bent > 0 ? "danger" : ""}>পিছলেছে {bangla(bent)}</span>
        </p>
      ) : (
        <p>
          <span>
            টিন {bangla(sheets)}/{bangla(SHEETS)}
          </span>
          <span className="nails">
            {ROWS.map((_, i) => (
              <i key={i} className={i < nails ? "in" : ""} />
            ))}
          </span>
          <span className={bent > 0 ? "danger" : ""}>বাঁকা {bangla(bent)}</span>
        </p>
      )}
    </div>
  );
}
