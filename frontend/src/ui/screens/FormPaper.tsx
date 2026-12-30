import type { ElectionSymbol, Form, Signer } from "../../game/missions/nomination";
import { SYMBOLS, SYMBOL_NAMES } from "../../game/missions/nomination";
import { SymbolIcon } from "./SymbolIcon";

/** The print of a thumb in blue ink. tilt = no two of them look the same. */
function ThumbMark({ tilt }: { tilt: number }) {
  return (
    <svg viewBox="-20 -26 40 52" className="thumb-mark" style={{ rotate: `${tilt}deg` }} aria-hidden>
      <clipPath id={`thumb${tilt}`}>
        <ellipse rx="16" ry="23" />
      </clipPath>
      <g clipPath={`url(#thumb${tilt})`}>
        {Array.from({ length: 11 }, (_, i) => (
          <ellipse key={i} cx={tilt / 6} cy="3" rx={1.4 + i * 2.3} ry={2 + i * 3.2} />
        ))}
      </g>
    </svg>
  );
}

/** One line of the form: who, and what he has left there. */
function Row({ label, name, mark }: { label: string; name: string; mark: React.ReactNode }) {
  return (
    <div className="form-row">
      <span>{label}</span>
      <b>{name}</b>
      <i>{mark}</i>
    </div>
  );
}

/** The nomination paper of Shanto. While he still has to choose, the symbols on it can be clicked. */
export function FormPaper({ form, onElect }: { form: Form; onElect: (symbol: ElectionSymbol) => void }) {
  const { signed, symbol, choosing } = form;
  const has = (who: Signer) => signed.includes(who);
  return (
    <aside className="form-paper">
      <header>
        <small>ভালোপুর ইউনিয়ন পরিষদ নির্বাচন</small>
        <h2>মনোনয়নপত্র</h2>
      </header>
      <Row label="প্রার্থী" name="শান্ত" mark={<em>শান্ত</em>} />
      <Row label="পদ" name="চেয়ারম্যান" mark="" />
      <Row label="প্রস্তাবক" name={has("rahim") ? "রহিম মিয়া" : "..............."} mark={has("rahim") && <ThumbMark tilt={-14} />} />
      <Row label="সমর্থক" name={has("granny") ? "জমিলা বেগম" : "..............."} mark={has("granny") && <ThumbMark tilt={11} />} />
      <Row label="জামানত" name={has("money") ? "৳ ৫,০০০" : "..............."} mark={has("money") && <strong>জমা</strong>} />
      {choosing || symbol ? (
        <footer>
          <p>{choosing ? "একটা মার্কা বেছে নাও" : "মার্কা"}</p>
          <div>
            {SYMBOLS.filter((one) => choosing || one === symbol).map((one) => (
              <button key={one} disabled={!choosing} onClick={() => onElect(one)}>
                <SymbolIcon symbol={one} />
                {SYMBOL_NAMES[one]}
              </button>
            ))}
          </div>
        </footer>
      ) : null}
    </aside>
  );
}
