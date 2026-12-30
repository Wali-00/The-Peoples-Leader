import * as THREE from "three";
import type { Input } from "../../engine/Input";
import type { Character } from "../../entities/Character";
import type { BambooBridge } from "../../world/valopur/BambooBridge";
import { axes } from "./body";

/** Metres per second. */
const PACE = { alone: 0.95, leads: 0.85 };
/** How quick he tips over by himself, what the keys do, and how much the bridge pushes him. */
const TIPS = 1.5;
const KEYS = 3.1;
const SHAKES = { still: 0.35, alone: 1.15, leads: 1.4 };
/** The bridge moves so far, in radians. */
const SWAY = 0.022;
/** So far he leans before he falls, in radians. */
const LEANS = 0.3;

/** Somebody walks over the swaying bridge and has to keep his balance. */
export class BridgeWalk {
  /** Read by the screen with every picture. */
  readonly lean = { at: 0 };
  /** Metres that the floor has moved to the south. */
  aside = 0;
  /** His pace now, metres per second. */
  pace = 0;
  private quick = 0;
  private time = Math.random() * 20;
  private readonly bridge: BambooBridge;

  constructor(bridge: BambooBridge) {
    this.bridge = bridge;
  }

  begin(): void {
    this.lean.at = this.quick = this.pace = 0;
  }

  /** One picture; true = he falls. */
  update(dt: number, input: Input, leads: boolean): boolean {
    const { lean } = this;
    this.time += dt;
    const goes = input.isDown("KeyW") || input.isDown("ArrowUp");
    const right = input.isDown("KeyD") || input.isDown("ArrowRight") ? 1 : 0;
    const left = input.isDown("KeyA") || input.isDown("ArrowLeft") ? 1 : 0;
    this.pace = THREE.MathUtils.damp(this.pace, goes ? (leads ? PACE.leads : PACE.alone) : 0, 5, dt);
    const share = this.pace / PACE.alone;
    const t = this.time;
    const gust = Math.sin(t * 1.15) * 0.6 + Math.sin(t * 2.45 + 1) * 0.35 + Math.sin(t * 0.47 + 2) * 0.35;
    const push = THREE.MathUtils.lerp(SHAKES.still, leads ? SHAKES.leads : SHAKES.alone, share);
    this.quick += (lean.at * TIPS + gust * push + (right - left) * KEYS) * dt;
    this.quick *= Math.exp(-1.5 * dt);
    lean.at = THREE.MathUtils.clamp(lean.at + this.quick * dt, -1, 1);
    this.swing(0.35 + share * 0.65);
    return Math.abs(lean.at) >= 1;
  }

  /** The bridge moves under them; strength 0..1. */
  swing(strength: number): void {
    const t = this.time;
    this.aside = this.bridge.sway((Math.sin(t * 1.9) + Math.sin(t * 3.1) * 0.4) * SWAY * strength);
  }

  /** While nobody has to keep his balance. */
  rest(dt: number, strength: number): void {
    this.time += dt;
    this.swing(strength);
  }

  /** So far his body leans to his left, in radians. */
  get leaning(): number {
    return -this.lean.at * LEANS;
  }

  /** After the animations: his arms are spread out; right = false: that hand holds somebody. */
  spread(who: Character, weight: number, both: boolean): void {
    const { ahead, right } = axes(who.root.rotation.y);
    for (const [side, way] of [["Left", -1], ["Right", 1]] as const) {
      if (side === "Right" && !both) continue;
      const wrist = who.root.position.clone().addScaledVector(right, way * 0.6 - this.lean.at * 0.1).addScaledVector(ahead, 0.08);
      wrist.y += 1.2 + way * this.lean.at * -0.22;
      const elbow = right.clone().multiplyScalar(way * 0.4).setY(-0.9);
      who.pose.reach(side, wrist, elbow, weight);
      who.pose.curlFingers(side, 0.25, weight);
    }
  }
}

/** Two go hand in hand, one behind the other: her right hand is in his right hand. */
export function handInHand(first: Character, second: Character, weight: number): void {
  const { ahead, right } = axes(first.root.rotation.y);
  const at = first.root.position.clone().lerp(second.root.position, 0.47).addScaledVector(right, 0.2);
  at.y += 0.84;
  const down = new THREE.Vector3(0, -1, 0).addScaledVector(right, 0.35);
  first.pose.reach("Right", at.clone().addScaledVector(ahead, 0.025), down, weight);
  second.pose.reach("Right", at.clone().addScaledVector(ahead, -0.045), down, weight);
  first.pose.curlFingers("Right", 0.7, weight);
  second.pose.curlFingers("Right", 0.7, weight);
}
