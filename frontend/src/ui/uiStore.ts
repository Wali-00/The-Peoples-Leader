import { create } from "zustand";
import type { SaveData } from "../game/SaveManager";

export type Screen = "loading" | "menu" | "cinematic" | "game" | "exit";
/** The films of the story, each public/video/<name>.mp4. */
export type Film = "opening" | "arrest" | "release";
export type Panel =
  | "load"
  | "settings"
  | "credits"
  | "exitConfirm"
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
  /** Short message at the bottom of the screen, e.g. "Game saved". */
  toast: string | null;
  goTo: (screen: Screen) => void;
  playFilm: (film: Film) => void;
  openPanel: (panel: Panel) => void;
  setPaused: (paused: boolean) => void;
  startNewGame: () => void;
  loadGame: (save: SaveData) => void;
  showToast: (text: string) => void;
}

/** Shared UI state for all React screens (Zustand store). */
export const useUi = create<UiState>((set) => ({
  screen: "loading",
  film: "opening",
  panel: null,
  paused: false,
  pendingSave: null,
  toast: null,
  goTo: (screen) => set({ screen, panel: null, paused: false }),
  playFilm: (film) =>
    set({ screen: "cinematic", film, panel: null, paused: false }),
  openPanel: (panel) => set({ panel }),
  setPaused: (paused) => set({ paused, panel: null }),
  // A new story starts with the film; the first fight follows it.
  startNewGame: () =>
    set({
      screen: "cinematic",
      film: "opening",
      panel: null,
      paused: false,
      pendingSave: null,
    }),
  loadGame: (save) =>
    set({ screen: "game", panel: null, paused: false, pendingSave: save }),
  showToast: (text) => {
    set({ toast: text });
    setTimeout(
      () => set((s) => (s.toast === text ? { toast: null } : s)),
      2500,
    );
  },
}));
