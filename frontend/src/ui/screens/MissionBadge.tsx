import { useEffect, useState } from "react";
import { stepOf, useMissions } from "../../game/missionStore";
import { MISSIONS } from "../../game/missions/missions";

/** Something new to do stays on the screen for so many seconds. */
const LONG = 8;

interface Props {
  /** He walks about: no film, no shop and no menu is in front of it. */
  shown: boolean;
  onOpen: () => void;
}

/**
 * Under the life bar: the mission of now, and what Shanto has to do. It goes away when he
 * has read it; the list of missions (J) still tells him.
 */
export function MissionBadge({ shown, onOpen }: Props) {
  const state = useMissions();
  const { letter, title } = MISSIONS[state.now];
  const step = stepOf(state);
  const task = `${state.now}/${state.step}/${step ? "" : "over"}`;
  const [read, setRead] = useState<string | null>(null);
  const visible = shown && read !== task;

  useEffect(() => {
    if (!visible) return;
    const over = setTimeout(() => setRead(task), LONG * 1000);
    return () => clearTimeout(over);
  }, [visible, task]);

  if (!visible) return null;
  return (
    <button
      key={task}
      className={step ? "mission-badge" : "mission-badge later"}
      style={{ animationDuration: `${LONG}s` }}
      onClick={onOpen}
    >
      <span className="mission-letter">{letter}</span>
      <span className="mission-words">
        <b>{title}</b>
        <span>{step ? step.goal : "গল্প শেষ। গ্রামে ঘুরে বেড়াও, বা যেকোনো মিশন আবার খেলো"}</span>
      </span>
      <kbd>J</kbd>
    </button>
  );
}
