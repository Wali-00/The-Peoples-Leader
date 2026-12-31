import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { Game } from "../../engine/Game";
import { LoadProgress } from "../../engine/LoadProgress";
import { Player } from "../../entities/Player";
import { Character } from "../../entities/Character";
import { Enemy } from "../../entities/Enemy";
import { AudioManager } from "../../audio/AudioManager";
import { FIGHT_PLACES, NAMES } from "../../cinematic/script";
import { GOONS, type GoonId } from "../../game/openingFight";
import { Tutorial, type TutorialView } from "../../game/Tutorial";
import { VillageWorld } from "../../world/VillageWorld";
import { useNoCursor } from "../useNoCursor";
import { useUi } from "../uiStore";
import { PauseMenu } from "./PauseMenu";
import { HealthBar } from "./HealthBar";
import { LoadingCurtain } from "./LoadingCurtain";
import { MenuButton } from "./MenuButton";
import { TutorialOverlay } from "./TutorialOverlay";

/** About so many files make the place of the fight. */
const FILES = 60;

/**
 * Shows the 3D game: the first fight, which teaches the player to fight.
 * Click to control with the mouse; Esc opens the pause menu.
 */
export function GameView() {
  const mountRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<Game | null>(null);
  const { paused, toast } = useUi();
  const [life, setLife] = useState({ value: 100, max: 100 });
  const [dead, setDead] = useState(false);
  const [ready, setReady] = useState(false);
  const [progress, setProgress] = useState(0);
  const tutorialRef = useRef<Tutorial | null>(null);
  const [view, setView] = useState<TutorialView | null>(null);

  useEffect(() => {
    AudioManager.get().playMusic("village-field.mp3"); // wind and birds
    const game = new Game(mountRef.current!);
    gameRef.current = game;
    game.input.mayLock = () => !useUi.getState().paused && !game.hero?.isDead;
    game.onGraphicsLost = () => useUi.getState().rebuild();
    let unsubscribe = () => {};
    const loading = new LoadProgress(FILES, setProgress);

    game.onPlayerDeath = () => {
      setDead(true);
      document.exitPointerLock?.();
    };

    const place = (who: keyof typeof FIGHT_PLACES) => {
      const [x, z, turn] = FIGHT_PLACES[who];
      return { position: new THREE.Vector3(x, 0, z), turn };
    };
    const buildScene = async () => {
      await game.loadWorld(VillageWorld.create);
      const shanto = new Player({
        model: "shanto",
        name: "Shanto",
        height: 1.77,
        maxHealth: 100,
        death: "front",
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
      const goons = {} as Record<GoonId, Enemy>;
      for (const id of Object.keys(GOONS) as GoonId[]) {
        const { position, turn } = place(id);
        goons[id] = new Enemy(GOONS[id]);
        await game.addEnemy(goons[id], position, turn);
        goons[id].setFace("browDown", 0.8);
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
      await game.warmUp(loading.prepare);
      loading.stop();
      if (gameRef.current !== game) return;
      // After the tutorial the story goes on in the night bazaar.
      const tutorial = new Tutorial(game, shanto, goons, setView, () =>
        useUi.getState().playFilm("arrest"),
      );
      tutorialRef.current = tutorial;
      game.director = tutorial;
      game.start();
      setReady(true);
    };
    // React opens and closes every screen once on trial (StrictMode); do not load for that
    const soon = setTimeout(() => {
      buildScene().catch((e) => console.error("Game world failed to load", e));
    });
    return () => {
      clearTimeout(soon);
      unsubscribe();
      loading.stop();
      AudioManager.get().stopMusic();
      AudioManager.get().stopVoice();
      game.dispose();
      gameRef.current = null;
    };
  }, []);

  useEffect(() => {
    gameRef.current?.setPaused(paused);
    AudioManager.get().pauseVoice(paused);
  }, [paused]);

  useEffect(() => {
    // Esc while the mouse is locked: the browser unlocks it first. Treat that as "pause".
    const onLockChange = () => {
      const locked = !!document.pointerLockElement;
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
      if (!gameRef.current?.director) return; // still loading
      if (e.key !== "Escape") {
        // a browser that wanted a key or a click first gets it with his next step
        gameRef.current.input.lockMouse();
        return;
      }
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

  // the mouse only turns the camera here; the menus need the cursor
  useNoCursor(!paused && !dead);
  const plays = ready && !paused && !dead;
  useEffect(() => {
    if (plays) gameRef.current?.input.lockMouse();
    else document.exitPointerLock?.();
  }, [plays]);

  const resume = () => {
    useUi.getState().setPaused(false);
    gameRef.current?.input.lockMouse(); // the Resume click lets us lock the mouse again
  };

  const tryAgain = () => {
    setDead(false);
    tutorialRef.current?.tryAgain();
    gameRef.current?.input.lockMouse();
  };

  return (
    <>
      <div ref={mountRef} className="game-canvas" />
      {!view?.film && (
        <HealthBar name="শান্ত" value={life.value} max={life.max} />
      )}
      {ready && view && !dead && !paused && <TutorialOverlay view={view} />}
      {view?.free && (
        <div className="controls-help">
          <b>W A S D</b> হাঁটা · <b>Shift</b> দৌড় · <b>Space</b> লাফ ·{" "}
          <b>LMB</b> ঘুষি, দুবারে কম্বো, চেপে লাথি · <b>RMB</b> ব্লক · <b>Esc</b> বিরতি
        </div>
      )}
      {dead && (
        <div className="death-screen">
          <h1>শান্ত হেরে গেছে</h1>
          <p>লাইফ শেষ। আবার চেষ্টা করো, এবার মাউসের ডান বোতাম (RMB) চেপে ব্লক করো।</p>
          <MenuButton bn="আবার চেষ্টা" en="Try again" onClick={tryAgain} />
        </div>
      )}
      {paused && (
        <PauseMenu
          getState={() => gameRef.current!.getSaveState()}
          onResume={resume}
        />
      )}
      <LoadingCurtain
        picture="load-fight.webp"
        title="প্রথম লড়াই"
        text="গ্রামের মাঠ তৈরি হচ্ছে..."
        progress={progress}
        done={ready}
      />
      {toast && <div className="toast">{toast}</div>}
    </>
  );
}
