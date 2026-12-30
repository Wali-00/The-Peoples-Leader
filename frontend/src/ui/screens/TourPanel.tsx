import type { Tour } from "../../game/ShopVisit";
import { HAMLETS } from "../../game/missions/campaign";
import { bangla } from "../../game/styles";

/** How the campaign goes: the trust of the village, and where they have heard him already. */
export function TourPanel({ trust, heard, spots, hamlets }: Tour) {
  return (
    <div className="chase-meter load tour">
      <b>মানুষের ভরসা {bangla(trust)}%</b>
      <div className="load-bar">
        <i style={{ width: `${trust}%` }} />
      </div>
      <div className="chase-ends">
        <span>
          পাড়া {bangla(hamlets)}/{bangla(HAMLETS.length)}
        </span>
        <span>
          পথে শুনেছে {bangla(heard)}/{bangla(spots)}
        </span>
      </div>
    </div>
  );
}
