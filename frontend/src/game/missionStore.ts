import { create } from "zustand";
import { MISSIONS, type Mission, type Step } from "./missions/missions";

/** How far Shanto has come. */
export interface MissionProgress {
  /** The mission he is in, as a position in MISSIONS. */
  now: number;
  /** So many missions are done. More than `now` while he plays an old one again. */
  done: number;
  /** The step of that mission. */
  step: number;
  /** The list of missions was shown to him at the beginning. */
  shown: boolean;
}

const KEY = "tpl.missions";
const FRESH: MissionProgress = { now: 0, done: 0, step: 0, shown: false };

/** What was saved may be older than the missions of today. */
function complete(saved: Partial<MissionProgress> = {}): MissionProgress {
  const { now, step, shown } = { ...FRESH, ...saved };
  const done = Math.max(saved.done ?? now, now);
  const mission: Mission | undefined = MISSIONS[now];
  if (!mission) return { ...FRESH, shown };
  return { now, done, step: step < mission.steps.length ? step : 0, shown };
}

function read(): MissionProgress {
  try {
    return complete(JSON.parse(localStorage.getItem(KEY) ?? "{}"));
  } catch {
    return FRESH;
  }
}

interface MissionStore extends MissionProgress {
  /** The list of all missions is open. */
  open: boolean;
  /** This mission has just come to its end; the screen says so. */
  finished: Mission | null;
  setOpen: (open: boolean) => void;
  /** The next step, or after the last step the first mission that is not done. */
  advance: () => void;
  /** A mission from its beginning. */
  restart: (now: number) => void;
  /** From a save, or the start of a new game. */
  restore: (saved?: Partial<MissionProgress>) => void;
  /** The words about the last mission are gone. */
  forget: () => void;
  /** Only the parts that are saved. */
  toSave: () => MissionProgress;
}

export const useMissions = create<MissionStore>((set, get) => {
  const toSave = (): MissionProgress => {
    const { now, done, step, shown } = get();
    return { now, done, step, shown };
  };
  const change = (part: Partial<MissionStore>) => {
    set(part);
    localStorage.setItem(KEY, JSON.stringify(toSave()));
  };
  return {
    ...read(),
    open: false,
    finished: null,
    setOpen: (open) => (open ? change({ open, shown: true }) : set({ open })),
    advance: () => {
      const { now, step } = get();
      const mission = MISSIONS[now];
      if (step + 1 < mission.steps.length) return change({ step: step + 1 });
      const done = Math.max(get().done, now + 1);
      change({
        now: Math.min(done, MISSIONS.length - 1),
        done,
        step: 0,
        finished: mission,
      });
    },
    restart: (now) => change({ now, step: 0, finished: null }),
    restore: (saved) => change({ ...complete(saved), open: false, finished: null }),
    forget: () => set({ finished: null }),
    toSave,
  };
});

/** What he has to do now; null = the next mission is not built yet. */
export const stepOf = ({ now, step }: MissionProgress): Step | null =>
  MISSIONS[now].steps[step] ?? null;
