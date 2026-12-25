import { SHEET, landHeight, type Rect } from "./plan";

/** A flat floor or a step. Around it the ground rises over the distance `run`. */
export interface Floor {
  rect: Rect;
  y: number;
  run: number;
  /** Stairs: y is the height at the low end of this axis, `to` at the high end. */
  to?: number;
  axis?: "x" | "z";
  /** So many steps. The body glides over them, only the feet stand on each one. */
  steps?: number;
}

/** Nobody steps up higher than this at once; what is higher is another storey. */
const KNEE = 0.6;

/** The height of the land is worked out once for points this far apart, in metres. */
const STEP = 0.5;
const CELL = 4;

/** How high the ground is where somebody walks: land, floors, steps and bridges. */
export class Ground {
  private readonly width = Math.round((SHEET[2] - SHEET[0]) / STEP) + 1;
  private readonly heights: Float32Array;
  private readonly cells = new Map<number, Floor[]>();

  constructor() {
    const rows = Math.round((SHEET[3] - SHEET[1]) / STEP) + 1;
    this.heights = new Float32Array(this.width * rows);
    for (let k = 0; k < rows; k++)
      for (let i = 0; i < this.width; i++)
        this.heights[k * this.width + i] = landHeight(
          SHEET[0] + i * STEP,
          SHEET[1] + k * STEP,
        );
  }

  add(...floors: Floor[]): void {
    for (const floor of floors) {
      const [x0, z0, x1, z1] = floor.rect;
      const { run } = floor;
      for (let i = cell(x0 - run); i <= cell(x1 + run); i++)
        for (let k = cell(z0 - run); k <= cell(z1 + run); k++) {
          const key = i * 100_000 + k;
          const list = this.cells.get(key);
          if (list) list.push(floor);
          else this.cells.set(key, [floor]);
        }
    }
  }

  /** The bare land, without floors. */
  land(x: number, z: number): number {
    const u = (x - SHEET[0]) / STEP;
    const v = (z - SHEET[1]) / STEP;
    const i = Math.floor(u);
    const k = Math.floor(v);
    const at = k * this.width + i;
    if (i < 0 || i > this.width - 2 || at < 0) return 0;
    if (at + this.width + 1 >= this.heights.length) return 0;
    const h = this.heights;
    const a = h[at] + (h[at + 1] - h[at]) * (u - i);
    const b =
      h[at + this.width] +
      (h[at + this.width + 1] - h[at + this.width]) * (u - i);
    return a + (b - a) * (v - k);
  }

  /**
   * feet = how high he is now, so that he does not land on the storey above.
   * exact = with every single step of the stairs, for the feet.
   */
  readonly at = (x: number, z: number, feet = Infinity, exact = false): number => {
    const land = this.land(x, z);
    let best = land;
    for (const floor of this.floors(x, z)) {
      const { rect, run } = floor;
      const away = Math.max(rect[0] - x, x - rect[2], rect[1] - z, z - rect[3]);
      if (away >= run) continue;
      const y = height(floor, x, z, exact);
      if (y > feet + KNEE) continue;
      // beside a high floor there is no slope, only an edge
      if (away > 0 && y - land > 1) continue;
      best = Math.max(best, land + (y - land) * (1 - Math.max(0, away) / run));
    }
    return best;
  };

  /** True on a floor, a step or a bridge. */
  built(x: number, z: number): boolean {
    return this.floors(x, z).some(
      ({ rect }) =>
        x > rect[0] && x < rect[2] && z > rect[1] && z < rect[3],
    );
  }

  private floors(x: number, z: number): Floor[] {
    return this.cells.get(cell(x) * 100_000 + cell(z)) ?? [];
  }
}

function height(
  { rect, y, to, axis, steps }: Floor,
  x: number,
  z: number,
  exact: boolean,
): number {
  if (to === undefined) return y;
  const t =
    axis === "x"
      ? (x - rect[0]) / (rect[2] - rect[0])
      : (z - rect[1]) / (rect[3] - rect[1]);
  const part = Math.min(1, Math.max(0, t));
  if (!steps) return y + (to - y) * part;
  // between the edges and the corners of the steps
  if (!exact) return y + (to - y) * Math.max(0, part - 0.5 / steps);
  return y + ((to - y) * Math.min(steps - 1, Math.floor(part * steps))) / steps;
}

const cell = (v: number) => Math.floor(v / CELL);
