import { MISSIONS } from "./missions/missions";
import type { SaveData } from "./SaveManager";

/** Where a save goes on. After the first fight that is the village; its missions have letters. */
export const savePlace = ({ chapter, mission }: SaveData): string =>
  chapter > 1
    ? `ভালোপুর · মিশন ${MISSIONS[mission - 1]?.letter ?? mission}`
    : `অধ্যায় ${chapter} · মিশন ${mission}`;
