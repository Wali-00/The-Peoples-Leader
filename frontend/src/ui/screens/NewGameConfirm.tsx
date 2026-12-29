import { useUi } from "../uiStore";
import { Panel } from "./Panel";

/** A new game wipes out how far the player has come, so he is asked first. */
export function NewGameConfirm() {
  const { startNewGame, enterVillage } = useUi();
  return (
    <Panel title="নতুন খেলা? · New Game?">
      <p className="hint">
        নতুন খেলা শুরু করলে সব মিশন আবার প্রথম থেকে খেলতে হবে। তোমার মিশন সেভ করা আছে, সেখান থেকে খেলতে চাইলে "ভালোপুর গ্রাম" চাপো।
      </p>
      <div className="choice-row">
        <button className="on" onClick={enterVillage}>
          ভালোপুর গ্রাম
        </button>
        <button onClick={startNewGame}>প্রথম থেকে শুরু</button>
      </div>
    </Panel>
  );
}
