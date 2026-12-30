import type { ElectionSymbol } from "./nomination";

/** How one part of a symbol is drawn: filled, as a bare skin with an edge, as a line in it, or as a stick. */
export type Stroke = "full" | "bare" | "line" | "stick";

/** The symbols of the election, in a square of 64: the same picture on the form, on the screen and on cloth. */
export const SYMBOL_ART: Record<ElectionSymbol, [stroke: Stroke, path: string][]> = {
  drum: [
    ["full", "M14 20 Q32 10 50 20 L54 44 Q32 56 10 44 Z"],
    ["bare", "M14 19 A18 6 0 1 0 50 19 A18 6 0 1 0 14 19 Z"],
    ["line", "M14 22 L20 48 L27 24 L32 51 L37 24 L44 48 L50 22"],
    ["stick", "M8 8 L22 17 M56 8 L42 17"],
  ],
  kite: [
    ["full", "M32 4 L54 26 L32 48 L10 26 Z"],
    ["line", "M32 4 L32 48 M10 26 Q32 10 54 26"],
    ["full", "M32 48 L25 56 L39 56 Z"],
    ["stick", "M32 26 Q46 44 44 62"],
  ],
  pot: [
    ["full", "M24 14 L40 14 L38 22 Q56 28 55 42 Q53 58 32 58 Q11 58 9 42 Q8 28 26 22 Z"],
    ["full", "M21 13 A11 4 0 1 0 43 13 A11 4 0 1 0 21 13 Z"],
    ["line", "M11 36 Q32 44 53 36 M10 43 Q32 51 54 43"],
  ],
};

/** Paints a symbol on a canvas; x and y = its upper left corner. */
export function paintSymbol(
  c: CanvasRenderingContext2D,
  symbol: ElectionSymbol,
  x: number,
  y: number,
  size: number,
  ink: string,
  paper: string,
): void {
  c.save();
  c.translate(x, y);
  c.scale(size / 64, size / 64);
  c.lineCap = "round";
  for (const [stroke, path] of SYMBOL_ART[symbol]) {
    const shape = new Path2D(path);
    c.fillStyle = stroke === "bare" ? paper : ink;
    if (stroke === "full" || stroke === "bare") c.fill(shape);
    c.strokeStyle = stroke === "line" ? paper : ink;
    c.lineWidth = stroke === "stick" ? 3.2 : 2.4;
    if (stroke !== "full") c.stroke(shape);
  }
  c.restore();
}
