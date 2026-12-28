import { useEffect } from "react";

/**
 * Hides the cursor on the whole page while `hidden` is true. The browser takes the mouse
 * for the game only after a key or a click; until then nobody should see an arrow either.
 */
export function useNoCursor(hidden: boolean): void {
  useEffect(() => {
    document.body.classList.toggle("no-cursor", hidden);
    return () => document.body.classList.remove("no-cursor");
  }, [hidden]);
}
