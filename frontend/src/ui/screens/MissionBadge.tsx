import { stepOf, useMissions } from "../../game/missionStore";
import { MISSIONS } from "../../game/missions/missions";

/** Under the life bar: the mission of now, and what Shanto has to do. */
export function MissionBadge({ onOpen }: { onOpen: () => void }) {
  const state = useMissions();
  const { letter, title } = MISSIONS[state.now];
  const step = stepOf(state);
  return (
    <button className={step ? "mission-badge" : "mission-badge later"} onClick={onOpen}>
      <span className="mission-letter">{letter}</span>
      <span className="mission-words">
        <b>{title}</b>
        <span>{step ? step.goal : "এই মিশন শীঘ্রই আসছে"}</span>
      </span>
      <kbd>J</kbd>
    </button>
  );
}
