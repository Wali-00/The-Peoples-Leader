import type { ClothVisit } from "../../game/ClothVisit";
import { GENJIS, LUNGIS, PANJABIS, PANTS, SHIRTS } from "../../game/styles";
import { FittingMenu, type Shelf } from "./FittingMenu";

const SHELVES: Shelf[] = [
  { name: "পাঞ্জাবি", slot: "top", goods: PANJABIS },
  { name: "শার্ট", slot: "top", goods: SHIRTS },
  { name: "গেঞ্জি", slot: "top", goods: GENJIS },
  { name: "প্যান্ট", slot: "bottom", goods: PANTS },
  { name: "লুঙ্গি", slot: "bottom", goods: LUNGIS },
];

/** What হাসেম চাচা sells: try something on, then pay. */
export function ClothMenu({ visit }: { visit: ClothVisit }) {
  return (
    <FittingMenu
      title="আশা বস্ত্রালয়"
      shelves={SHELVES}
      ask="একটা জামা বেছে নাও"
      visit={visit}
    />
  );
}
