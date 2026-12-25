/** What the shops of ভালোপুর offer, and what it costs. First the barber. */
export type HairId =
  | "long"
  | "back"
  | "side"
  | "short"
  | "fade"
  | "spike"
  | "fringe"
  | "army"
  | "bald";
export type BeardId =
  | "wild"
  | "clean"
  | "stubble"
  | "tache"
  | "goatee"
  | "short"
  | "full";

export interface Style<Id> {
  id: Id;
  name: string;
  /** In taka. */
  price: number;
}

export const HAIRS: Style<HairId>[] = [
  { id: "short", name: "ছোট ছাঁট", price: 50 },
  { id: "side", name: "সিঁথি করা", price: 60 },
  { id: "back", name: "ব্যাক ব্রাশ", price: 60 },
  { id: "fade", name: "সাইড ফেড", price: 100 },
  { id: "spike", name: "স্পাইক", price: 80 },
  { id: "fringe", name: "সামনে ফেলা", price: 70 },
  { id: "army", name: "আর্মি ছাঁট", price: 50 },
  { id: "bald", name: "ন্যাড়া", price: 40 },
];

export const BEARDS: Style<BeardId>[] = [
  { id: "clean", name: "ক্লিন শেভ", price: 30 },
  { id: "stubble", name: "খোঁচা খোঁচা", price: 30 },
  { id: "tache", name: "শুধু গোঁফ", price: 40 },
  { id: "goatee", name: "ফ্রেঞ্চ কাট", price: 50 },
  { id: "short", name: "ছোট দাড়ি", price: 40 },
  { id: "full", name: "চাপ দাড়ি", price: 50 },
];

/** How Shanto looks. */
export interface Look {
  hair: HairId;
  beard: BeardId;
}

/** What it costs to go from one look to another. */
export function priceOf(from: Look, to: Look): number {
  const hair = HAIRS.find((s) => s.id === to.hair)?.price ?? 0;
  const beard = BEARDS.find((s) => s.id === to.beard)?.price ?? 0;
  return (
    (to.hair === from.hair ? 0 : hair) + (to.beard === from.beard ? 0 : beard)
  );
}

/** How a top is cut; everything with the same cut is one mesh with other pictures. */
export type TopCut = "panjabi" | "shirt" | "half" | "tee" | "sando";

export interface Top extends Style<string> {
  cut: TopCut;
  /** The colour of the embroidery of a panjabi. */
  thread?: string;
}

/** The panjabis of "আশা বস্ত্রালয়". */
export const PANJABIS: Top[] = [
  { id: "red", name: "মেরুন জামদানি", price: 250, cut: "panjabi", thread: "#c79a4a" },
  { id: "white", name: "সাদা সুতি", price: 180, cut: "panjabi", thread: "#b9a878" },
  { id: "navy", name: "নীল জামদানি", price: 260, cut: "panjabi", thread: "#c9a45a" },
  { id: "green", name: "সবুজ জামদানি", price: 260, cut: "panjabi", thread: "#cdb264" },
  { id: "sky", name: "আকাশি ডোরা", price: 200, cut: "panjabi", thread: "#e6eef4" },
  { id: "mustard", name: "সরিষা জামদানি", price: 240, cut: "panjabi", thread: "#7a2419" },
  { id: "black", name: "কালো জামদানি", price: 280, cut: "panjabi", thread: "#b9924a" },
];

/** Shirts with long sleeves that he rolls up, and with short sleeves. */
export const SHIRTS: Top[] = [
  { id: "shirt_check", name: "লাল চেক শার্ট", price: 220, cut: "shirt" },
  { id: "shirt_stripe", name: "সাদা ডোরা শার্ট", price: 210, cut: "shirt" },
  { id: "shirt_denim", name: "গাঢ় নীল শার্ট", price: 230, cut: "shirt" },
  { id: "shirt_sky", name: "আকাশি হাফ শার্ট", price: 170, cut: "half" },
  { id: "shirt_olive", name: "জলপাই হাফ শার্ট", price: 170, cut: "half" },
  { id: "shirt_bluecheck", name: "নীল চেক হাফ শার্ট", price: 180, cut: "half" },
];

export const GENJIS: Top[] = [
  { id: "sando_white", name: "স্যান্ডো গেঞ্জি", price: 50, cut: "sando" },
  { id: "tee_white", name: "সাদা গেঞ্জি", price: 90, cut: "tee" },
  { id: "tee_black", name: "কালো গেঞ্জি", price: 90, cut: "tee" },
  { id: "tee_maroon", name: "মেরুন গেঞ্জি", price: 90, cut: "tee" },
  { id: "tee_yellow", name: "হলুদ গেঞ্জি", price: 90, cut: "tee" },
  { id: "tee_stripe", name: "নীল ডোরা গেঞ্জি", price: 110, cut: "tee" },
  { id: "tee_desh", name: "লাল-সবুজ গেঞ্জি", price: 120, cut: "tee" },
];

