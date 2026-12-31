import type { TutorialView } from "../../game/Tutorial";
import { KeyWords, MouseKey } from "./MouseKey";

/** Everything the tutorial shows on top of the 3D picture. */
export function TutorialOverlay({ view }: { view: TutorialView }) {
  const { prompt, hint, line, film, black } = view;
  return (
    <>
      <div className={film ? "film-bars on" : "film-bars"} />
      {prompt && (
        <div className="key-prompt" key={prompt.title + prompt.use}>
          <MouseKey use={prompt.use} />
          <div className="key-prompt-words">
            <div className="key-prompt-title">{prompt.title}</div>
            <div className="key-prompt-text">{prompt.text}</div>
          </div>
        </div>
      )}
      {hint && (
        <div className="tutorial" key={hint}>
          <KeyWords text={hint} />
        </div>
      )}
      {line && (
        <div className="cinematic-line game-line">
          <b>{line.name}:</b> {line.text}
        </div>
      )}
      <div className={black ? "film-black on" : "film-black"} />
    </>
  );
}
