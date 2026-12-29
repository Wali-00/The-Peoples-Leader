import { useEffect, useRef, useState } from "react";
import { AudioManager } from "../../audio/AudioManager";
import { Game } from "../../engine/Game";
import { LoadProgress } from "../../engine/LoadProgress";
import { CLICKED, type VisitView } from "../../game/ShopVisit";
import type { VillageLife } from "../../game/VillageLife";
import { openValopur } from "../../game/openValopur";
import type { ValopurWorld } from "../../world/valopur/ValopurWorld";
import { useMissions } from "../../game/missionStore";
import { useNoCursor } from "../useNoCursor";
import { useUi } from "../uiStore";
import { AnswerMenu } from "./AnswerMenu";
import { BudgetMenu } from "./BudgetMenu";
import { ChaseMeter } from "./ChaseMeter";
import { ClothMenu } from "./ClothMenu";
import { DayClock } from "./DayClock";
import { DeskPointer } from "./DeskPointer";
import { FundPanel } from "./FundPanel";
import { HealthBar } from "./HealthBar";
import { LoadMeter } from "./LoadMeter";
import { MenuButton } from "./MenuButton";
import { LoadingCurtain } from "./LoadingCurtain";
import { MiniMap } from "./MiniMap";
import { MissionBadge } from "./MissionBadge";
import { MissionDone } from "./MissionDone";
import { MissionPanel } from "./MissionPanel";
import { MoneyBadge } from "./MoneyBadge";
import { NailMeter } from "./NailMeter";
import { PauseMenu } from "./PauseMenu";
import { PhotoFinder } from "./PhotoFinder";
import { RescuePanel } from "./RescuePanel";
import { SalonMenu } from "./SalonMenu";
import { ShoeMenu } from "./ShoeMenu";
import { SneakMeter } from "./SneakMeter";
import { TeaMenu } from "./TeaMenu";
import { TrapMenu } from "./TrapMenu";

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
  /** Shanto's life, and whether he has just lost a fight. */
  const [life, setLife] = useState({ value: 100, max: 100 });
  const [dead, setDead] = useState(false);
  const { paused, toast } = useUi();
  /** The list of all missions. */
  const list = useMissions((s) => s.open);
  const busy = view !== null && view.part !== "walk";
  /** Only something to click on brings the cursor: a shop, an answer, the map, a menu. */
  const clicks = view?.part === "menu" || paused || map || list || dead;
  /** The mouse belongs to the game: he walks, or a film runs. */
  const plays = village !== null && !clicks;
  const playsRef = useRef(plays);

  useEffect(() => {
    AudioManager.get().stopMusic(); // the places of the village have their own sounds
    const game = new Game(mountRef.current!);
    gameRef.current = game;
    game.input.mayLock = () => playsRef.current;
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
          life = lifeRef.current = opened.life;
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

  const lifeRef = useRef<VillageLife | null>(null);
  const busyRef = useRef(busy);
  const mapRef = useRef(map);
  useEffect(() => {
    busyRef.current = busy || dead;
    mapRef.current = map;
  }, [busy, map, dead]);

  useEffect(() => {
    playsRef.current = plays;
    // out of a shop or a menu the mouse turns the camera again; in them it is free
    if (plays) gameRef.current?.input.lockMouse();
    else document.exitPointerLock?.();
  }, [plays]);
  useNoCursor(!clicks);

  const mayOpen = () =>
    !busyRef.current &&
    !useUi.getState().paused &&
    !mapRef.current &&
    !useMissions.getState().open;

  /** The list of missions: the game waits meanwhile, as with the map. */
  const openList = (open: boolean) => {
    // while he rows, drives the van or works on the roof he cannot choose another mission
    if (open && (!mayOpen() || lifeRef.current?.played)) return;
    useMissions.getState().setOpen(open);
  };

  /** The whole map: the game waits meanwhile, and the mouse is free. */
  const openMap = (open: boolean) => {
    if (open && !mayOpen()) return;
    mapRef.current = open;
    setMap(open);
  };

  useEffect(() => {
    // Esc while the mouse is locked: the browser unlocks it first. Treat that as "pause".
    const onLockChange = () => {
      const locked = !!document.pointerLockElement;
      // the browser was slow, and a menu has opened meanwhile
      if (locked && !playsRef.current) return document.exitPointerLock();
      const ui = useUi.getState();
      if (!locked && playsRef.current && ui.screen === "village") ui.setPaused(true);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "KeyM" && !e.repeat) openMap(!mapRef.current);
      if (e.code === "KeyJ" && !e.repeat) openList(!useMissions.getState().open);
      if (e.key !== "Escape") {
        // a browser that wanted a key or a click first gets it with his next step
        if (playsRef.current) gameRef.current?.input.lockMouse();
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
    village?.life.fight?.tryAgain();
    setDead(false);
  };

  return (
    <>
      <div ref={mountRef} className="game-canvas" />
      {!paused && !view?.film && view?.photos == null && (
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
          {view.part === "menu" && CLICKED.has(view.shop) && <DeskPointer life={village.life} aims={view.photos !== null} />}
          {view.part === "menu" && view.answers && (
            <AnswerMenu
              answers={view.answers}
              onSay={(i) => village.life.answer(i)}
            />
          )}
          {view.part === "menu" && view.budget !== null && (
            <BudgetMenu money={view.budget} onBuy={(bought) => village.life.spend(bought)} />
          )}
          {view.part === "menu" && view.trap && (
            <TrapMenu first={view.trap} onLay={(trap) => village.life.lay(trap)} />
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
          {view?.clock != null && <DayClock minutes={view.clock} />}
          {view?.gap != null && <ChaseMeter gap={view.gap} watched={view.watched} />}
          {view?.rescue && <RescuePanel {...view.rescue} />}
          {view?.fund && <FundPanel {...view.fund} />}
          {view?.load && <LoadMeter {...view.load} />}
          {view?.nailing && <NailMeter {...view.nailing} />}
          {view?.sneak && <SneakMeter {...view.sneak} />}
          <MissionDone />
        </>
      )}
      {village && list && !paused && <MissionPanel onClose={() => openList(false)} />}
      {dead && (
        <div className="death-screen">
          <h1>শান্ত হেরে গেছে</h1>
          <p>{village?.life.fight?.advice}</p>
          <MenuButton bn="আবার চেষ্টা" en="Try again" onClick={tryAgain} />
        </div>
      )}
      {village && view?.failed && !paused && (
        <div className="death-screen">
          <h1>{view.failed.title}</h1>
          <p>{view.failed.text}</p>
          <MenuButton bn="আবার চেষ্টা" en="Try again" onClick={() => village.life.answer(0)} />
        </div>
      )}
      {view?.records && <div className="video-picture">REC</div>}
      {view?.photos != null && <PhotoFinder taken={view.photos} watched={view.watched} />}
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
