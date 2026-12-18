import { useEffect, useRef, useState } from "react";
import { Game } from "../../engine/Game";
import { Player } from "../../entities/Player";
import { AudioManager } from "../../audio/AudioManager";
import { useUi } from "../uiStore";
import { PauseMenu } from "./PauseMenu";

/** Shows the 3D game. Click to control with the mouse; Esc opens the pause menu. */
export function GameView() {
  const mountRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<Game | null>(null);
  const { paused, toast } = useUi();
  const [mouseLocked, setMouseLocked] = useState(false);

  useEffect(() => {
    AudioManager.get().stopMusic();
    const game = new Game(mountRef.current!);
    gameRef.current = game;
    const shanto = new Player({
      model: "remy",
      name: "Shanto",
      height: 1.77,
      hairColor: "#17120e",
    });
    game
      .addPlayer(shanto)
      .then(() => {
        // If the player chose a save in Load Game, put the world back to it.
        const save = useUi.getState().pendingSave;
        if (save) {
          game.loadSaveState(save);
          useUi.getState().showToast(`লোড হয়েছে: ${save.name}`);
        }
      })
      .catch((e) => console.error("Player load failed", e));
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
    // Esc while the mouse is locked: the browser unlocks it first. Treat that as "pause".
    const onLockChange = () => {
      const locked = !!document.pointerLockElement;
      setMouseLocked(locked);
      const ui = useUi.getState();
      if (!locked && !ui.paused && ui.screen === "game") ui.setPaused(true);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      const ui = useUi.getState();
      if (ui.panel) ui.openPanel(null);
      else ui.setPaused(!ui.paused);
    };
    document.addEventListener("pointerlockchange", onLockChange);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerlockchange", onLockChange);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  const resume = () => {
    useUi.getState().setPaused(false);
    gameRef.current?.input.lockMouse(); // the Resume click lets us lock the mouse again
  };

  return (
    <>
      <div ref={mountRef} className="game-canvas" />
      {!mouseLocked && !paused && (
        <div className="click-hint">
          মাউস দিয়ে ক্যামেরা ঘোরাতে স্ক্রিনে ক্লিক করুন
        </div>
      )}
      <div className="controls-help">
        <b>W A S D</b> হাঁটা · <b>Shift</b> দৌড় · <b>Space</b> লাফ ·{" "}
        <b>মাউস</b> ক্যামেরা · <b>Esc</b> বিরতি
      </div>
      {paused && (
        <PauseMenu
          getState={() => gameRef.current!.getSaveState()}
          onResume={resume}
        />
      )}
      {toast && <div className="toast">{toast}</div>}
    </>
  );
}
