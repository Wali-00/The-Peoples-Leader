import type { Load } from "../../game/ShopVisit";
import { FALLS } from "../../game/missions/roofWork";
import { bangla } from "../../game/styles";

/** How restless the tin on the van is, and how many sheets have fallen. */
export function LoadMeter({ loose, fallen }: Load) {
  return (
    <div className={loose >= 6 ? "chase-meter load danger" : "chase-meter load"}>
      <b>{loose >= 6 ? "টিন নড়ছে, আস্তে!" : "টিন ঠিক আছে"}</b>
      <div className="load-bar">
        <i style={{ width: `${loose * 10}%` }} />
      </div>
      <div className="chase-ends">
        <span>
          টিন পড়েছে {bangla(fallen)}/{bangla(FALLS)}
        </span>
      </div>
    </div>
  );
}
