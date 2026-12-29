import { useUi } from "../uiStore";
import { Panel } from "./Panel";

/** A new game wipes out how far the player has come, so he is asked first. */
export function NewGameConfirm() {
  const { startNewGame, resumeStory } = useUi();
  return (
    <Panel title="নতুন খেলা? · New Game?">
      <p className="hint">
        নতুন খেলা শুরু করলে সব মিশন আবার প্রথম থেকে খেলতে হবে। আগের জায়গা থেকে খেলতে চাইলে "চালিয়ে যাও" চাপো।
      </p>
      <div className="choice-row">
        <button className="on" onClick={resumeStory}>
          চালিয়ে যাও
        </button>
        <button onClick={startNewGame}>প্রথম থেকে শুরু</button>
      </div>
    </Panel>
  );
}
