import type { Point } from "../../world/valopur/plan";
import type { Call } from "./CallScene";
import type { Place } from "./Crew";
import { INVITES } from "./InviteScene";
import type { Signer } from "./nomination";
import { PERSUASIONS } from "./peace";
import { SAYS } from "./sirLines";

/** Where the professor lies in the health centre: the middle of his bed. */
export const SICKBED: Point = [-71.3, -17.35];

/** A short visit for the form: the red signal, what the map calls it, and the film. */
export interface Errand {
  at: Point;
  place: string;
  call: Call;
}

/** Raju stands beside Kalu. */
export const RAJU: Point = [28.45, 3.35];

export const ERRANDS: Record<Signer, Errand> = {
  rahim: {
    at: PERSUASIONS.rahim.at,
    place: PERSUASIONS.rahim.place,
    call: {
      ...INVITES.rahim,
      hint: "রহিম চাচার টিপসই নিতে লাল চিহ্নের কাছে যাও",
      parts: [["guest", SAYS.thumb, "happy", "happy"]],
    },
  },
  granny: {
    at: PERSUASIONS.granny.at,
    place: PERSUASIONS.granny.place,
    call: {
      ...PERSUASIONS.granny.call,
      hint: "দাদির টিপসই নিতে লাল চিহ্নের কাছে যাও",
      parts: [["guest", SAYS.grandson, "happy", "happy"]],
    },
  },
  money: {
    at: INVITES.teaman.hero,
    place: "বাজার, চা ঘরের সামনে",
    call: {
      ...INVITES.teaman,
      friend: true,
      hint: "কালু আর রাজু তোমাকে ডাকছে, লাল চিহ্নের কাছে যাও",
      parts: [["guest", SAYS.deposit, "happy", "surprised"]],
    },
  },
};

/** The men of Moti Sardar who want to snatch the form: two in the lane from the bazaar, one in the north. */
export const POSTS: Place[] = [
  [16.2, -21.5, 0],
  [19.6, -19.4, 0.2],
  [20.6, -49.5, Math.PI],
];