export interface Bottom extends Style<string> {
  cut: "trousers" | "lungi";
}

export const PANTS: Bottom[] = [
  { id: "jeans", name: "নীল জিন্স", price: 250, cut: "trousers" },
  { id: "navy", name: "গাঢ় নীল জিন্স", price: 260, cut: "trousers" },
  { id: "black", name: "কালো প্যান্ট", price: 220, cut: "trousers" },
  { id: "khaki", name: "খাকি প্যান্ট", price: 200, cut: "trousers" },
  { id: "grey", name: "ছাই রঙের প্যান্ট", price: 200, cut: "trousers" },
];

export const LUNGIS: Bottom[] = [
  { id: "pajama", name: "সাদা পায়জামা", price: 120, cut: "trousers" },
  { id: "blue", name: "নীল চেক লুঙ্গি", price: 150, cut: "lungi" },
  { id: "green", name: "সবুজ চেক লুঙ্গি", price: 150, cut: "lungi" },
  { id: "brown", name: "খয়েরি চেক লুঙ্গি", price: 140, cut: "lungi" },
  { id: "red", name: "লাল চেক লুঙ্গি", price: 160, cut: "lungi" },
  { id: "teal", name: "ফিরোজা চেক লুঙ্গি", price: 160, cut: "lungi" },
];

/** The shape of a pair of shoes; a closed one hides the foot. */
export type ShoeCut = "sandal" | "slipper" | "leather" | "formal" | "sneaker";

export interface Shoes extends Style<string> {
  cut: ShoeCut;
  /** The straps of a sandal. */
  color?: string;
}

export const SANDALS: Shoes[] = [
  { id: "sandal", name: "খয়েরি স্যান্ডেল", price: 90, cut: "sandal", color: "#5a3520" },
  { id: "sandal_black", name: "কালো স্যান্ডেল", price: 100, cut: "sandal", color: "#1d1b1c" },
  { id: "sandal_tan", name: "চামড়ার স্যান্ডেল", price: 140, cut: "sandal", color: "#7d3f16" },
  { id: "sponge", name: "স্পঞ্জের স্যান্ডেল", price: 50, cut: "slipper" },
];

export const CLOSED_SHOES: Shoes[] = [
  { id: "leather", name: "খয়েরি চামড়ার শু", price: 300, cut: "leather" },
  { id: "formal", name: "কালো শু", price: 320, cut: "formal" },
];

export const SNEAKERS: Shoes[] = [
  { id: "white", name: "সাদা স্নিকার", price: 260, cut: "sneaker" },
  { id: "blue", name: "নীল স্নিকার", price: 240, cut: "sneaker" },
  { id: "black", name: "কালো-লাল স্নিকার", price: 250, cut: "sneaker" },
];

export const TOPS: Top[] = [...PANJABIS, ...SHIRTS, ...GENJIS];
export const BOTTOMS: Bottom[] = [...PANTS, ...LUNGIS];
export const SHOES: Shoes[] = [...SANDALS, ...CLOSED_SHOES, ...SNEAKERS];

/** What Shanto wears: the ids of the things. */
export interface Outfit {
  top: string;
  bottom: string;
  shoes: string;
}
export type Slot = keyof Outfit;

export const GOODS: Record<Slot, Style<string>[]> = {
  top: TOPS,
  bottom: BOTTOMS,
  shoes: SHOES,
};
const SLOTS = Object.keys(GOODS) as Slot[];

/** The names under which bought clothes are kept, e.g. "top:navy". */
export function piecesOf(outfit: Outfit): string[] {
  return SLOTS.map((slot) => `${slot}:${outfit[slot]}`);
}

export function sameOutfit(a: Outfit, b: Outfit): boolean {
  return SLOTS.every((slot) => a[slot] === b[slot]);
}

/** What an outfit costs for somebody who already has some clothes. */
export function outfitPrice(outfit: Outfit, owned: string[]): number {
  let taka = 0;
  for (const slot of SLOTS)
    if (!owned.includes(`${slot}:${outfit[slot]}`))
      taka += GOODS[slot].find(({ id }) => id === outfit[slot])?.price ?? 0;
  return taka;
}

/** 1250 → "১,২৫০" */
export function bangla(n: number): string {
  return n.toLocaleString("bn-BD");
}
