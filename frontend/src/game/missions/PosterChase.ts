import * as THREE from "three";
import type { Character } from "../../entities/Character";
import { type Point, smoothLine } from "../../world/valopur/plan";
import { turn, walk, wayTo } from "../steer";

/** From the wall of the school past the bazaar to the main road, and along it to the east. */
const WAY = smoothLine(
  [[-26.6, -41.2], [-29.4, -37.6], [-30.8, -28], [-33.4, -14], [-37, -6.5], [-37.3, 2], [-34.6, 7], [-20, 8.6], [-4, 8.2], [14, 8.2], [38, 8]],
  1.2,
);
/** Metres per second. He gets tired, so whoever runs after him always comes nearer. */
const PACE = { first: 4.85, least: 3.8, tires: 0.05 };
/** When Shanto starts, Babu is already so many metres on his way. */
const AHEAD = 14;
/** Within an arm's length he has him. */
const CAUGHT = 1.35;
/** Farther away he is lost, but only after some seconds. */
export const POSTER_LOST = 30;
const PATIENCE = 2.5;
/** When Shanto has saved Kalu first, he stands here in Babu's way. */
export const KALU_BLOCKS: { at: Point; stops: number } = { at: [-36.7, 4.6], stops: 6 };

/** বাবু runs away through the night, and Shanto runs after him. */
export class PosterChase {
  runs = false;
  /** Kalu has stopped him. */
  stopped = false;
  private readonly body: Character;
  private readonly lengths: number[] = [0];
  private gone = 0;
  private time = 0;
  private far = 0;
  private blocked = false;

  constructor(body: Character) {
    this.body = body;
    for (let i = 1; i < WAY.length; i++)
      this.lengths.push(this.lengths[i - 1] + Math.hypot(WAY[i][0] - WAY[i - 1][0], WAY[i][1] - WAY[i - 1][1]));
  }

  /** Babu stands at the beginning of his way. blocked = Kalu waits for him. */
  ready(blocked: boolean): void {
    this.blocked = blocked;
    this.stopped = false;
    this.runs = true;
    this.gone = AHEAD;
    this.time = this.far = 0;
    const { body } = this;
    body.root.position.copy(this.at(AHEAD));
    body.root.rotation.y = wayTo(this.at(AHEAD), this.at(AHEAD + 1));
    body.going = PACE.first;
  }

  stop(): void {
    this.runs = false;
  }

  gap(hero: THREE.Vector3): number {
    const { x, z } = this.body.root.position;
    return Math.hypot(hero.x - x, hero.z - z);
  }

  /** Every frame. Gives back how it has ended; "blocked" = Kalu stands before him just now. */
  update(dt: number, hero: THREE.Vector3): "caught" | "lost" | "blocked" | null {
    if (!this.runs) return null;
    this.time += dt;
    const { body } = this;
    const gap = this.gap(hero);
    const end = this.lengths[this.lengths.length - 1];
    let pace = Math.max(PACE.least, PACE.first - this.time * PACE.tires);
    let news: "blocked" | null = null;
    if (this.blocked) {
      const [kx, kz] = KALU_BLOCKS.at;
      const left = Math.hypot(kx - body.root.position.x, kz - body.root.position.z);
      if (left < KALU_BLOCKS.stops) {
        if (!this.stopped) news = "blocked";
        this.stopped = true;
      }
      if (this.stopped) pace = left > 2.4 ? 0.8 : 0;
    }
    walk(body, pace, dt, true);
    this.gone = Math.min(end, this.gone + body.going * dt);
    const to = this.at(this.gone);
    if (this.stopped && pace === 0) turn(body, wayTo(body.root.position, hero), dt, 5);
    else turn(body, wayTo(body.root.position, this.at(this.gone + 0.8)), dt, 9);
    body.root.position.copy(to);
    this.far = gap > POSTER_LOST ? this.far + dt : 0;
    if (gap < CAUGHT) return "caught";
    if (this.far > PATIENCE || this.gone >= end - 0.1) return "lost";
    return news;
  }

  /** The point so many metres along the way. */
  private at(metres: number): THREE.Vector3 {
    const { lengths } = this;
    let i = 1;
    while (i < WAY.length - 1 && lengths[i] < metres) i++;
    const k = THREE.MathUtils.clamp((metres - lengths[i - 1]) / (lengths[i] - lengths[i - 1]), 0, 1);
    const x = THREE.MathUtils.lerp(WAY[i - 1][0], WAY[i][0], k);
    const z = THREE.MathUtils.lerp(WAY[i - 1][1], WAY[i][1], k);
    return new THREE.Vector3(x, this.body.ground(x, z), z);
  }
}
