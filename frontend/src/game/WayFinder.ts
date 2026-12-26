import type { Box3 } from "three";
import { type CollisionWorld, HEADROOM } from "../engine/Collision";
import type { ValopurWorld } from "../world/valopur/ValopurWorld";
import { LIMIT, type Point } from "../world/valopur/plan";

/** The village is cut into squares of this size, in metres. */
const CELL = 0.5;
const COLS = Math.ceil((LIMIT[2] - LIMIT[0]) / CELL);
const ROWS = Math.ceil((LIMIT[3] - LIMIT[1]) / CELL);
const COUNT = COLS * ROWS;

/** Body size of somebody who walks, and the room he likes to have at his sides. */
const BODY = 0.3;
const ROOM = 0.75;
/** Nobody steps up or down higher than this from one square to the next. */
const CLIMB = 0.45;
/** A metre here feels as long as so many metres on a road. */
const COST = { grass: 1.12, crops: 1.6, water: 8, narrow: 1.35 };
/** Water up to the ankles is no hindrance. */
const SHALLOW = 0.2;
/** From furniture or a wall he looks this many squares around for free ground. */
const SEARCH = 8;

/** The eight squares around one: columns, rows, and how far they are. */
const AROUND = [-1, 0, 1]
  .flatMap((k) => [-1, 0, 1].map((i) => ({ i, k, far: Math.hypot(i, k) })))
  .filter(({ far }) => far > 0);

/**
 * Finds the shortest way on foot, wherever one can really walk: along the roads, but also
 * over the grass, through a yard or a door. Fields and water are avoided unless the way
 * round them is much longer.
 */
export class WayFinder {
  /** What a metre costs in each square; 0 = nobody can stand there. */
  private readonly cost = new Float32Array(COUNT);
  private readonly height = new Float32Array(COUNT);
  /** For the present target: how far each square is from it, and which one comes next. */
  private readonly far = new Float32Array(COUNT);
  private readonly next = new Int32Array(COUNT);
  private target: Point | null = null;

  constructor(village: ValopurWorld, walls: CollisionWorld) {
    for (let n = 0; n < COUNT; n++) {
      const [x, z] = middle(n);
      this.height[n] = village.ground(x, z, 0.5);
      const pace = village.rolls(x, z);
      if (village.depth(x, z) > SHALLOW) this.cost[n] = COST.water;
      else this.cost[n] = pace >= 0.9 ? 1 : pace > 0.5 ? COST.grass : COST.crops;
    }
    const narrow = new Uint8Array(COUNT);
    for (const box of walls.walls) {
      this.around(box, ROOM, (n) => (narrow[n] = 1));
      this.around(box, BODY, (n) => (this.cost[n] = 0));
    }
    narrow.forEach((yes, n) => yes && (this.cost[n] *= COST.narrow));
  }

  /** Every square whose middle is nearer to a wall than this; not those above or under it. */
  private around({ min, max }: Box3, room: number, mark: (n: number) => void): void {
    const col = (x: number) => Math.min(COLS - 1, Math.max(0, Math.floor((x - LIMIT[0]) / CELL)));
    const row = (z: number) => Math.min(ROWS - 1, Math.max(0, Math.floor((z - LIMIT[1]) / CELL)));
    for (let r = row(min.z - room); r <= row(max.z + room); r++)
      for (let c = col(min.x - room); c <= col(max.x + room); c++) {
        const n = r * COLS + c;
        const y = this.height[n] + 0.02;
        if (y > max.y || y + HEADROOM < min.y) continue;
        const [x, z] = middle(n);
        const dx = Math.max(min.x - x, 0, x - max.x);
        const dz = Math.max(min.z - z, 0, z - max.z);
        if (dx * dx + dz * dz < room * room) mark(n);
      }
  }

  /** The way from one place to another, as points with straight lines between them. */
  find(from: Point, to: Point): Point[] {
    if (this.target?.[0] !== to[0] || this.target[1] !== to[1]) this.spread(to);
    const start = this.free(from, (n) => this.far[n] < Infinity);
    if (start === null) return [from, to];
    const squares = [start];
    for (let n = this.next[start]; n >= 0; n = this.next[n]) squares.push(n);
    return [from, ...this.straighten(squares).slice(1, -1).map(middle), to];
  }

