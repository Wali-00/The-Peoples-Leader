import type { Rescue } from "../../game/ShopVisit";
import { HITS, ROOM, TIME } from "../../game/missions/rescues";
import { bangla } from "../../game/styles";

/** So many seconds before the end the clock turns red. */
const HURRY = 45;
/** Everybody who has to be fetched. */
const ALL = 6;

/** The time that is left, who sits in the boat, who is safe, and how much the boat still bears. */
export function RescuePanel({ left, aboard, saved, whole }: Rescue) {
  const seconds = left % 60;
  return (
    <div className={left <= HURRY ? "day-clock rescue hurry" : "day-clock rescue"}>
      <b>
        {bangla(Math.floor(left / 60))}:{seconds < 10 ? bangla(0) : ""}
        {bangla(seconds)}
      </b>
      <div className="day-left">
        <i style={{ width: `${(left / TIME) * 100}%` }} />
      </div>
      <p className={aboard > ROOM ? "danger" : ""}>
        নৌকায় <span>{bangla(aboard)}/{bangla(ROOM)}</span>
      </p>
      <p>
        স্কুলে পৌঁছেছে <span>{bangla(saved)}/{bangla(ALL)}</span>
      </p>
      <p className={whole <= 1 ? "danger" : ""}>
        নৌকা
        <span className="hull">
          {Array.from({ length: HITS }, (_, i) => (
            <i key={i} className={i < whole ? "" : "gone"} />
          ))}
        </span>
      </p>
    </div>
  );
}
