import { AudioManager } from "../../audio/AudioManager";

interface Props {
  bn: string;
  en: string;
  onClick: () => void;
  disabled?: boolean;
}

/** One menu item: Bangla label with the English name under it. */
export function MenuButton({ bn, en, onClick, disabled }: Props) {
  const audio = AudioManager.get();
  return (
    <button
      className="menu-btn"
      disabled={disabled}
      onMouseEnter={() => audio.click("hover")}
      onClick={() => {
        audio.click("select");
        onClick();
      }}
    >
      <span className="bn">{bn}</span>
      <span className="en">{en}</span>
    </button>
  );
}
