import { LANES, LIMIT, type Point, ROAD_Z, smoothLine } from "./plan";

/** All roads of the village as points that know their neighbours. */
interface Crossing {
  at: Point;
  /** Neighbours: number and distance. */
  next: [to: number, metres: number][];
}

/** Ends of lanes this near to another road are joined to it. */
const JOIN = 7;
const between = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);

function build(): Crossing[] {
  const net: Crossing[] = [];
  const lines: number[][] = [];
  const join = (a: number, b: number) => {
    const metres = between(net[a].at, net[b].at);
    net[a].next.push([b, metres]);
    net[b].next.push([a, metres]);
  };
  const main: Point[] = [];
  for (let x = LIMIT[0]; x <= LIMIT[2]; x += 3) main.push([x, ROAD_Z]);
  for (const line of [main, ...LANES.map((l) => smoothLine(l.points, 3))]) {
    const numbers = line.map((at) => net.push({ at, next: [] }) - 1);
    for (let i = 1; i < numbers.length; i++) join(numbers[i - 1], numbers[i]);
    lines.push(numbers);
  }
  // both ends of every lane, where it meets another road
  lines.forEach((line, own) => {
    for (const end of [line[0], line[line.length - 1]]) {
      let best = -1;
      let metres = JOIN;
      lines.forEach((other, i) => {
        if (i === own) return;
        for (const k of other) {
          const d = between(net[end].at, net[k].at);
          if (d < metres) [best, metres] = [k, d];
        }
      });
      if (best >= 0) join(end, best);
    }
  });
  return net;
}

const NET = build();

function nearest(p: Point): number {
  let best = 0;
  for (let i = 1; i < NET.length; i++)
    if (between(NET[i].at, p) < between(NET[best].at, p)) best = i;
  return best;
}

/** The shortest way along the roads, from one place to another (Dijkstra). */
export function findWay(from: Point, to: Point): Point[] {
  const start = nearest(from);
  const goal = nearest(to);
  if (between(from, to) < 14) return [from, to];
  const far = NET.map(() => Infinity);
  const before = NET.map(() => -1);
  const open = new Set([start]);
  far[start] = 0;
  while (open.size > 0) {
    let now = -1;
    for (const i of open) if (now < 0 || far[i] < far[now]) now = i;
    if (now === goal) break;
    open.delete(now);
    for (const [i, metres] of NET[now].next)
      if (far[now] + metres < far[i]) {
        far[i] = far[now] + metres;
        before[i] = now;
        open.add(i);
      }
  }
  const way: Point[] = [to];
  for (let i = goal; i >= 0; i = before[i]) way.push(NET[i].at);
  way.push(from);
  way.reverse();
  // he may have passed the first points already
  while (way.length > 3 && between(way[0], way[2]) < between(way[1], way[2]))
    way.splice(1, 1);
  return way;
}

/** Length of a way in metres. */
export const lengthOf = (way: Point[]): number =>
  way.slice(1).reduce((sum, p, i) => sum + between(way[i], p), 0);
