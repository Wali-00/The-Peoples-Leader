import { useEffect } from "react";
import { useMissions } from "../../game/missionStore";
import { MISSIONS } from "../../game/missions/missions";

/** Seconds that the words stay on the screen. */
const STAY = 6;

/** After the last step of a mission: it is done, and this one comes next. */
export function MissionDone() {
  const { finished, forget, now } = useMissions();
  useEffect(() => {
    if (!finished) return;
    const timer = setTimeout(forget, STAY * 1000);
    return () => clearTimeout(timer);
  }, [finished, forget]);
  if (!finished) return null;
  const next = MISSIONS[now];
  return (
    <div className="mission-done">
      <span className="mission-letter">{finished.letter}</span>
      <h2>মিশন সম্পন্ন</h2>
      <p>{finished.title}</p>
      {next !== finished && (
        <small>
          পরের মিশন: {next.letter} · {next.title}
        </small>
      )}
    </div>
  );
}
