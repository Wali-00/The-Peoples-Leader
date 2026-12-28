import { CHASE } from "../../game/chase";
import { bangla } from "../../game/styles";

const share = (metres: number) => `${(Math.min(metres, CHASE.most) / CHASE.most) * 100}%`;

/** How far the van is: red on the left = he is too near, red on the right = he loses it. */
export function ChaseMeter({ gap, watched }: { gap: number; watched: boolean }) {
  const near = watched ? CHASE.wary : CHASE.near;
  const danger = gap < near || gap > CHASE.far;
  return (
    <div className={danger ? "chase-meter danger" : "chase-meter"}>
      <b>ভ্যান {bangla(gap)} মিটার দূরে</b>
      <div className="chase-bar">
        <i style={{ width: share(near) }} />
        <i style={{ left: share(CHASE.far), right: 0 }} />
        <u style={{ left: share(gap) }} />
      </div>
      <div className="chase-ends">
        <span>দেখে ফেলবে</span>
        <span>হারিয়ে যাবে</span>
      </div>
    </div>
  );
}
