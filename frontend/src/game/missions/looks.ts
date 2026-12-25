import { FIRST_CLOTHES, FIRST_LOOK, useHero } from "../heroStore";
import { BEARDS, BOTTOMS, HAIRS, TOPS, type Style } from "../styles";

const cheapest = (list: Style<string>[], not: string) =>
  Math.min(...list.filter(({ id }) => id !== not).map(({ price }) => price));

/** Hair and beard are not those from the jail any more. */
export function groomed(): boolean {
  const { hair, beard } = useHero.getState().look;
  return hair !== FIRST_LOOK.hair && beard !== FIRST_LOOK.beard;
}

/** He wears something he has bought. */
export function dressed(): boolean {
  const { top, bottom } = useHero.getState().wears;
  return top !== FIRST_CLOTHES.top || bottom !== FIRST_CLOTHES.bottom;
}

/** What he needs at least for the steps he still has before him. */
export function needs(): number {
  const { look, owned } = useHero.getState();
  let taka = 0;
  if (look.hair === FIRST_LOOK.hair) taka += cheapest(HAIRS, FIRST_LOOK.hair);
  if (look.beard === FIRST_LOOK.beard) taka += cheapest(BEARDS, FIRST_LOOK.beard);
  const has = (slot: string, first: string) =>
    owned.some((piece) => piece.startsWith(`${slot}:`) && piece !== `${slot}:${first}`);
  if (!has("top", FIRST_CLOTHES.top) && !has("bottom", FIRST_CLOTHES.bottom))
    taka += Math.min(cheapest(TOPS, FIRST_CLOTHES.top), cheapest(BOTTOMS, FIRST_CLOTHES.bottom));
  return taka;
}
