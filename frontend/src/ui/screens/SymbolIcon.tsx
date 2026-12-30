import type { ElectionSymbol } from "../../game/missions/nomination";
import { SYMBOL_ART } from "../../game/missions/symbolArt";

/** The symbol of a candidate, drawn like a stamp in one colour. */
export function SymbolIcon({ symbol }: { symbol: ElectionSymbol }) {
  return (
    <svg viewBox="0 0 64 64" className="symbol-icon" aria-hidden>
      {SYMBOL_ART[symbol].map(([stroke, path]) => (
        <path key={path} d={path} className={stroke === "full" ? undefined : stroke} />
      ))}
    </svg>
  );
}
