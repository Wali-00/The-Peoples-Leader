import { type MissionProgress, useMissions } from "./missionStore";

/** The parts of the story in their order. In the village the missions keep their own progress. */
export type Stage = "fight" | "arrest" | "release" | "village";

const KEY = "tpl.stage";
const STAGES: Stage[] = ["fight", "arrest", "release", "village"];

const begun = ({ shown, done, step }: MissionProgress): boolean => shown || done > 0 || step > 0;

/** The part in which the player was last; null = there is no game to go on with. */
export function stageNow(): Stage | null {
  const saved = STAGES.find((stage) => stage === localStorage.getItem(KEY));
  // older games have only saved their missions
  return saved ?? (begun(useMissions.getState()) ? "village" : null);
}

export function reach(stage: Stage): void {
  localStorage.setItem(KEY, stage);
}

/** A new game begins. */
export function forgetStage(): void {
  localStorage.removeItem(KEY);
}
