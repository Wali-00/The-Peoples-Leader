import { create } from "zustand";
import type { SaveData } from "../game/SaveManager";
import { useHero } from "../game/heroStore";
import { forgetAll } from "../game/learned";
import { useMissions } from "../game/missionStore";
import { forgetStage, reach, stageNow } from "../game/storyStage";

export type Screen = "loading" | "menu" | "cinematic"
  | "game"
  | "village"
  | "exit";
/** The films of the story, each public/video/<name>.mp4. */
export type Film = "opening" | "arrest" | "release";
export type Panel =
  | "load"
  | "settings"
  | "credits"
  | "exitConfirm"
  | "newGame"
  | "save"
  | "player"
  | null;

interface UiState {
  screen: Screen;
  /** Which film the cinematic screen shows. */
  film: Film;
  panel: Panel;
  paused: boolean;
  /** A save chosen in Load Game; the game applies it once the world is ready. */
  pendingSave: SaveData | null;
  /** Counts the starts of the game: a save that is loaded twice begins again, too. */
  start: number;
  /** Short message at the bottom of the screen, e.g. "Game saved". */
  toast: string | null;
  goTo: (screen: Screen) => void;
  playFilm: (film: Film) => void;
  openPanel: (panel: Panel) => void;
  setPaused: (paused: boolean) => void;
  startNewGame: () => void;
  /** Goes on where the player was last. The missions save themselves. */
  resumeStory: () => void;
  /** Straight into ভালোপুর, without the films. */
  enterVillage: () => void;
  loadGame: (save: SaveData) => void;
  /** Builds the present place again. In the village money and missions stay as they are. */
  rebuild: () => void;
  showToast: (text: string) => void;
}

/** Shared UI state for all React screens (Zustand store). */
export const useUi = create<UiState>((set, get) => ({
  screen: "loading",
  film: "opening",
  panel: null,
  paused: false,
  pendingSave: null,
  start: 0,
  toast: null,
  goTo: (screen) => set({ screen, panel: null, paused: false }),
  playFilm: (film) =>
    set({ screen: "cinematic", film, panel: null, paused: false }),
  openPanel: (panel) => set({ panel }),
  setPaused: (paused) => set({ paused, panel: null }),
  // A new story starts with the film; the first fight follows it.
  startNewGame: () => {
    forgetAll();
    forgetStage();
    useHero.getState().restore();
    useMissions.getState().restore();
    set({
      screen: "cinematic",
      film: "opening",
      panel: null,
      paused: false,
      pendingSave: null,
    });
  },
  resumeStory: () => {
    const stage = stageNow();
    if (stage === "arrest" || stage === "release") return get().playFilm(stage);
    set({
      screen: stage === "fight" ? "game" : "village",
      panel: null,
      paused: false,
      pendingSave: null,
    });
  },
  enterVillage: () =>
    set({ screen: "village", panel: null, paused: false, pendingSave: null }),
  // The first chapter is the fight; after it the hero lives in the village.
  loadGame: (save) =>
    set(({ start }) => ({
      screen: save.chapter > 1 ? "village" : "game",
      panel: null,
      paused: false,
      pendingSave: save,
      start: start + 1,
    })),
  rebuild: () =>
    set(({ screen, start, pendingSave }) => ({
      panel: null,
      paused: false,
      // since that save he may have come further
      pendingSave: screen === "village" ? null : pendingSave,
      start: start + 1,
    })),
  showToast: (text) => {
    set({ toast: text });
    setTimeout(
      () => set((s) => (s.toast === text ? { toast: null } : s)),
      2500,
    );
  },
}));

// whichever way he has come there: from now on the story goes on from this part
useUi.subscribe(({ screen, film }) => {
  if (screen === "game") reach("fight");
  else if (screen === "village") reach("village");
  else if (screen === "cinematic" && film !== "opening") reach(film);
});
