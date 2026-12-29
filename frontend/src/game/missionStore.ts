import { create } from "zustand";
import type { Guest } from "./missions/guests";
import { MISSIONS, type Mission, type Step } from "./missions/missions";
import { type RoofWork, readWork } from "./missions/roofWork";
import { SENTENCES, SUSPECTS, type Sentence, type Suspect, TRAITOR, type Trap, readTrap } from "./missions/trap";

/** What Shanto can promise at his first meeting, and has to keep later. */
export const PROMISES = ["rice", "roof", "road"] as const;
export type Promised = (typeof PROMISES)[number];

/** Whom Shanto tells first about the stolen rice; the village remembers it. */
export const WAYS = ["people", "chairman", "dealer"] as const;
export type Way = (typeof WAYS)[number];

/** When Shanto takes Kalu out of the river: at once, or after the others. Kalu does not forget it. */
export const TURNS = ["first", "later"] as const;
export type Turn = (typeof TURNS)[number];

/** What Shanto does with Babu, who has pasted the false posters: he forgives him, or the village judges. */
export const MERCIES = ["forgive", "court"] as const;
export type Mercy = (typeof MERCIES)[number];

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
  /** Which list of steps `step` belongs to; missing in old saves. */
  plan?: number;
  /** In mission ঙ he has brought all shopkeepers together, instead of standing alone. */
  united?: boolean;
  /** What he has promised at the meeting of mission চ; missing = nothing yet. */
  promise?: Promised;
  /** How he has brought the rice back in mission ছ; missing = he has not yet. */
  relief?: Way;
  /** When he has saved Kalu in mission জ; missing = he has not yet. */
  kalu?: Turn;
  /** The new roof of the school in mission ঝ; missing = nothing is bought yet. */
  roof?: RoofWork;
  /** His decision about Babu in mission ঞ; missing = he has not decided yet. */
  mercy?: Mercy;
  /** Who was told which place in mission ট; missing = nobody yet. */
  trap?: Trap;
  /** Whom he has blamed there though he had done nothing; missing = nobody. He does not forget it. */
  wronged?: Suspect;
  /** What happened to the ironmonger there; missing = he has not decided yet. */
  sentence?: Sentence;
}

/** 2: mission খ begins with a night, and in mission গ he talks to Rahim once more. */
const PLAN = 2;

const KEY = "tpl.missions";
const FRESH: MissionProgress = { now: 0, done: 0, step: 0, shown: false, plan: PLAN, united: false };

/** There is something that a new game would wipe out. */
export const hasBegun = ({ shown, done, step }: MissionProgress): boolean => shown || done > 0 || step > 0;

/** Steps that were put in later move the ones behind them. */
function movedStep({ now = 0, step = 0, plan = 1 }: Partial<MissionProgress>): number {
  if (plan >= PLAN) return step;
  if (now === 1 && step > 0) return step + 1;
  if (now === 2 && step > 2) return step + 1;
  return step;
}

/** The first mission that is not built yet; nobody can have done it. */
const BUILT = MISSIONS.findIndex(({ steps }) => steps.length === 0);
const LAST = BUILT < 0 ? MISSIONS.length : BUILT;

/** What was saved may be older than the missions of today. */
function complete(saved: Partial<MissionProgress> = {}): MissionProgress {
  const { shown } = { ...FRESH, ...saved };
  const now = Math.min(saved.now ?? 0, LAST);
  const step = movedStep(saved);
  const done = Math.min(Math.max(saved.done ?? now, now), LAST);
  const mission: Mission | undefined = MISSIONS[now];
  if (!mission) return { ...FRESH, shown };
  const united = saved.united === true;
  const promise = PROMISES.find((one) => one === saved.promise);
  const relief = WAYS.find((one) => one === saved.relief);
  const kalu = TURNS.find((one) => one === saved.kalu);
  const mercy = MERCIES.find((one) => one === saved.mercy);
  const roof = readWork(saved.roof);
  const trap = readTrap(saved.trap);
  const wronged = SUSPECTS.find((one) => one === saved.wronged && one !== TRAITOR);
  const sentence = SENTENCES.find((one) => one === saved.sentence);
  const choices = { united, promise, relief, kalu, roof, mercy, trap, wronged, sentence };
  return { now, done, step: step < mission.steps.length ? step : 0, shown, plan: PLAN, ...choices };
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
  /** Those he has already invited to the meeting; a new step or a loaded game forgets them. */
  invited: Guest[];
  setOpen: (open: boolean) => void;
  /** The next step, or after the last step the first mission that is not done. */
  advance: () => void;
  /** Once more from an earlier step of this mission. */
  back: (step: number) => void;
  /** What he has decided about the shopkeepers. */
  decide: (united: boolean) => void;
  /** Somebody will come to the meeting. */
  invite: (guest: Guest) => void;
  /** Nobody is invited any more: he begins once more. */
  uninvite: () => void;
  promiseTo: (promise: Promised) => void;
  /** Whom he tells about the rice. */
  settle: (relief: Way) => void;
  /** When he takes Kalu out of the water. */
  rescue: (kalu: Turn) => void;
  /** What he has bought for the roof, or how the work goes on. */
  build: (roof: RoofWork) => void;
  /** What happens to Babu. */
  judge: (mercy: Mercy) => void;
  /** Whom he tells which place. */
  setTrap: (trap: Trap) => void;
  /** Whom he has blamed; undefined = only the right one. */
  blame: (wronged?: Suspect) => void;
  /** What happens to the traitor. */
  sentenceTo: (sentence: Sentence) => void;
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
    const { now, done, step, shown, united, promise, relief, kalu, roof, mercy, trap, wronged, sentence } = get();
    const choices = { united, promise, relief, kalu, roof, mercy, trap, wronged, sentence };
    return { now, done, step, shown, plan: PLAN, ...choices };
  };
  const change = (part: Partial<MissionStore>) => {
    set(part);
    localStorage.setItem(KEY, JSON.stringify(toSave()));
  };
  return {
    ...read(),
    open: false,
    finished: null,
    invited: [],
    setOpen: (open) => (open ? change({ open, shown: true }) : set({ open })),
    advance: () => {
      const { now, step } = get();
      const mission = MISSIONS[now];
      if (mission.steps.length === 0) return;
      if (step + 1 < mission.steps.length) return change({ step: step + 1, invited: [] });
      const done = Math.max(get().done, now + 1);
      change({
        now: Math.min(done, MISSIONS.length - 1),
        done,
        step: 0,
        finished: mission,
      });
    },
    back: (step) => change({ step, invited: [] }),
    decide: (united) => change({ united }),
    invite: (guest) => set({ invited: [...get().invited.filter((one) => one !== guest), guest] }),
    uninvite: () => set({ invited: [] }),
    promiseTo: (promise) => change({ promise }),
    settle: (relief) => change({ relief }),
    rescue: (kalu) => change({ kalu }),
    build: (roof) => change({ roof }),
    judge: (mercy) => change({ mercy }),
    setTrap: (trap) => change({ trap }),
    blame: (wronged) => change({ wronged }),
    sentenceTo: (sentence) => change({ sentence }),
    restart: (now) => change({ now, step: 0, finished: null, invited: [] }),
    restore: (saved) => change({ ...complete(saved), open: false, finished: null, invited: [] }),
    forget: () => set({ finished: null }),
    toSave,
  };
});

/** What he has to do now; null = the next mission is not built yet. */
export const stepOf = ({ now, step }: MissionProgress): Step | null =>
  MISSIONS[now].steps[step] ?? null;
