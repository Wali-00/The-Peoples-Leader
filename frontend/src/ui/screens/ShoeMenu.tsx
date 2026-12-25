import type { ShoeVisit } from "../../game/ShoeVisit";
import { CLOSED_SHOES, SANDALS, SNEAKERS } from "../../game/styles";
import { FittingMenu, type Shelf } from "./FittingMenu";

const SHELVES: Shelf[] = [
  { name: "স্যান্ডেল", slot: "shoes", goods: SANDALS },
  { name: "শু", slot: "shoes", goods: CLOSED_SHOES },
  { name: "স্নিকার", slot: "shoes", goods: SNEAKERS },
];

/** What জয়নাল ভাই sells. */
export function ShoeMenu({ visit }: { visit: ShoeVisit }) {
  return (
    <FittingMenu
      title="জয়নাল সু স্টোর"
      shelves={SHELVES}
      ask="এক জোড়া জুতা বেছে নাও"
      visit={visit}
    />
  );
}
