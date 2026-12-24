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

/** What is said in each film, and what follows it. */
const FILMS: Record<Film, { lines: Line[]; next: () => void }> = {
  // the fight begins right where the opening stops
  opening: { lines: LINES, next: () => useUi.getState().goTo("game") },
  // 103 days later
  arrest: {
    lines: ARREST_LINES,
    next: () => useUi.getState().playFilm("release"),
  },
  // the end of the first part; the missions will follow here
  release: { lines: RELEASE_LINES, next: () => useUi.getState().goTo("menu") },
};

/** Plays a film of the story. It can be skipped. */
export function CinematicScreen() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const film = useUi((s) => s.film);
  const { lines, next } = FILMS[film];
  const [line, setLine] = useState<Line | null>(null);
  const [needsClick, setNeedsClick] = useState(false);

  useEffect(() => {
    const video = videoRef.current!;
    AudioManager.get().stopMusic();
    document.exitPointerLock?.(); // after a fight: the Skip button needs the mouse
    const settings = SettingsManager.get();
    const applyVolume = () => {
      video.volume = Math.min(1, settings.value.master);
    };
    applyVolume();
    const unsubscribe = settings.subscribe(applyVolume);
    // If the browser wants a click before it plays sound, ask for one.
    video.play().catch((e: DOMException) => {
      if (e.name === "NotAllowedError") setNeedsClick(true);
    });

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
      cancelAnimationFrame(request);
      window.removeEventListener("keydown", onKey);
      unsubscribe();
      video.pause();
    };
  }, [lines, next]);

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
