import { useEffect, useRef, useState } from "react";
import { AudioManager } from "../../audio/AudioManager";
import { lineAt, type Line } from "../../cinematic/script";
import { SettingsManager } from "../../game/SettingsManager";
import { useUi } from "../uiStore";

/**
 * The opening film after New Game. When it ends (or is skipped)
 * the same place and the same people continue in the game.
 */
export function CinematicScreen() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const goTo = useUi((s) => s.goTo);
  const [line, setLine] = useState<Line | null>(null);
  const [needsClick, setNeedsClick] = useState(false);

  useEffect(() => {
    const video = videoRef.current!;
    AudioManager.get().stopMusic();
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
      setLine(lineAt(video.currentTime));
      request = requestAnimationFrame(tick);
    };
    request = requestAnimationFrame(tick);

    const onKey = (e: KeyboardEvent) => {
      if (["Escape", "Enter", "Space"].includes(e.code)) {
        e.preventDefault();
        goTo("game");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(request);
      window.removeEventListener("keydown", onKey);
      unsubscribe();
      video.pause();
    };
  }, [goTo]);

  const start = () => {
    setNeedsClick(false);
    void videoRef.current?.play();
  };

  return (
    <div className="cinematic">
      <video
        ref={videoRef}
        src={`${import.meta.env.BASE_URL}video/opening.mp4`}
        playsInline
        preload="auto"
        onEnded={() => goTo("game")}
        onError={() => goTo("game")} // no film is no reason to block the game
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
      <button className="cinematic-skip" onClick={() => goTo("game")}>
        এড়িয়ে যান · Skip <kbd>Esc</kbd>
      </button>
    </div>
  );
}
