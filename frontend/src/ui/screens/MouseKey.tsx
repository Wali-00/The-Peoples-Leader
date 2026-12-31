import type { MouseUse } from "../../game/openingFight";

const PRESSED: Record<MouseUse, "left" | "right"> = {
  click: "left",
  double: "left",
  hold: "left",
  block: "right",
};
const WORDS: Partial<Record<MouseUse, string>> = { double: "×2", hold: "চেপে রাখো", block: "চেপে রাখো" };

/** A mouse; the button that is meant is golden. */
export function MouseIcon({ button }: { button: "left" | "right" }) {
  const gold = (side: "left" | "right") => (side === button ? "mouse-gold" : "mouse-dark");
  return (
    <svg className="mouse-icon" viewBox="0 0 64 92" aria-hidden>
      <path className={gold("left")} d="M31 4v36H5V31A27 27 0 0 1 31 4z" />
      <path className={gold("right")} d="M33 4v36h26V31A27 27 0 0 0 33 4z" />
      <path className="mouse-dark" d="M5 42h54v19a27 27 0 0 1-54 0z" />
      <rect className="mouse-wheel" x="28" y="15" width="8" height="17" rx="4" />
    </svg>
  );
}

/** The big sign of a lesson: which button, and how to press it. */
export function MouseKey({ use }: { use: MouseUse }) {
  return (
    <div className={`mouse-key ${use}`}>
      <MouseIcon button={PRESSED[use]} />
      {WORDS[use] && <span>{WORDS[use]}</span>}
    </div>
  );
}

/** The name of a key in a hint, one letter or a button of the mouse. */
const KEY_NAME = /\b(LMB|RMB|[A-Z])\b/;

/** A hint; the keys in it are drawn as keys. */
export function KeyWords({ text }: { text: string }) {
  return text.split(KEY_NAME).map((part, i) => (i % 2 ? <KeyName key={i} name={part} /> : part));
}

/** LMB and RMB are drawn with a mouse. */
function KeyName({ name }: { name: string }) {
  const button = name === "LMB" ? "left" : name === "RMB" ? "right" : null;
  return (
    <kbd>
      {button && <MouseIcon button={button} />}
      {name}
    </kbd>
  );
}
