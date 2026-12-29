import type { Point } from "../../world/valopur/plan";
import type { Call } from "./CallScene";
import { INVITES } from "./InviteScene";
import { SAYS } from "./traitorLines";
import type { Suspect } from "./trap";

/** Where one meets the three suspects, and what they say when Shanto asks them. */
interface Meeting {
  /** The red signal, and what the map calls it. */
  at: Point;
  place: string;
  call: Call;
}

const { majhi, teaman } = INVITES;

export const MEETINGS: Record<Suspect, Meeting> = {
  // since he has left Moti Sardar he works on the boat
  kalu: {
    at: [79.6, -47.8],
    place: "নৌকার ঘাট",
    call: {
      ...majhi,
      friend: true,
      hint: "কালুর সাথে কথা বলতে লাল চিহ্নের কাছে যাও",
      parts: [
        ["shanto", SAYS.askKalu, "calm", "curious"],
        ["guest", SAYS.kalu, "worried", "curious"],
      ],
    },
  },
  teaman: {
    at: [27.3, 4.6],
    place: "মায়ের দোয়া চা ঘর",
    call: {
      ...teaman,
      hint: "চায়ের চাচার সাথে কথা বলতে লাল চিহ্নের কাছে যাও",
      parts: [
        ["shanto", SAYS.asks, "calm", "curious"],
        ["guest", SAYS.teaman, "doubtful", "curious"],
      ],
    },
  },
  ironman: {
    at: [28.8, 11.2],
    place: "লোহার দোকান",
    call: {
      hint: "লোহার দোকানদারের সাথে কথা বলতে লাল চিহ্নের কাছে যাও",
      guest: [28.8, 12.5],
      from: [26.4, 9.9],
      hero: [28.8, 11.25],
      side: [-1, -0.2],
      parking: [24.6, 8.9, 0.4],
      byRoad: true,
      stranger: true,
      parts: [
        ["shanto", SAYS.asks, "calm", "worried"],
        ["guest", SAYS.ironman, "angry", "doubtful"],
      ],
    },
  },
};
