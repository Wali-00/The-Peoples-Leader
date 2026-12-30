import { create } from "zustand";
import { type Campaign, readCampaign } from "./missions/campaign";
import { REFUSALS, type Refusal } from "./missions/bribe";
import { WORKS, type Work } from "./missions/choice";
import type { Guest } from "./missions/guests";
import { type ElectionSymbol, type Signer, SYMBOLS, readSigned } from "./missions/nomination";
import { MISSIONS, type Mission, type Step, siteOf } from "./missions/missions";
import { readSigns } from "./missions/peace";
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
  /** What stands on the placards in mission ঠ; missing = nothing yet. */
  signs?: number[];
  /** So many have marched with him there; the election remembers it. */
  marchers?: number;
  /** What is done for the form of a candidate in mission ড. */
  signed?: Signer[];
  /** His symbol in the election, from the end of that mission on. */
  symbol?: ElectionSymbol;
  /** What he has promised and shown in mission ঢ; the election counts it. */
  campaign?: Campaign;
  /** So many false voters he has found in mission ণ; the result depends on it. */
  caught?: number;
  /** What he builds with the money of the first year, in mission ত; missing = he has not decided yet. */
  built?: Work;
  /** What he has done with the envelope of the contractor in mission থ; missing = he has not got it yet. */
  bribe?: Refusal;
  /** So many honest answers he has given before the big election of mission ন; its result depends on them. */
  honest?: number;
  /** The last mission is done: he walks about, until he plays one of them again. */
  over?: boolean;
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
  const signs = readSigns(saved.signs);
  const marchers = typeof saved.marchers === "number" ? saved.marchers : undefined;
  const signed = readSigned(saved.signed);
  const symbol = SYMBOLS.find((one) => one === saved.symbol);
  const campaign = readCampaign(saved.campaign);
  const caught = typeof saved.caught === "number" ? saved.caught : undefined;
  const built = WORKS.find((one) => one === saved.built);
  const bribe = REFUSALS.find((one) => one === saved.bribe);
  const honest = typeof saved.honest === "number" ? saved.honest : undefined;
  const choices = {
    united, promise, relief, kalu, roof, mercy, trap, wronged, sentence, signs, marchers, signed, symbol, campaign,
    caught, built, bribe, honest, over: saved.over === true && done === MISSIONS.length,
  };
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
  /** What Mitu paints on the placards. */
  setSigns: (signs: number[]) => void;
  /** So many have marched. */
  march: (marchers: number) => void;
  /** So much stands on the form of the candidate. */
  signForm: (signed: Signer[]) => void;
  /** What he takes as his symbol. */
  elect: (symbol: ElectionSymbol) => void;
  /** How his campaign goes. */
  canvass: (campaign: Campaign) => void;
  /** So many false voters are found. */
  catchFalse: (caught: number) => void;
  /** What is built first. */
  startWork: (built: Work) => void;
  /** What he does with the envelope. */
  refuse: (bribe: Refusal) => void;
  /** So many of his answers before the village were honest. */
  answerFor: (honest: number) => void;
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
    const { signs, marchers, signed, symbol, campaign, caught, built, bribe, honest, over } = get();
    const choices = {
      united, promise, relief, kalu, roof, mercy, trap, wronged, sentence, signs, marchers, signed, symbol, campaign,
      caught, built, bribe, honest, over,
    };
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
        over: done === MISSIONS.length,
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
    setSigns: (signs) => change({ signs }),
    march: (marchers) => change({ marchers }),
    signForm: (signed) => change({ signed }),
    elect: (symbol) => change({ symbol }),
    canvass: (campaign) => change({ campaign }),
    catchFalse: (caught) => change({ caught }),
    startWork: (built) => change({ built }),
    refuse: (bribe) => change({ bribe }),
    answerFor: (honest) => change({ honest }),
    restart: (now) => change({ now, step: 0, over: false, finished: null, invited: [] }),
    restore: (saved) => change({ ...complete(saved), open: false, finished: null, invited: [] }),
    forget: () => set({ finished: null }),
    toSave,
  };
});

/** What he has to do now; null = all missions are done. */
export const stepOf = ({ now, step, built, over }: MissionProgress): Step | null =>
  !over && MISSIONS[now].steps[step] ? siteOf(now, step, built) : null;
