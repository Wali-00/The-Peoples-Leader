import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { Game } from "../../engine/Game";
import { Player } from "../../entities/Player";
import { Enemy } from "../../entities/Enemy";
import { AudioManager } from "../../audio/AudioManager";
import { useUi } from "../uiStore";
import { PauseMenu } from "./PauseMenu";
import { HealthBar } from "./HealthBar";
import { MenuButton } from "./MenuButton";

/** Practice goons for Part 4. The real six come with Mission 1. */
const PRACTICE_ENEMIES = [
  {
    name: "গুন্ডা ১",
    model: "ch22" as const,
    at: new THREE.Vector3(-1.4, 0, 5),
  },
  {
    name: "গুন্ডা ২",
    model: "ch37" as const,
    at: new THREE.Vector3(1.6, 0, 6.5),
  },
];

/** Shows the 3D game. Click to control with the mouse; Esc opens the pause menu. */
export function GameView() {
  const mountRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<Game | null>(null);
  const { paused, toast } = useUi();
  const [mouseLocked, setMouseLocked] = useState(false);
  const [life, setLife] = useState({ value: 100, max: 100 });
  const [dead, setDead] = useState(false);

  useEffect(() => {
    AudioManager.get().stopMusic();
    const game = new Game(mountRef.current!);
    gameRef.current = game;
    let unsubscribe = () => {};

    game.onPlayerDeath = () => {
      setDead(true);
      document.exitPointerLock?.();
    };
    game.onFightWon = () => {
      useUi
        .getState()
        .showToast("জিতেছ! লাইফ আবার পূর্ণ। ৩ সেকেন্ড পর আবার অনুশীলন।");
      setTimeout(() => gameRef.current?.resetFight(), 3000);
    };

    const shanto = new Player({
      model: "remy",
      name: "Shanto",
      height: 1.77,
      hairColor: "#17120e",
      maxHealth: 100,
    });
    game
      .addPlayer(shanto)
      .then(async () => {
        unsubscribe = shanto.health.subscribe((value, max) =>
          setLife({ value, max }),
        );
        for (const e of PRACTICE_ENEMIES) {
          await game.addEnemy(
            new Enemy({
              model: e.model,
              name: e.name,
              height: 1.8,
              maxHealth: 60,
            }),
            e.at,
            Math.PI,
          );
        }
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
      unsubscribe();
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
      if (
        !locked &&
        !ui.paused &&
        ui.screen === "game" &&
        !gameRef.current?.hero?.isDead
      )
        ui.setPaused(true);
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

  const tryAgain = () => {
    setDead(false);
    gameRef.current?.resetFight();
    gameRef.current?.input.lockMouse();
  };

  return (
    <>
      <div ref={mountRef} className="game-canvas" />
      <HealthBar name="শান্ত" value={life.value} max={life.max} />
      {!mouseLocked && !paused && !dead && (
        <div className="click-hint">
          মাউস দিয়ে ক্যামেরা ঘোরাতে স্ক্রিনে ক্লিক করুন
        </div>
      )}
      <div className="controls-help">
        <b>W A S D</b> হাঁটা · <b>Shift</b> দৌড় · <b>Space</b> লাফ ·{" "}
        <b>1 2 3</b> ঘুষি · <b>4</b> লাথি · <b>5</b> ব্লক · <b>Esc</b> বিরতি
      </div>
      {dead && (
        <div className="death-screen">
          <h1>শান্ত হেরে গেছে</h1>
          <p>লাইফ শেষ। আবার চেষ্টা করো, এবার ব্লক (5) ব্যবহার করো।</p>
          <MenuButton bn="আবার চেষ্টা" en="Try again" onClick={tryAgain} />
        </div>
      )}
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
