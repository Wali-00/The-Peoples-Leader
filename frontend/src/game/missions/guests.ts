import type { Point } from "../../world/valopur/plan";

/** The five people without whom nobody comes to the first meeting. */
export type Guest = "mitu" | "teaman" | "majhi" | "teacher" | "rahim";

export const GUESTS: { id: Guest; name: string; at: Point; place: string }[] = [
  { id: "mitu", name: "মিতু", at: [-50.7, 25.95], place: "মিতুর বাড়ি" },
  { id: "teaman", name: "চায়ের দোকানদার", at: [27.3, 4.6], place: "মায়ের দোয়া চা ঘর" },
  { id: "majhi", name: "মাঝি চাচা", at: [79.9, -47.9], place: "নৌকা ঘাট" },
  { id: "teacher", name: "মাস্টার মশাই", at: [12.4, -56.2], place: "স্কুলের মাঠ" },
  { id: "rahim", name: "রহিম চাচা", at: [32.6, -125], place: "রহিম চাচার বাড়ি" },
];

/** He begins at half past twelve, and at half past five it is evening: minutes since midnight. */
export const NOON = 12 * 60 + 30;
export const EVENING = 17 * 60 + 30;
