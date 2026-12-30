import { useMissions } from "../../game/missionStore";
import { EVENING, GUESTS, NOON } from "../../game/missions/guests";
import { MISSIONS } from "../../game/missions/missions";
import { SIGNERS, TASKS } from "../../game/missions/nomination";
import { bangla } from "../../game/styles";

/** When only this part of the time is left the clock turns red. */
const HURRY = 0.2;

/** The time of day in words: 13:05 is দুপুর ১:০৫. */
function inWords(minutes: number): string {
  const hour = Math.floor(minutes / 60);
  const rest = Math.floor(minutes % 60);
  const part = hour < 15 ? "দুপুর" : "বিকেল";
  return `${part} ${bangla(((hour + 11) % 12) + 1)}:${rest < 10 ? bangla(0) : ""}${bangla(rest)}`;
}

interface Task {
  name: string;
  done: boolean;
}

/** What still has to be done before the time is over. */
function useTasks(): Task[] {
  const { now, step, invited, signed = [] } = useMissions();
  if (MISSIONS[now].steps[step]?.guests) return GUESTS.map(({ id, name }) => ({ name, done: invited.includes(id) }));
  if (MISSIONS[now].letter === "ড") return SIGNERS.map((who) => ({ name: TASKS[who], done: signed.includes(who) }));
  return [];
}

interface Props {
  minutes: number;
  hours: [from: number, to: number] | null;
  /** Who has to be brought in time. */
  riders: Task[] | null;
}

/** What time it is, how much of the day is left, and what he still has to do. */
export function DayClock({ minutes, hours, riders }: Props) {
  const [from, to] = hours ?? [NOON, EVENING];
  const own = useTasks();
  const tasks = riders ?? own;
  const left = Math.max(0, (to - minutes) / (to - from));
  return (
    <div className={left <= HURRY ? "day-clock hurry" : "day-clock"}>
      <b>{inWords(minutes)}</b>
      <div className="day-left">
        <i style={{ width: `${left * 100}%` }} />
      </div>
      <ul>
        {tasks.map(({ name, done }) => (
          <li key={name} className={done ? "done" : ""}>
            {name}
          </li>
        ))}
      </ul>
    </div>
  );
}
