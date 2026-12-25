import { useEffect, useRef, useState } from "react";
import { AudioManager } from "../../audio/AudioManager";
import { Game } from "../../engine/Game";
import { LoadProgress } from "../../engine/LoadProgress";
import type { VisitView } from "../../game/ShopVisit";
import type { VillageLife } from "../../game/VillageLife";
import { openValopur } from "../../game/openValopur";
import type { ValopurWorld } from "../../world/valopur/ValopurWorld";
import { useUi } from "../uiStore";
import { ClothMenu } from "./ClothMenu";
import { HealthBar } from "./HealthBar";
import { LoadingCurtain } from "./LoadingCurtain";
import { MiniMap } from "./MiniMap";
import { MoneyBadge } from "./MoneyBadge";
import { PauseMenu } from "./PauseMenu";
import { SalonMenu } from "./SalonMenu";
import { ShoeMenu } from "./ShoeMenu";
import { TeaMenu } from "./TeaMenu";

/** About so many files make the village. */
const FILES = 500;

interface Village {
  game: Game;
  life: VillageLife;
  world: ValopurWorld;
}

/** ভালোপুর: the part of the game where the player walks freely. */
export function VillageView() {
  const mountRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<Game | null>(null);
  const [village, setVillage] = useState<Village | null>(null);
  const [progress, setProgress] = useState(0);
  const [map, setMap] = useState(false);
  const [view, setView] = useState<VisitView | null>(null);
  const { paused, toast } = useUi();
  const busy = view !== null && view.part !== "walk";

  useEffect(() => {
    AudioManager.get().stopMusic(); // the places of the village have their own sounds
    const game = new Game(mountRef.current!);
    gameRef.current = game;
    let life: VillageLife | null = null;
    const loading = new LoadProgress(FILES, setProgress);
    // React opens and closes every screen once on trial (StrictMode); do not load for that
    const soon = setTimeout(() => {
      openValopur(game, setView, loading.prepare)
        .then((opened) => {
          loading.stop();
          if (gameRef.current !== game) return;
          life = opened.life;
          game.start();
          setVillage({ game, ...opened });
        })
        .catch((e) => console.error("Valopur failed to load", e));
    });
    return () => {
      clearTimeout(soon);
      loading.stop();
      life?.dispose();
      game.dispose();
      gameRef.current = null;
    };
  }, []);

  useEffect(() => {
    gameRef.current?.setPaused(paused || map);
  }, [paused, map]);

  const busyRef = useRef(busy);
  const mapRef = useRef(map);
  useEffect(() => {
    busyRef.current = busy;
    mapRef.current = map;
  }, [busy, map]);

  /** The whole map: the game waits meanwhile, and the mouse is free. */
  const openMap = (open: boolean) => {
    if (open && (busyRef.current || useUi.getState().paused)) return;
    mapRef.current = open;
    setMap(open);
    if (open) document.exitPointerLock?.();
    else gameRef.current?.input.lockMouse();
  };

  useEffect(() => {
    // Esc while the mouse is locked: the browser unlocks it first. Treat that as "pause".
    const onLockChange = () => {
      const locked = !!document.pointerLockElement;
      const ui = useUi.getState();
      const director = gameRef.current?.director;
      const free = director && (!director.holdsHero || director.looksAt);
      if (!locked && free && !mapRef.current && !ui.paused && ui.screen === "village")
        ui.setPaused(true);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "KeyM" && !e.repeat) openMap(!mapRef.current);
      if (e.key !== "Escape") return;
      if (mapRef.current) return openMap(false);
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
    if (!busyRef.current) gameRef.current?.input.lockMouse();
  };

  return (
    <>
      <div ref={mountRef} className="game-canvas" />
      {!paused && (
        <>
          <HealthBar name="শান্ত" value={100} max={100} />
          <MoneyBadge />
        </>
      )}
      {village && view && !paused && (
        <>
          {view.hint && <div className="tutorial">{view.hint}</div>}
          {view.part === "menu" && view.shop === "salon" && (
            <SalonMenu visit={village.life.salon} />
          )}
          {view.part === "menu" && view.shop === "cloth" && (
            <ClothMenu visit={village.life.cloth} />
          )}
          {view.part === "menu" && view.shop === "shoes" && (
            <ShoeMenu visit={village.life.shoes} />
          )}
          {view.part === "menu" && view.shop === "tea" && (
            <TeaMenu visit={village.life.tea} />
          )}
        </>
      )}
      {village && !busy && !paused && (
        <MiniMap {...village} open={map} onOpen={openMap} />
      )}
      <div className={view?.black ? "film-black on" : "film-black"} />
      {paused && (
        <PauseMenu
          getState={() => gameRef.current!.getSaveState()}
          onResume={resume}
        />
      )}
      <LoadingCurtain
        picture="load-valopur.webp"
        title="ভালোপুর"
        text="গ্রাম তৈরি হচ্ছে..."
        progress={progress}
        done={village !== null}
      />
      {toast && <div className="toast">{toast}</div>}
    </>
  );
}
