import * as THREE from "three";
import { type Point, smoothLine } from "../../world/valopur/plan";

/** A way through the village, measured in metres from its beginning. */
export class Route {
  readonly length: number;
  private readonly points: Point[];
  private readonly far: number[] = [0];

  constructor(points: readonly Point[]) {
    this.points = smoothLine(points, 1);
    for (let i = 1; i < this.points.length; i++) {
      const [a, b] = [this.points[i - 1], this.points[i]];
      this.far.push(this.far[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
    }
    this.length = this.far[this.far.length - 1];
  }

  /** The place so many metres along the way, and `left` metres to the left of it. Beyond the ends it goes straight on. */
  at(gone: number, left = 0): { x: number; z: number; turned: number } {
    const { points, far } = this;
    let i = 1;
    while (i < points.length - 1 && far[i] < gone) i++;
    const [a, b] = [points[i - 1], points[i]];
    const k = (gone - far[i - 1]) / (far[i] - far[i - 1]);
    const turned = Math.atan2(b[0] - a[0], b[1] - a[1]);
    return {
      x: a[0] + (b[0] - a[0]) * k + Math.cos(turned) * left,
      z: a[1] + (b[1] - a[1]) * k - Math.sin(turned) * left,
      turned,
    };
  }

  /** How far along the way somebody is; only the part between these two is looked at. */
  nearest({ x, z }: THREE.Vector3, from: number, to: number): { gone: number; aside: number } {
    let best = { gone: from, aside: Infinity };
    for (let gone = from; gone <= to; gone += 0.4) {
      const p = this.at(gone);
      const aside = Math.hypot(p.x - x, p.z - z);
      if (aside < best.aside) best = { gone, aside };
    }
    return best;
  }
}
