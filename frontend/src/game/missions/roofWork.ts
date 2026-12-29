/** What Shanto has bought for the roof of the school, and how well he has worked with it. */
export interface RoofWork {
  /** 0 = old rusty sheets, 1 = ordinary ones, 2 = thick new ones. */
  tin: number;
  /** 1 = new beams, 0 = old ones. */
  wood: number;
  /** 1 = nails with a rubber ring that keeps the water out. */
  nails: number;
  /** 1 = a carpenter helps with the nails. */
  help: number;
  /** Sheets that fell off the van, and nails that he hit badly. */
  fallen: number;
  bent: number;
}

/** The parts that one chooses in the shop; their order is the order on the screen. */
export type Part = "tin" | "wood" | "nails" | "help";
export const PARTS: { id: Part; name: string; goods: { name: string; about: string; price: number }[] }[] = [
  {
    id: "tin",
    name: "টিন (৮টা)",
    goods: [
      { name: "পুরোনো টিন", about: "সস্তা, তবে মরিচা ধরা", price: 2000 },
      { name: "সাধারণ টিন", about: "নতুন, পাতলা", price: 3200 },
      { name: "ভালো টিন", about: "মোটা, অনেক বছর টিকবে", price: 4400 },
    ],
  },
  {
    id: "wood",
    name: "কাঠ",
    goods: [
      { name: "পুরোনো কাঠ", about: "একটু নরম হয়ে গেছে", price: 300 },
      { name: "নতুন কাঠ", about: "শক্ত, টিন ধরে রাখবে", price: 900 },
    ],
  },
  {
    id: "nails",
    name: "পেরেক",
    goods: [
      { name: "সাধারণ পেরেক", about: "ফুটো দিয়ে পানি ঢুকতে পারে", price: 150 },
      { name: "রাবার দেওয়া পেরেক", about: "পানি আটকায়", price: 350 },
    ],
  },
  {
    id: "help",
    name: "মিস্ত্রি",
    goods: [
      { name: "লাগবে না", about: "শান্ত একাই করবে", price: 0 },
      { name: "মিস্ত্রি সাথে নাও", about: "পেরেক মারা সহজ হবে", price: 800 },
    ],
  },
];

export type Purchase = Record<Part, number>;
export const FIRST: Purchase = { tin: 0, wood: 0, nails: 0, help: 0 };

export const priceOf = (bought: Purchase): number =>
  PARTS.reduce((sum, { id, goods }) => sum + goods[bought[id]].price, 0);

/** From here on fallen sheets and bent nails make the roof weaker. */
const CLUMSY = { fallen: 2, bent: 5 };
/** So strong the roof has to be against the rain. */
const ENOUGH = 3;

/** 0..4: how strong the things are. */
export const strengthOf = ({ tin, wood, nails }: Purchase): number => tin + wood + nails;

/** The rain stays outside. */
export function holds(work: RoofWork): boolean {
  const clumsy = Number(work.fallen >= CLUMSY.fallen) + Number(work.bent >= CLUMSY.bent);
  return strengthOf(work) - clumsy >= ENOUGH;
}

/** From a save, where anything may stand. */
export function readWork(saved: unknown): RoofWork | undefined {
  if (typeof saved !== "object" || saved === null) return undefined;
  const { tin, wood, nails, help, fallen, bent } = saved as Record<string, unknown>;
  const upTo = (value: unknown, most: number) =>
    typeof value === "number" ? Math.min(most, Math.max(0, Math.round(value))) || 0 : 0;
  return {
    tin: upTo(tin, 2),
    wood: upTo(wood, 1),
    nails: upTo(nails, 1),
    help: upTo(help, 1),
    fallen: upTo(fallen, 99),
    bent: upTo(bent, 99),
  };
}

/** After so many fallen sheets on the way he begins once more. */
export const FALLS = 3;
