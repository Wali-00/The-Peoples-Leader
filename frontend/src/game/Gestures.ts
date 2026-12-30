import * as THREE from "three";
import type { Character } from "../entities/Character";
import type { Mood } from "../entities/Face";
import type { Side } from "../entities/pose";

/** A direction or a place as the body sees it: away from its middle, up, forward. */
type Vec = readonly [out: number, up: number, front: number];

/** Where a hand is, measured from its own shoulder in metres (for a grown man), and how it is held. */
interface Hand {
  at: Vec;
  fingers: Vec;
  /** Out of the palm. */
  palm: Vec;
  /** 0 = flat hand, 1 = fist. */
  curl: number;
  /** The first finger is stretched out. */
  points?: boolean;
  /** It waves from side to side: "no, no". */
  waves?: boolean;
}

interface Gesture {
  /** The hand he likes to use, and the other one if both take part. */
  main: Hand;
  other?: Hand;
  /** Bends forward by so much, in radians. */
  bow?: number;
  /** The head leans to one side. */
  tilt?: number;
}

const OPEN: Hand = { at: [0.05, -0.29, 0.27], fingers: [0.2, 0.18, 1], palm: [-0.3, 1, 0], curl: 0.18 };
const WIDE: Hand = { at: [0.17, -0.27, 0.2], fingers: [0.75, 0.2, 0.65], palm: [-0.1, 1, 0.15], curl: 0.15 };

/** What hands do while somebody talks. Nothing here looks like a fist raised to fight. */
const GESTURES = {
  /** "Look, it is like this." */
  explain: { main: { at: [0, -0.26, 0.29], fingers: [-0.2, 0.3, 1], palm: [-0.75, 0.65, 0], curl: 0.25 } },
  /** A small movement at the hip. */
  low: { main: { at: [0.05, -0.37, 0.2], fingers: [0.15, 0, 1], palm: [-0.45, 0.85, 0], curl: 0.3 } },
  both: { main: OPEN, other: OPEN, bow: 0.03 },
  /** "Who knows?" */
  shrug: { main: WIDE, other: WIDE, tilt: 0.14 },
  /** "I myself", with the hand on the heart. */
  heart: { main: { at: [-0.16, -0.12, 0.175], fingers: [-1, 0.3, 0.05], palm: [0.05, 0, -1], curl: 0.12 }, bow: 0.05 },
  /** "One thing you must know." */
  finger: { main: { at: [0.01, -0.13, 0.28], fingers: [-0.05, 1, 0.3], palm: [-0.7, -0.1, 0.6], curl: 0.9, points: true } },
  /** "Over there." */
  aside: { main: { at: [0.25, -0.17, 0.25], fingers: [0.75, 0.12, 0.65], palm: [-0.45, 0.85, 0.2], curl: 0.15 } },
  no: { main: { at: [0.03, -0.14, 0.3], fingers: [0.05, 1, 0.2], palm: [-0.1, -0.15, 1], curl: 0.1, waves: true } },
  /** He holds his belly with laughter. */
  belly: { main: { at: [-0.15, -0.38, 0.18], fingers: [-1, -0.1, 0.1], palm: [0, 0, -1], curl: 0.2 }, bow: 0.12 },
} satisfies Record<string, Gesture>;
type Name = keyof typeof GESTURES;

/** Which gestures go with a mood. */
const FITTING: Record<Mood, Name[]> = {
  calm: ["explain", "low", "low", "both"],
  happy: ["both", "explain", "heart", "aside"],
  laughing: ["belly", "both", "low"],
  curious: ["aside", "shrug", "explain"],
  surprised: ["shrug", "both", "heart"],
  worried: ["heart", "explain", "low"],
  sad: ["heart", "low"],
  angry: ["finger", "explain", "no"],
  doubtful: ["shrug", "no", "low"],
  fading: ["low"],
  asleep: ["low"],
  scornful: ["aside", "no", "low"],
};

/** The shoulders of a grown man are so high. */
const SHOULDER = 1.4;

const between = (a: number, b: number) => a + Math.random() * (b - a);
const copy = (v: Vec) => new THREE.Vector3(...v);

/** One hand on its way from one gesture to the next. */
class Moving {
  /** How much the gesture counts, against the animation: 0 to 1. */
  weight = 0;
  private readonly at = new THREE.Vector3();
  private readonly fingers = new THREE.Vector3(0, 0, 1);
  private readonly palm = new THREE.Vector3(0, 1, 0);
  private curl = 0.2;
  private points = 0;
  private waves = 0;

