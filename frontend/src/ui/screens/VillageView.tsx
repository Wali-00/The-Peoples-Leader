import { useEffect, useRef, useState } from "react";
import { AudioManager } from "../../audio/AudioManager";
import { Game } from "../../engine/Game";
import { LoadProgress } from "../../engine/LoadProgress";
import type { VisitView } from "../../game/ShopVisit";
import type { VillageLife } from "../../game/VillageLife";
import { openValopur } from "../../game/openValopur";
import type { ValopurWorld } from "../../world/valopur/ValopurWorld";
import { useMissions } from "../../game/missionStore";
import { useUi } from "../uiStore";
import { AnswerMenu } from "./AnswerMenu";
import { ClothMenu } from "./ClothMenu";
import { DeskPointer } from "./DeskPointer";
import { HealthBar } from "./HealthBar";
import { MenuButton } from "./MenuButton";
import { LoadingCurtain } from "./LoadingCurtain";
import { MiniMap } from "./MiniMap";
import { MissionBadge } from "./MissionBadge";
import { MissionDone } from "./MissionDone";
import { MissionPanel } from "./MissionPanel";
import { MoneyBadge } from "./MoneyBadge";
import { PauseMenu } from "./PauseMenu";
import { SalonMenu } from "./SalonMenu";
import { ShoeMenu } from "./ShoeMenu";
import { TeaMenu } from "./TeaMenu";