  /** From the target outwards: the distance of every square (Dijkstra). */
  private spread(to: Point): void {
    const { cost, height, far, next } = this;
    this.target = to;
    far.fill(Infinity);
    next.fill(-1);
    const goal = this.free(to, (n) => cost[n] > 0);
    if (goal === null) return;
    const open = new Heap(far);
    far[goal] = 0;
    open.push(goal);
    for (let n = open.pop(); n >= 0; n = open.pop()) {
      const col = n % COLS;
      const row = (n - col) / COLS;
      for (const { i, k, far: step } of AROUND) {
        const c = col + i;
        const r = row + k;
        if (c < 0 || r < 0 || c >= COLS || r >= ROWS) continue;
        const m = r * COLS + c;
        if (cost[m] === 0 || Math.abs(height[m] - height[n]) > CLIMB) continue;
        // not across the corner of a wall
        if (i !== 0 && k !== 0 && (cost[n + i] === 0 || cost[n + k * COLS] === 0)) continue;
        // rounded like the numbers in `far`, or the same way would look shorter again and again
        const total = Math.fround(far[n] + step * CELL * (cost[n] + cost[m]) * 0.5);
        if (total >= far[m]) continue;
        far[m] = total;
        next[m] = n;
        open.push(m);
      }
    }
  }

  /** The square of a place, or the nearest one around it that is good. */
  private free([x, z]: Point, good: (n: number) => boolean): number | null {
    const col = Math.floor((x - LIMIT[0]) / CELL);
    const row = Math.floor((z - LIMIT[1]) / CELL);
    let best: number | null = null;
    let least = Infinity;
    for (let k = -SEARCH; k <= SEARCH; k++)
      for (let i = -SEARCH; i <= SEARCH; i++) {
        const c = col + i;
        const r = row + k;
        if (c < 0 || r < 0 || c >= COLS || r >= ROWS) continue;
        const away = Math.hypot(i, k);
        if (away >= least || !good(r * COLS + c)) continue;
        least = away;
        best = r * COLS + c;
      }
    return best;
  }

  /** Leaves out squares where he can as well walk straight on. */
  private straighten(squares: number[]): number[] {
    const out = [squares[0]];
    for (let i = 0; i < squares.length - 1; ) {
      let k = i + 1;
      while (k + 1 < squares.length && this.asGood(squares[i], squares[k + 1])) k++;
      out.push(squares[k]);
      i = k;
    }
    return out;
  }

  /** The straight line between two squares is no worse than the way that was found. */
  private asGood(a: number, b: number): boolean {
    const { cost, height, far } = this;
    const [x0, z0] = middle(a);
    const [x1, z1] = middle(b);
    const long = Math.hypot(x1 - x0, z1 - z0);
    const steps = Math.ceil(long / (CELL / 2));
    let sum = 0;
    let before = a;
    for (let i = 1; i <= steps; i++) {
      const n = squareAt(x0 + ((x1 - x0) * i) / steps, z0 + ((z1 - z0) * i) / steps);
      if (cost[n] === 0 || Math.abs(height[n] - height[before]) > CLIMB) return false;
      sum += (cost[n] * long) / steps;
      before = n;
    }
    return sum <= (far[a] - far[b]) * 1.02 + 0.1;
  }
}

/** Length of a way in metres. */
export const lengthOf = (way: Point[]): number =>
  way.slice(1).reduce((sum, [x, z], i) => sum + Math.hypot(x - way[i][0], z - way[i][1]), 0);

const middle = (n: number): Point => [
  LIMIT[0] + ((n % COLS) + 0.5) * CELL,
  LIMIT[1] + (Math.floor(n / COLS) + 0.5) * CELL,
];

const squareAt = (x: number, z: number): number =>
  Math.floor((z - LIMIT[1]) / CELL) * COLS + Math.floor((x - LIMIT[0]) / CELL);

/** Hands out the square with the smallest distance first. */
class Heap {
  private readonly items: number[] = [];
  /** The distance each one had when it was put in; it may have got a smaller one since. */
  private readonly keys: number[] = [];
  private readonly far: Float32Array;

  constructor(far: Float32Array) {
    this.far = far;
  }

  push(n: number): void {
    const { items, keys } = this;
    const key = this.far[n];
    let i = items.length;
    while (i > 0) {
      const up = (i - 1) >> 1;
      if (keys[up] <= key) break;
      items[i] = items[up];
      keys[i] = keys[up];
      i = up;
    }
    items[i] = n;
    keys[i] = key;
  }

  /** -1 = empty. */
  pop(): number {
    const { items, keys } = this;
    while (items.length > 0) {
      const n = items[0];
      const key = keys[0];
      this.dropFirst();
      if (key <= this.far[n]) return n;
    }
    return -1;
  }

  private dropFirst(): void {
    const { items, keys } = this;
    const n = items.pop()!;
    const key = keys.pop()!;
    const size = items.length;
    if (size === 0) return;
    let i = 0;
    for (;;) {
      let k = 2 * i + 1;
      if (k >= size) break;
      if (k + 1 < size && keys[k + 1] < keys[k]) k++;
      if (keys[k] >= key) break;
      items[i] = items[k];
      keys[i] = keys[k];
      i = k;
    }
    items[i] = n;
    keys[i] = key;
  }
}
