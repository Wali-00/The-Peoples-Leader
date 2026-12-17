import { useEffect, useRef } from "react";
import { Game } from "../../engine/Game";
import { Character } from "../../entities/Character";
import { AudioManager } from "../../audio/AudioManager";
import { useUi } from "../uiStore";
import { PauseMenu } from "./PauseMenu";

/** Shows the 3D game. Esc opens the pause menu. */
export function GameView() {
  const mountRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<Game | null>(null);
  const { paused, toast } = useUi();

  useEffect(() => {
    AudioManager.get().stopMusic();
    const game = new Game(mountRef.current!);
    gameRef.current = game;
    const rafi = new Character({ model: "remy", height: 1.77 });
    game
      .addCharacter(rafi, true)
      .then(() => {
        // If the player chose a save in Load Game, put the world back to it.
        const save = useUi.getState().pendingSave;
        if (save) {
          game.loadSaveState(save);
          useUi.getState().showToast(`লোড হয়েছে: ${save.name}`);
        }
      })
      .catch((e) => console.error("Character load failed", e));
    game.start();
    return () => {
      game.dispose();
      gameRef.current = null;
    };
  }, []);

  useEffect(() => {
    gameRef.current?.setPaused(paused);
  }, [paused]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      const ui = useUi.getState();
      if (ui.panel) ui.openPanel(null);
      else ui.setPaused(!ui.paused);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <>
      <div ref={mountRef} className="game-canvas" />
      <div className="hud-hint">Esc: থামাও / সেভ</div>
      {paused && <PauseMenu getState={() => gameRef.current!.getSaveState()} />}
      {toast && <div className="toast">{toast}</div>}
    </>
  );
}
