/** Whoever has to do with the form of a candidate: two who sign it, and those who bring the money. */
export const SIGNERS = ["rahim", "granny", "money"] as const;
export type Signer = (typeof SIGNERS)[number];

/** What each of them does for Shanto, in the list under the clock. */
export const TASKS: Record<Signer, string> = {
  rahim: "প্রস্তাবক: রহিম চাচা",
  granny: "সমর্থক: দাদি",
  money: "জামানত: কালু আর রাজু",
};

/** The picture beside his name on the ballot paper. None of them belongs to a real party. */
export const SYMBOLS = ["drum", "kite", "pot"] as const;
export type ElectionSymbol = (typeof SYMBOLS)[number];
export const SYMBOL_NAMES: Record<ElectionSymbol, string> = { drum: "ঢোল", kite: "ঘুড়ি", pot: "কলস" };

/** The form is handed in on this day between half past one and four: minutes since midnight. */
export const OPENS = 13 * 60 + 30;
export const CLOSES = 16 * 60;

/** The form as the screen shows it. choosing = he still has to take a symbol. */
export interface Form {
  signed: readonly Signer[];
  symbol: ElectionSymbol | null;
  choosing: boolean;
}

export const readSigned = (saved: unknown): Signer[] =>
  Array.isArray(saved) ? SIGNERS.filter((one) => saved.includes(one)) : [];