  follow(want: Hand | null, dt: number): void {
    // a hand comes up quickly and sinks slowly
    this.weight = THREE.MathUtils.damp(this.weight, want ? 1 : 0, want ? 5.5 : 3.6, dt);
    if (!want) return;
    const k = this.weight < 0.08 ? 1 : 1 - Math.exp(-6 * dt);
    this.at.lerp(copy(want.at), k);
    this.fingers.lerp(copy(want.fingers).normalize(), k);
    this.palm.lerp(copy(want.palm).normalize(), k);
    this.curl += (want.curl - this.curl) * k;
    this.points += ((want.points ? 1 : 0) - this.points) * k;
    this.waves += ((want.waves ? 1 : 0) - this.waves) * k;
  }

  /** beat = the hand goes along with the words, metres; time = for the waving. */
  show({ pose, root }: Character, side: Side, beat: number, time: number): void {
    if (this.weight < 0.015) return;
    const s = side === "Left" ? 1 : -1;
    const world = ({ x, y, z }: THREE.Vector3) =>
      new THREE.Vector3(x * s, y, z).applyQuaternion(root.quaternion);
    const shoulder = pose.worldPosition(`${side}Arm`);
    const size = (shoulder.y - root.position.y) / SHOULDER;
    const at = this.at.clone();
    at.y += beat;
    at.z += beat * 0.4;
    at.x += Math.sin(time * 11) * 0.045 * this.waves;
    const wrist = world(at).multiplyScalar(size).add(shoulder);
    pose.reach(side, wrist, world(new THREE.Vector3(0.55, -0.75, -0.35)), this.weight);
    pose.aimHand(side, { fingers: world(this.fingers), palm: world(this.palm) }, this.weight);
    if (this.points > 0.5) pose.pointFinger(side, this.weight);
    else pose.curlFingers(side, this.curl, this.weight);
  }
}

/**
 * The hands of somebody who talks: calm, everyday gestures that fit his mood and go up
 * and down with his words. They are worked out here, on top of quiet standing.
 */
export class Gestures {
  private readonly body: Character;
  private readonly hands = { Left: new Moving(), Right: new Moving() };
  /** The hand he uses most. */
  private main: Side = Math.random() < 0.75 ? "Right" : "Left";
  private now: Gesture | null = null;
  private left = 0;
  private last: Name | null = null;
  private beat = 0;
  private bow = 0;
  private tilt = 0;
  private side = 1;
  private twist = 0;
  private time = Math.random() * 50;

  constructor(body: Character) {
    this.body = body;
  }

  /** After the animation. open = how far his mouth is open, null = he is silent. */
  update(dt: number, open: number | null, mood: Mood): void {
    this.time += dt;
    this.left -= dt;
    if (open === null) this.now = null;
    else if (this.left <= 0) this.next(mood);
    const { now, main, body, hands } = this;
    const other: Side = main === "Left" ? "Right" : "Left";
    hands[main].follow(now?.main ?? null, dt);
    hands[other].follow(now?.other ?? null, dt);
    const talks = open !== null;
    this.beat = THREE.MathUtils.damp(this.beat, (open ?? 0) * 0.055, 9, dt);
    this.bow = THREE.MathUtils.damp(this.bow, now?.bow ?? 0, 3, dt);
    this.tilt = THREE.MathUtils.damp(this.tilt, (now?.tilt ?? 0) * this.side, 3.5, dt);
    const sway = talks ? Math.sin(this.time * 0.9) * 0.07 : 0;
    this.twist = THREE.MathUtils.damp(this.twist, sway, 2, dt);
    const { pose, root } = body;
    root.updateMatrixWorld(true);
    if (Math.abs(this.twist) > 0.004) pose.twist(this.twist);
    if (this.bow > 0.004) pose.bow(this.bow + this.beat * 0.4);
    if (Math.abs(this.tilt) > 0.004) pose.tilt(this.tilt);
    hands[main].show(body, main, this.beat, this.time);
    hands[other].show(body, other, this.beat * 0.8, this.time);
  }

  /** This hand takes part in the present gesture. */
  wants(side: Side): boolean {
    return this.now !== null && (side === this.main || this.now.other !== undefined);
  }

  /** True while a hand is up; then nothing else should hold it. */
  get active(): boolean {
    return this.hands.Left.weight > 0.05 || this.hands.Right.weight > 0.05;
  }

  private next(mood: Mood): void {
    // between two gestures the hands often hang down for a moment
    if (this.now && Math.random() < 0.35) {
      this.now = null;
      this.left = between(0.5, 1.4);
      return;
    }
    const names = FITTING[mood].filter((name) => name !== this.last);
    const name = names[Math.floor(Math.random() * names.length)];
    this.last = name;
    this.now = GESTURES[name];
    this.left = between(1.3, 2.8);
    this.side = Math.random() < 0.5 ? 1 : -1;
    if (Math.random() < 0.2) this.main = this.main === "Left" ? "Right" : "Left";
  }
}
