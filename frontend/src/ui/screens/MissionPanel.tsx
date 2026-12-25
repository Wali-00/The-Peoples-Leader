import { useGuide } from "../../game/guideStore";
import { stepOf, useMissions } from "../../game/missionStore";
import { CHAPTERS, MISSIONS, type Mission } from "../../game/missions/missions";
import { bangla } from "../../game/styles";

/** All missions of the game, chapter by chapter. The game waits meanwhile. */
export function MissionPanel({ onClose }: { onClose: () => void }) {
  const state = useMissions();
  const { now, done, restart } = state;
  const step = stepOf(state);

  const showWay = () => {
    if (step)
      useGuide.getState().lead({ name: step.place, icon: MISSIONS[now].letter, at: step.at });
    onClose();
  };

  const row = (mission: Mission) => {
    const i = MISSIONS.indexOf(mission);
    // "next" waits while he plays an old mission again
    const part = i === now ? "now" : i < done ? "done" : i === done ? "next" : "locked";
    return (
      <li key={mission.letter} className={part}>
        <span className="mission-letter">{mission.letter}</span>
        <b>{mission.title}</b>
        {(part === "done" || part === "next") && (
          <button
            onClick={() => {
              restart(i);
              onClose();
            }}
          >
            {part === "done" ? "আবার খেলো" : "এখানে যাও"}
          </button>
        )}
        {part === "now" && !step && <span>শীঘ্রই আসছে</span>}
        {part === "now" && step && <button onClick={showWay}>রাস্তা দেখাও</button>}
        {part === "locked" && <span aria-label="তালা দেওয়া">🔒</span>}
      </li>
    );
  };

  return (
    <div className="mission-list" onClick={onClose}>
      <div className="mission-sheet" onClick={(e) => e.stopPropagation()}>
        <header>
          <h2>মিশন</h2>
          <span>
            {bangla(done)}/{bangla(MISSIONS.length)} শেষ
          </span>
          <button onClick={onClose} autoFocus>
            খেলায় যাও
          </button>
        </header>
        {step && (
          <p>
            <span className="mission-letter">{MISSIONS[now].letter}</span>
            {step.goal}
          </p>
        )}
        <div className="mission-chapters">
          {CHAPTERS.map((name, chapter) => (
            <section key={name}>
              <h3>
                অধ্যায় {bangla(chapter + 1)} · {name}
              </h3>
              <ul>{MISSIONS.filter((m) => m.chapter === chapter).map(row)}</ul>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
