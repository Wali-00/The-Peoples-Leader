import { create } from "zustand";
import type { SaveData } from "../game/SaveManager";

export type Screen = "loading" | "menu" | "cinematic" | "game" | "exit";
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
  panel: Panel;
  paused: boolean;
  /** A save chosen in Load Game; the game applies it once the world is ready. */
  pendingSave: SaveData | null;
  /** Short message at the bottom of the screen, e.g. "Game saved". */
  toast: string | null;
  goTo: (screen: Screen) => void;
  openPanel: (panel: Panel) => void;
  setPaused: (paused: boolean) => void;
  startNewGame: () => void;
  loadGame: (save: SaveData) => void;
  showToast: (text: string) => void;
}

/** Shared UI state for all React screens (Zustand store). */
export const useUi = create<UiState>((set) => ({
  screen: "loading",
  panel: null,
  paused: false,
  pendingSave: null,
  toast: null,
  goTo: (screen) => set({ screen, panel: null, paused: false }),
  openPanel: (panel) => set({ panel }),
  setPaused: (paused) => set({ paused, panel: null }),
  // A new story starts with the film; the film then goes on to the game.
  startNewGame: () =>
    set({ screen: "cinematic", panel: null, paused: false, pendingSave: null }),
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
