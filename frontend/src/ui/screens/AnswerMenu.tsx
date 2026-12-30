import type { Answer } from "../../game/ShopVisit";

interface Props {
  answers: Answer[];
  /** What it is about. */
  ask: string | null;
  onSay: (i: number) => void;
}

/** What Shanto can say now. One that did not help cannot be chosen again. */
export function AnswerMenu({ answers, ask, onSay }: Props) {
  return (
    <div className="answers">
      <h2>{ask ?? "শান্ত কী বলবে?"}</h2>
      {answers.map(({ text, used }, i) => (
        <button key={text} disabled={used} onClick={() => onSay(i)}>
          {text}
        </button>
      ))}
    </div>
  );
}
