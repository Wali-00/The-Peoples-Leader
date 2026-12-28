import { useEffect, useRef, useState } from "react";
import { AudioManager } from "../../audio/AudioManager";
import {
  ARREST_LINES,
  lineAt,
  LINES,
  type Line,
  RELEASE_LINES,
} from "../../cinematic/script";
import { SettingsManager } from "../../game/SettingsManager";
import { type Film, useUi } from "../uiStore";
import { useNoCursor } from "../useNoCursor";
import { LoadingCurtain } from "./LoadingCurtain";

/** So many seconds of a film must be there before it starts. */
const AHEAD = 12;

/** The cursor disappears when the mouse has been still for so many ms. */
const STILL = 1800;

/** What is said in each film, its name, and what follows it. */
const FILMS: Record<Film, { lines: Line[]; title: string; next: () => void }> = {
  // the fight begins right where the opening stops
  opening: {
    lines: LINES,
    title: "জনতার নেতা",
    next: () => useUi.getState().goTo("game"),
  },
  // that evening in the bazaar; the 103 days in jail come after it, and the next film tells of them
  arrest: {
    lines: ARREST_LINES,
    title: "রাতের বাজার",
    next: () => useUi.getState().playFilm("release"),
  },
  // he comes home to his village: from here the player walks freely
  release: {
    lines: RELEASE_LINES,
    title: "মুক্তি",
    next: () => useUi.getState().goTo("village"),
  },
};

/** Plays a film of the story. It can be skipped. */
export function CinematicScreen() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const film = useUi((s) => s.film);
  const { lines, title, next } = FILMS[film];
  const [line, setLine] = useState<Line | null>(null);
  const [needsClick, setNeedsClick] = useState(false);
  /** How much of its beginning is there, 0..1; from 1 on the film runs. */
  const [ready, setReady] = useState({ film, part: 0 });
  /** The mouse has just been moved: he wants to press Skip. */
  const [moves, setMoves] = useState(false);
  useNoCursor(!moves && !needsClick);
  const loaded = ready.film === film ? ready.part : 0;

  useEffect(() => {
    const video = videoRef.current!;
    AudioManager.get().stopMusic();
    document.exitPointerLock?.(); // after a fight: the Skip button may need the mouse
    const settings = SettingsManager.get();
    const applyVolume = () => {
      video.volume = Math.min(1, settings.value.master);
    };
    applyVolume();
    const unsubscribe = settings.subscribe(applyVolume);
    // The film starts when enough of it is there, so it does not stop again.
    const begin = () => {
      clearInterval(watch);
      setReady({ film, part: 1 });
      // If the browser wants a click before it plays sound, ask for one.
      video.play().catch((e: DOMException) => {
        if (e.name === "NotAllowedError") setNeedsClick(true);
      });
    };
    const watch = setInterval(() => {
      const { buffered, readyState, duration } = video;
      const there = buffered.length > 0 ? buffered.end(0) : 0;
      const part = there / Math.min(AHEAD, duration || AHEAD);
      if (part >= 1 || readyState === video.HAVE_ENOUGH_DATA) begin();
      else setReady({ film, part: Math.min(0.99, part) });
    }, 150);

    let request = 0;
    const tick = () => {
      setLine(lineAt(video.currentTime, lines));
      request = requestAnimationFrame(tick);
    };
    request = requestAnimationFrame(tick);

    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return; // still held down from the fight
      if (["Escape", "Enter", "Space"].includes(e.code)) {
        e.preventDefault();
        next();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      clearInterval(watch);
      cancelAnimationFrame(request);
      window.removeEventListener("keydown", onKey);
      unsubscribe();
      video.pause();
    };
  }, [film, lines, next]);

  useEffect(() => {
    let timer = 0;
    const onMove = (e: MouseEvent) => {
      if (Math.abs(e.movementX) + Math.abs(e.movementY) < 2) return; // the table shook
      setMoves(true);
      clearTimeout(timer);
      timer = setTimeout(() => setMoves(false), STILL);
    };
    window.addEventListener("mousemove", onMove);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("mousemove", onMove);
    };
  }, []);

  const start = () => {
    setNeedsClick(false);
    void videoRef.current?.play();
  };

  return (
    <div className="cinematic">
      <video
        ref={videoRef}
        src={`${import.meta.env.BASE_URL}video/${film}.mp4`}
        playsInline
        preload="auto"
        onEnded={next}
        onError={next} // no film: do not leave a black screen
      />
      {line && (
        <div className="cinematic-line">
          <b>{line.name}:</b> {line.text}
        </div>
      )}
      <LoadingCurtain
        picture={`load-${film}.webp`}
        title={title}
        text="দৃশ্য লোড হচ্ছে..."
        progress={loaded}
        done={loaded === 1}
      />
      {needsClick && (
        <button className="cinematic-start" onClick={start}>
          ভিডিও শুরু করতে ক্লিক করুন
        </button>
      )}
      <button className="cinematic-skip" onClick={next}>
        এড়িয়ে যান · Skip <kbd>Esc</kbd>
      </button>
    </div>
  );
}