/** About so many files make the village. */
const FILES = 500;
/** The name of a key in a hint, a letter or a number: it is drawn as a key. */
const KEY_NAME = /\b([A-Z]|[1-5])\b/;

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
  /** The cursor is hidden and the mouse turns the camera. */
  const [locked, setLocked] = useState(false);
  /** Shanto's life, and whether he has just lost a fight. */
  const [life, setLife] = useState({ value: 100, max: 100 });
  const [dead, setDead] = useState(false);
  const { paused, toast } = useUi();
  /** The list of all missions. */
  const list = useMissions((s) => s.open);
  const busy = view !== null && view.part !== "walk";
  /** He walks about, and nothing on the screen needs the cursor. */
  const walks = village !== null && !busy && !paused && !map && !list && !dead;
  const walksRef = useRef(walks);

  useEffect(() => {
    AudioManager.get().stopMusic(); // the places of the village have their own sounds
    const game = new Game(mountRef.current!);
    gameRef.current = game;
    game.input.mayLock = () => walksRef.current;
    game.onGraphicsLost = () => useUi.getState().rebuild();
    game.onPlayerDeath = () => setDead(true);
    let life: VillageLife | null = null;
    const loading = new LoadProgress(FILES, setProgress);
    // React opens and closes every screen once on trial (StrictMode); do not load for that
    const soon = setTimeout(() => {
      openValopur(game, setView, loading.prepare)
        .then((opened) => {
          loading.stop();
          if (gameRef.current !== game) return opened.life.dispose();
          life = opened.life;
          game.hero!.health.subscribe((value, max) => setLife({ value, max }));
          game.start();
          setVillage({ game, ...opened });
        })
        .catch((e) => console.error("Valopur failed to load", e));
    });
    return () => {
      clearTimeout(soon);
      loading.stop();
      useMissions.getState().setOpen(false);
      AudioManager.get().stopVoice();
      life?.dispose();
      game.dispose();
      gameRef.current = null;
    };
  }, []);

  useEffect(() => {
    gameRef.current?.setPaused(paused || map || list);
    AudioManager.get().pauseVoice(paused);
    if (paused) AudioManager.get().hushPlaces();
  }, [paused, map, list]);

  useEffect(() => {
    // the game itself opens the list when Shanto has got up
    if (list) document.exitPointerLock?.();
  }, [list]);

  const busyRef = useRef(busy);
  const mapRef = useRef(map);
  useEffect(() => {
    busyRef.current = busy || dead;
    mapRef.current = map;
  }, [busy, map, dead]);

  useEffect(() => {
    walksRef.current = walks;
    // out of a shop, a film or a menu the mouse turns the camera again; in them it is free
    if (walks) gameRef.current?.input.lockMouse();
    else document.exitPointerLock?.();
  }, [walks]);

  const mayOpen = () =>
    !busyRef.current &&
    !useUi.getState().paused &&
    !mapRef.current &&
    !useMissions.getState().open;

  /** The list of missions: the game waits meanwhile, as with the map. */
  const openList = (open: boolean) => {
    if (open && !mayOpen()) return;
    useMissions.getState().setOpen(open);
  };

  /** The whole map: the game waits meanwhile, and the mouse is free. */
  const openMap = (open: boolean) => {
    if (open && !mayOpen()) return;
    mapRef.current = open;
    setMap(open);
    if (open) document.exitPointerLock?.();
  };

  useEffect(() => {
    // Esc while the mouse is locked: the browser unlocks it first. Treat that as "pause".
    const onLockChange = () => {
      const locked = !!document.pointerLockElement;
      setLocked(locked);
      // the browser was slow, and a menu has opened meanwhile
      if (locked && !walksRef.current) return document.exitPointerLock();
      const ui = useUi.getState();
      const director = gameRef.current?.director;
      // not when a film has just begun: this page hears of that a moment later than the mouse
      const free = director && !director.shows && (!director.holdsHero || director.looksAt);
      const reading = mapRef.current || useMissions.getState().open;
      // while he falls asleep or is in a film, the game itself has let the mouse go
      const lost = !locked && walksRef.current;
      if (lost && free && !reading && !ui.paused && ui.screen === "village")
        ui.setPaused(true);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "KeyM" && !e.repeat) openMap(!mapRef.current);
      if (e.code === "KeyJ" && !e.repeat) openList(!useMissions.getState().open);
      if (e.key !== "Escape") {
        // a browser that wanted a key or a click first gets it with his next step
        if (walksRef.current) gameRef.current?.input.lockMouse();
        return;
      }
      if (!gameRef.current?.director) return; // still loading
      if (mapRef.current) return openMap(false);
      if (useMissions.getState().open) return openList(false);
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
  };

  const tryAgain = () => {
    village?.life.night.tryAgain();
    setDead(false);
  };

  return (
    <>
      <div ref={mountRef} className="game-canvas" />
      {!paused && !view?.film && (
        <>
          <HealthBar name="শান্ত" {...life} />
          <MoneyBadge />
        </>
      )}
      {village && view && !paused && (
        <>
          {view.hint && (
            <div className="tutorial">
              {view.hint.split(KEY_NAME).map((part, i) => (i % 2 ? <kbd key={i}>{part}</kbd> : part))}
            </div>
          )}
          {view.part === "menu" && view.shop === "desk" && (
            <DeskPointer desk={village.life.papers.desk} />
          )}
          {view.part === "menu" && view.shop === "trunk" && (
            <DeskPointer desk={village.life.land.trunkScene} />
          )}
          {view.part === "menu" && view.answers && (
            <AnswerMenu
              answers={view.answers}
              onSay={(i) => village.life.land.boatmanScene.answer(i)}
            />
          )}
          {view.map && (
            <figure className="deed-map">
              <img src={view.map} alt="দলিলের নকশা" />
              <figcaption>দলিলের নকশা</figcaption>
            </figure>
          )}
        </>
      )}
      {/* hidden, not gone, while he is served or the game waits: the choice of the player stays */}
      {village && (view?.part === "menu" || view?.part === "work") && (
        <div hidden={paused || view.part === "work"}>
          {view.shop === "salon" && <SalonMenu visit={village.life.salon} />}
          {view.shop === "cloth" && <ClothMenu visit={village.life.cloth} />}
          {view.shop === "shoes" && <ShoeMenu visit={village.life.shoes} />}
          {view.shop === "tea" && <TeaMenu visit={village.life.tea} />}
        </div>
      )}
      {village && (
        <MissionBadge shown={!busy && !paused && !dead} onOpen={() => openList(true)} />
      )}
      {village && !busy && !paused && !dead && (
        <>
          <MiniMap {...village} open={map} onOpen={openMap} />
          <MissionDone />
        </>
      )}
      {walks && !locked && (
        <div className="mouse-hint">চারদিকে দেখতে একবার ক্লিক করো</div>
      )}
      {village && list && !paused && <MissionPanel onClose={() => openList(false)} />}
      {dead && (
        <div className="death-screen">
          <h1>শান্ত হেরে গেছে</h1>
          <p>ওরা চারজন, জোরে মারে। আগে ব্লক করো, তারপর সুযোগ বুঝে লাথি মারো।</p>
          <MenuButton bn="আবার চেষ্টা" en="Try again" onClick={tryAgain} />
        </div>
      )}
      {view?.records && <div className="video-picture">REC</div>}
      <div className={view?.film ? "film-bars on" : "film-bars"} />
      {view?.line && (
        <div className="cinematic-line game-line">
          <b>{view.line.name}:</b> {view.line.text}
        </div>
      )}
      <div className={view?.black ? "film-black on" : "film-black"}>
        {view?.card && <span>{view.card}</span>}
      </div>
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
