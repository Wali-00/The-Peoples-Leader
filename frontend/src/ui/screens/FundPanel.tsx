import type { Fund } from "../../game/ShopVisit";
import { bangla } from "../../game/styles";

/** The book of Mitu: how much money there is for the roof, and who has given what. */
export function FundPanel({ money, givers }: Fund) {
  return (
    <div className="day-clock fund">
      <small>ছাদের টাকা</small>
      <b>৳ {bangla(money)}</b>
      <ul>
        {givers.map(({ name, given }) => (
          <li key={name} className={given === null ? "" : "done"}>
            {name}
            <span>{given === null ? "" : `৳ ${bangla(given)}`}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
