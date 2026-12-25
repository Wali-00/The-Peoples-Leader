import { create } from "zustand";
import { piecesOf, type Look, type Outfit } from "./styles";

/** What Shanto owns and how he looks. It stays the same between missions. */
export interface HeroState {
  /** In taka. */
  money: number;
  look: Look;
  wears: Outfit;
  /** Clothes he has bought, see piecesOf. */
  owned: string[];
  /** Money he has got as a present, so that nobody gives it to him twice. */
  gifts: string[];
}

export const FIRST_CLOTHES: Outfit = {
  top: "red",
  bottom: "pajama",
  shoes: "sandal",
};
export const FIRST_LOOK: Look = { hair: "long", beard: "wild" };
/** He comes out of jail with long hair, a wild beard and a little money. */
const FRESH: HeroState = {
  money: 500,
  look: FIRST_LOOK,
  wears: FIRST_CLOTHES,
  owned: piecesOf(FIRST_CLOTHES),
  gifts: [],
};
const KEY = "tpl.hero";

/** An old save may lack some parts, e.g. the shoes: he has those of the beginning. */
function complete(saved: Partial<HeroState> = {}): HeroState {
  const wears = { ...FIRST_CLOTHES, ...saved.wears };
  const owned = [...new Set([...(saved.owned ?? []), ...FRESH.owned])];
  return { ...FRESH, ...saved, wears, owned };
}

function read(): HeroState {
  try {
    return complete(JSON.parse(localStorage.getItem(KEY) ?? "{}"));
  } catch {
    return FRESH;
  }
}

interface HeroStore extends HeroState {
  /** Takes the money, or gives back false if there is not enough. */
  pay: (taka: number) => boolean;
  /** Somebody gives him money. once = the name of a present that comes only one time. */
  earn: (taka: number, once?: string) => void;
  setLook: (look: Look) => void;
  /** Puts clothes on; from now on they are his. */
  wear: (outfit: Outfit) => void;
  /** From a save (an old one may lack some parts), or the start of a new game. */
  restore: (state?: Partial<HeroState>) => void;
  /** Only the parts that are saved. */
  toSave: () => HeroState;
}

export const useHero = create<HeroStore>((set, get) => {
  const toSave = (): HeroState => {
    const { money, look, wears, owned, gifts } = get();
    return { money, look, wears, owned, gifts };
  };
  const change = (part: Partial<HeroState>) => {
    set(part);
    localStorage.setItem(KEY, JSON.stringify(toSave()));
  };
  return {
    ...read(),
    pay: (taka) => {
      if (get().money < taka) return false;
      change({ money: get().money - taka });
      return true;
    },
    earn: (taka, once) => {
      const { money, gifts } = get();
      if (once && gifts.includes(once)) return;
      change({ money: money + taka, gifts: once ? [...gifts, once] : gifts });
    },
    setLook: (look) => change({ look }),
    wear: (wears) =>
      change({
        wears,
        owned: [...new Set([...get().owned, ...piecesOf(wears)])],
      }),
    restore: (state) => change(complete(state)),
    toSave,
  };
});
