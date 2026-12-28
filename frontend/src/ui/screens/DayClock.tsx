import { useMissions } from "../../game/missionStore";
import { EVENING, GUESTS, NOON } from "../../game/missions/guests";
import { bangla } from "../../game/styles";

/** So many minutes before the evening the clock turns red. */
const HURRY = 60;

/** The time of day in words: 13:05 is দুপুর ১:০৫. */
function inWords(minutes: number): string {
  const hour = Math.floor(minutes / 60);
  const rest = Math.floor(minutes % 60);
  const part = hour < 15 ? "দুপুর" : "বিকেল";
  return `${part} ${bangla(((hour + 11) % 12) + 1)}:${rest < 10 ? bangla(0) : ""}${bangla(rest)}`;
}

/** What time it is, how much of the day is left, and whom he still has to call to the meeting. */
export function DayClock({ minutes }: { minutes: number }) {
  const invited = useMissions((s) => s.invited);
  const calling = useMissions((s) => s.step === 1);
  const left = Math.max(0, (EVENING - minutes) / (EVENING - NOON));
  return (
    <div className={EVENING - minutes <= HURRY ? "day-clock hurry" : "day-clock"}>
      <b>{inWords(minutes)}</b>
      <div className="day-left">
        <i style={{ width: `${left * 100}%` }} />
      </div>
      {calling && (
        <ul>
          {GUESTS.map(({ id, name }) => (
            <li key={id} className={invited.includes(id) ? "done" : ""}>
              {name}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
