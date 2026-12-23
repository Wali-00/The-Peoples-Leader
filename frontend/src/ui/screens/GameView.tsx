import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { Game } from "../../engine/Game";
import { Player } from "../../entities/Player";
import { Character } from "../../entities/Character";
import { Enemy } from "../../entities/Enemy";
import { AudioManager } from "../../audio/AudioManager";
import { FIGHT_PLACES, NAMES } from "../../cinematic/script";
import { GOONS, LESSONS } from "../../game/openingFight";
import { useUi } from "../uiStore";
import { PauseMenu } from "./PauseMenu";
import { HealthBar } from "./HealthBar";
import { MenuButton } from "./MenuButton";

/** Shows the 3D game. Click to control with the mouse; Esc opens the pause menu. */
export function GameView() {
  const mountRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<Game | null>(null);
  const { paused, toast } = useUi();
  const [mouseLocked, setMouseLocked] = useState(false);
  const [life, setLife] = useState({ value: 100, max: 100 });
  const [dead, setDead] = useState(false);
  const [won, setWon] = useState(false);
  const [ready, setReady] = useState(false);
  const [lesson, setLesson] = useState<number | null>(null);

  useEffect(() => {
    AudioManager.get().playMusic("village-field.mp3"); // wind and birds
    const game = new Game(mountRef.current!);
    gameRef.current = game;
    let unsubscribe = () => {};

    game.onPlayerDeath = () => {
      setDead(true);
      document.exitPointerLock?.();
    };
    game.onWave = setLesson;
    game.onFightWon = () => {
      setLesson(null);
      setWon(true);
    };

    const place = (who: keyof typeof FIGHT_PLACES) => {
      const [x, z, turn] = FIGHT_PLACES[who];
      return { position: new THREE.Vector3(x, 0, z), turn };
    };
    const buildScene = async () => {
      await game.loadWorld();
      const shanto = new Player({
        model: "shanto",
        name: "Shanto",
        height: 1.77,
        maxHealth: 100,
        position: place("shanto").position,
      });
      shanto.root.rotation.y = place("shanto").turn;
      const farmer = new Character({
        model: "farmer",
        name: NAMES.farmer,
        height: 1.62,
        position: place("farmer").position,
      });
      farmer.root.rotation.y = place("farmer").turn;
      await game.addCharacter(farmer);
      farmer.setFace("browSad", 1);
      for (const g of GOONS) {
        const { position, turn } = place(g.place);
        const enemy = new Enemy(g.options);
        await game.addEnemy(enemy, position, turn, g.wave);
        enemy.setFace("browDown", 0.8);
      }
      await game.addPlayer(shanto);
      unsubscribe = shanto.health.subscribe((value, max) =>
        setLife({ value, max }),
      );
      // If the player chose a save in Load Game, put the world back to it.
      const save = useUi.getState().pendingSave;
      if (save) {
        game.loadSaveState(save);
        useUi.getState().showToast(`লোড হয়েছে: ${save.name}`);
      }
      await game.warmUp();
      setLesson(0);
      setReady(true);
    };
    buildScene().catch((e) => console.error("Game world failed to load", e));
    game.start();
    return () => {
      unsubscribe();
      AudioManager.get().stopMusic();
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
    setWon(false);
    gameRef.current?.resetFight();
    gameRef.current?.input.lockMouse();
  };

  return (
    <>
      <div ref={mountRef} className="game-canvas" />
      <HealthBar name="শান্ত" value={life.value} max={life.max} />
      {ready && lesson !== null && !dead && !paused && (
        <div className="tutorial" key={lesson}>
          {LESSONS[lesson].map((part, i) =>
            i % 2 ? <b key={i}>{part}</b> : <span key={i}>{part}</span>,
          )}
        </div>
      )}
      {won && !paused && (
        <div className="tutorial">
          রহিম চাচার জমি বেঁচে গেছে! ছয়জনই হেরে গেছে, আর শান্তর লাইফ আবার পূর্ণ।
        </div>
      )}
      {ready && !mouseLocked && !paused && !dead && (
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
      <div className={ready ? "game-curtain open" : "game-curtain"}>
        {!ready && "গ্রাম তৈরি হচ্ছে..."}
      </div>
      {toast && <div className="toast">{toast}</div>}
    </>
  );
}
