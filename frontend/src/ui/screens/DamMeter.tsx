import type { Flood } from "../../game/ShopVisit";
import { bangla } from "../../game/styles";

/** From here on the water is dangerous. */
const HIGH = 70;

/** How high the river stands behind the bank, and how many holes are left. */
export function DamMeter({ water, left }: Flood) {
  const danger = water >= HIGH;
  return (
    <div className={danger ? "chase-meter flood danger" : "chase-meter flood"}>
      <b>{danger ? "পানি উপচে পড়ছে!" : "নদীর পানি বাড়ছে"}</b>
      <div className="load-bar">
        <i style={{ width: `${water}%` }} />
      </div>
      <div className="chase-ends">
        <span>ফুটা বাকি {bangla(left)}টা</span>
      </div>
    </div>
  );
}
