import type { ReactNode } from "react";
import { useUi } from "../uiStore";

/** A dark glass window in the middle of the screen with a close button. */
export function Panel({
  title,
  children,
  wide,
}: {
  title: string;
  children: ReactNode;
  wide?: boolean;
}) {
  const openPanel = useUi((s) => s.openPanel);
  return (
    <div className="panel-backdrop" onClick={() => openPanel(null)}>
      <div
        className={`panel ${wide ? "wide" : ""}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="panel-head">
          <h2>{title}</h2>
          <button
            className="panel-close"
            onClick={() => openPanel(null)}
            aria-label="Close"
          >
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
