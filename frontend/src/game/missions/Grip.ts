import * as THREE from "three";
import type { Character } from "../../entities/Character";
import type { Side } from "../../entities/pose";
import { turn, walk } from "../steer";
import { Action } from "./FilmScene";
import { axes } from "./body";
import { cutThroat, gripArm, muffle, tieGag } from "./seize";

/** Where each of them stands, seen from the one they hold: to his right, and ahead. */
const SPOTS = { behind: [0, -0.28], right: [0.56, -0.2], left: [-0.54, -0.18] } as const;
type Spot = keyof typeof SPOTS;

/** Several men hold one person: they move together, and their hands do not let go. */
export class Grip {
  /** What the man behind does with his hands. */
  does: "muffles" | "ties" | "cuts" | "nothing" = "nothing";
  /** The knife: 0 = at the left side of the throat, 1 = it has gone through. */
  cut = 0;
  /** How much the one they hold fights, 0..1. */
  fights = 1;
  /** They walk with him, metres in a second. */
  pace = 0;
  /** Metres they are lower than the ground, e.g. in a car. */
  sunk = 0;
  turned = 0;
  readonly at = new THREE.Vector3();
  private held: Character | null = null;
  private men = new Map<Spot, Character>();
  private readonly holds = new Action();
  private readonly hands = new Action();
  private readonly ground: (x: number, z: number) => number;
  private time = 0;
  private readonly tmp = new THREE.Vector3();

  constructor(ground: (x: number, z: number) => number) {
    this.ground = ground;
  }

  /** From now on these hold him. at once = behind a cut. */
  take(who: Character, men: Partial<Record<Spot, Character>>, turned: number, atOnce = false): void {
    this.held = who;
    this.men = new Map(Object.entries(men) as [Spot, Character][]);
    this.at.copy(who.root.position);
    this.turned = turned;
    this.pace = this.sunk = this.cut = 0;
    this.fights = 1;
    this.does = "nothing";
    this.holds.on = this.hands.on = true;
    this.holds.far = this.hands.far = atOnce ? 1 : 0;
  }

  /** They let him go. */
  loose(): void {
    this.held = null;
    this.men.clear();
    this.holds.stop();
    this.hands.stop();
  }

  get busy(): boolean {
    return this.held !== null;
  }

  /** Before the animations: everybody goes to his place beside the one they hold. */
  update(dt: number): void {
    const { held, at, turned, pace } = this;
    if (!held) return;
    const { ahead, right } = axes(turned);
    at.addScaledVector(ahead, pace * dt);
    at.y = this.ground(at.x, at.z) - this.sunk;
    const come = 1 - Math.exp(-(3 + this.holds.update(dt, 4) * 14) * dt);
    held.root.position.lerp(at, come);
    turn(held, turned, dt, 9);
    walk(held, pace, dt, true);
    for (const [spot, man] of this.men) {
      const [x, z] = SPOTS[spot];
      const goal = this.tmp.copy(at).addScaledVector(right, x).addScaledVector(ahead, z);
      goal.y = this.ground(goal.x, goal.z) - this.sunk;
      const far = man.root.position.distanceTo(goal);
      man.root.position.lerp(goal, come);
      turn(man, turned, dt, 9);
      walk(man, Math.max(pace, dt > 0 && far > 0.12 ? 1.2 : 0), dt, true);
    }
  }

  /** After the animations: hands, and the one who fights against them. */
  finish(dt: number): void {
    const { held, men } = this;
    if (!held) return;
    this.time += dt;
    const { time, fights } = this;
    const weight = THREE.MathUtils.smoothstep(this.hands.update(dt, 7), 0, 0.92);
    const wild = fights * weight;
    held.pose.twist((Math.sin(time * 5.1) * 0.16 + Math.sin(time * 8.3) * 0.07) * wild);
    held.pose.bow((0.08 + Math.sin(time * 6.2) * 0.07) * wild);
    if (this.does !== "cuts") held.pose.turnHead(Math.sin(time * 6.7) * 0.14 * wild);
    held.root.updateMatrixWorld(true);
    for (const [spot, side] of [["right", "Right"], ["left", "Left"]] as const) this.pull(held, side, men.get(spot), weight);
    const behind = men.get("behind");
    if (!behind) return;
    behind.pose.bow(0.12 * weight);
    behind.root.updateMatrixWorld(true);
    if (this.does === "muffles") muffle(behind, held, weight);
    if (this.does === "ties") tieGag(behind, held, weight, time);
    if (this.does === "cuts") cutThroat(behind, held, this.cut, weight);
  }

  /** One arm is pulled behind his back, and the man on this side holds it. */
  private pull(held: Character, side: Side, man: Character | undefined, weight: number): void {
    const { ahead, right } = axes(this.turned);
    const out = right.clone().multiplyScalar(side === "Left" ? -1 : 1);
    if (man || this.does === "cuts") {
      const wrist = held.pose.worldPosition("Hips", new THREE.Vector3()).addScaledVector(ahead, -0.17).addScaledVector(out, 0.17);
      wrist.y += 0.1 + Math.sin(this.time * 7 + (side === "Left" ? 1.4 : 0)) * 0.03 * this.fights;
      if (man) {
        held.pose.reach(side, wrist, out.clone().multiplyScalar(0.3).addScaledVector(ahead, -0.95).normalize(), weight);
        held.pose.curlFingers(side, 0.6, weight);
        held.root.updateMatrixWorld(true);
      }
    }
    if (man) gripArm(man, held, side, weight);
  }
}
