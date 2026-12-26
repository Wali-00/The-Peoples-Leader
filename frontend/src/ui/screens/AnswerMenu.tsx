import type { Answer } from "../../game/ShopVisit";

/** What Shanto can say now. One that did not help cannot be chosen again. */
export function AnswerMenu({ answers, onSay }: { answers: Answer[]; onSay: (i: number) => void }) {
  return (
    <div className="answers">
      <h2>শান্ত কী বলবে?</h2>
      {answers.map(({ text, used }, i) => (
        <button key={text} disabled={used} onClick={() => onSay(i)}>
          {text}
        </button>
      ))}
    </div>
  );
}
