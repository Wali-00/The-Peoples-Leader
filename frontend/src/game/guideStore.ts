import { create } from "zustand";
import { LANDMARKS } from "../world/valopur/places";
import type { Point } from "../world/valopur/plan";

/** Where the round map leads Shanto. */
export interface Target {
  name: string;
  icon: string;
  at: Point;
}

/** A red disc on both maps where a mission goes on. */
export interface Sign {
  letter: string;
  at: Point;
  place: string;
}

interface GuideState {
  target: Target | null;
  /** While a scene knows it better than the plan of the mission; null = the plan is right. */
  signs: Sign[] | null;
  setSigns: (signs: Sign[] | null) => void;
  /**
   * Shows the way to a place: the id of a landmark, or any point of the village.
   * Missions call this too, e.g. guide.lead("mosque").
   */
  lead: (to: string | Target) => void;
  /** He is there, or does not want to go any more. */
  stop: () => void;
}

export const useGuide = create<GuideState>((set) => ({
  target: null,
  signs: null,
  setSigns: (signs) => set({ signs }),
  lead: (to) => {
    if (typeof to !== "string") return set({ target: to });
    const place = LANDMARKS.find(({ id }) => id === to);
    if (place)
      set({ target: { name: place.name, icon: place.icon, at: place.door } });
  },
  stop: () => set({ target: null }),
}));
