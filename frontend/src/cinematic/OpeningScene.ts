import * as THREE from "three";
import type { ClipName } from "../engine/AssetLoader";
import {
  Character,
  type CharacterOptions,
  type FaceShape,
} from "../entities/Character";
import { VillageWorld } from "../world/VillageWorld";
import { noise, smoothstep } from "../world/layout";
import { FIGHT_PLACES, FILM_LENGTH, LINES } from "./script";
import voiceShapes from "./voiceShapes.json";

type Name = keyof typeof FIGHT_PLACES;
type Expression = Partial<Record<FaceShape, number>>;
type Vec = [number, number, number];

const CLIPS: ClipName[] = [
  "idle",
  "walk",
  "talking",
  "angry",
  "point",
  "fight_idle",
  "cross",
];

/** A film actor: a character that can also act (look, talk, gesture). */
class Actor extends Character {
  /** Name of whoever this actor looks at. */
  watching: Name | null = null;
  expression: Expression = {};
  private readonly face: Record<FaceShape, number> = {
    jawOpen: 0,
    wide: 0,
    pucker: 0,
    blink: 0,
    browDown: 0,
    browSad: 0,
    frown: 0,
    sneer: 0,
  };
  readonly lookPoint = new THREE.Vector3(0, 1.5, 0);
  /** 0..1: hands folded in front of the chest, begging. */
  begging = 0;
  /** 0..1: the stick stands on the ground in front. */
  leaning = 0;
  /** 0..1: the stick is lifted, ready to strike. */
  raised = 0;

  async prepare(): Promise<void> {
    await this.load(CLIPS);
  }

  act(dt: number, voice: { open: number; shape: number } | null): void {
    this.update(dt);
    this.root.updateMatrixWorld(true);
    const yaw = this.root.rotation.y;
    this.pose.lookAt(this.lookPoint, yaw, this.watching ? 0.85 : 0);
    if (this.begging > 0) this.beg();
    if (this.leaning > 0 || this.raised > 0) this.holdStick();

    const want: Expression = { ...this.expression };
    if (voice) {
      want.jawOpen = voice.open * 0.5;
      want.wide = Math.max(0, voice.shape) * voice.open * 0.6;
      want.pucker = Math.max(0, -voice.shape) * voice.open * 0.7;
    }
    for (const key of Object.keys(this.face) as FaceShape[]) {
      if (key === "blink") continue;
      const quick = key === "jawOpen" || key === "wide" || key === "pucker";
      this.face[key] = THREE.MathUtils.damp(
        this.face[key],
        want[key] ?? 0,
        quick ? 28 : 5,
        dt,
      );
      this.setFace(key, this.face[key]);
    }
  }

  /** A point given as right / up / forward of this actor. */
  private near(right: number, up: number, front: number): THREE.Vector3 {
    const s = Math.sin(this.root.rotation.y);
    const c = Math.cos(this.root.rotation.y);
    return new THREE.Vector3(
      this.root.position.x - c * right + s * front,
      up,
      this.root.position.z + s * right + c * front,
    );
  }

  private direction(right: number, up: number, front: number): THREE.Vector3 {
    return this.near(right, up, front)
      .sub(this.near(0, 0, 0))
      .normalize();
  }

  private beg(): void {
    const w = this.begging;
    const chest = this.pose.worldPosition("Spine2");
    const shake = Math.sin(performanceClock.time * 5.2) * 0.008;
    const y = chest.y + 0.03 + shake;
    const reach =
      0.3 + Math.sin(performanceClock.time * 1.3) * 0.02 + this.chestFront();
    for (const side of ["Left", "Right"] as const) {
      const s = side === "Right" ? 1 : -1;
      const out = this.direction(s, -0.9, 0.1);
      this.pose.reach(side, this.near(s * 0.03, y - 0.08, reach), out, w);
      this.pose.aimHand(
        side,
        {
          fingers: this.direction(0, 1, 0.42),
          palm: this.direction(-s, 0, 0),
        },
        w,
      );
      this.pose.curlFingers(side, 0.06, w);
    }
  }

  /** How far the chest is in front of the feet (a stooped back). */
  private chestFront(): number {
    const chest = this.pose.worldPosition("Spine2").sub(this.root.position);
    return chest.dot(this.direction(0, 0, 1)) + 0.02;
  }

  private holdStick(): void {
    const up = this.raised;
    if (this.leaning > 0) {
      this.pose.reach(
        "Right",
        this.near(0.36, 1.0, 0.27),
        this.direction(1, -0.7, -0.5),
        this.leaning,
      );
      this.pose.aimHand(
        "Right",
        {
          fingers: this.direction(-0.35, 0.05, 1),
          palm: this.direction(-1, 0, -0.35),
        },
        this.leaning,
      );
    }
    if (up > 0) {
      this.pose.reach(
        "Right",
        this.near(0.42, 1.6, 0.24),
        this.direction(1, -0.3, -0.1),
        up,
      );
      // the long end of the stick points up and a little forward
      const long = this.direction(0.25, 1, 0.3);
      const fingers = this.direction(-0.75, 0, 0.65);
      fingers.addScaledVector(long, -fingers.dot(long)).normalize();
      this.pose.aimHand(
        "Right",
        { fingers, palm: fingers.clone().cross(long) },
        up,
      );
    }
    this.pose.curlFingers("Right", 0.82);
  }
}

/** The film clock, for small repeating movements. */
const performanceClock = { time: 0 };

const CAST: Record<Name, CharacterOptions> = {
  shanto: { model: "shanto", height: 1.77 },
  farmer: { model: "farmer", height: 1.62 },
  goon1: { model: "goon1", height: 1.79 },
  goon2: { model: "goon2", height: 1.76, prop: "lathi" },
  goon3: { model: "goon3", height: 1.74 },
  goon4: { model: "goon4", height: 1.72 },
  goon5: { model: "goon5", height: 1.81, prop: "lathi" },
  goon6: { model: "goon6", height: 1.83 },
};

/** Where everyone stands at the start: x, z. */
const START: Record<Name, [number, number]> = {
  shanto: [-0.25, -40],
  farmer: [7.3, 0.1],
  goon1: [5.55, 0.15],
  goon2: [6.15, 1.45],
  goon3: [4.75, -1.0],
  goon4: [4.7, 1.25],
  goon5: [6.6, -1.55],
  goon6: [8.5, -1.75],
};

/**
 * Someone walks a path: a list of points with the time to be there.
 * Big jumps happen just before a cut, so nobody sees them.
 */
type Path = [time: number, x: number, z: number][];

const WALKS: Partial<Record<Name, Path>> = {
  shanto: [
    [0, -0.25, -40],
    [6.97, -0.25, -30.6],
    [6.98, -0.25, -19.5],
    [25.9, -0.25, -19.5],
    [31.47, -0.1, -12.0],
    [31.48, -0.1, -9.6],
    [35.0, 0.5, -4.85],
    [36.7, 2.2, -2.9],
  ],
  goon3: [
    [40.0, 4.75, -1.0],
    [41.3, 4.0, -1.75],
  ],
  farmer: [
    [22.6, 7.3, 0.1],
    [23.5, 7.75, 0.15],
  ],
  goon6: [
    [50.87, 8.5, -1.75],
    [50.88, 5.75, -3.35],
    [52.9, 3.6, -2.75],
  ],
};

/** The camera: from, to, looking from, looking to, and the lens. */
interface Shot {
  start: number;
  from: Vec;
  to?: Vec;
  look: Vec;
  lookTo?: Vec;
  fov: number;
  fovTo?: number;
  /** Hand-held movement: 0 = on rails. */
  shake?: number;
  /** Move at a steady speed instead of easing in and out. */
  steady?: boolean;
}

const SHOTS: Shot[] = [
  // The village from above, sinking down to the field
  {
    start: 0,
    from: [-11, 10.5, 31],
    to: [-1.6, 2.1, 9.2],
    look: [3, 1.5, -12],
    lookTo: [6, 1.15, 0],
    fov: 42,
    fovTo: 38,
    shake: 0.15,
  },
  // Six men around one old man
  {
    start: 7.0,
    from: [1.9, 1.55, 3.7],
    to: [2.3, 1.5, 3.45],
    look: [6.3, 1.15, 0.35],
    fov: 33,
    shake: 0.5,
    steady: true,
  },
  {
    start: 11.1,
    from: [5.75, 1.42, -0.95],
    to: [5.95, 1.4, -0.85],
    look: [7.25, 1.27, 0.1],
    fov: 32,
    shake: 0.5,
    steady: true,
  },
  // Over the old man's shoulder: no pity in their faces
  {
    start: 13.6,
    from: [8.75, 1.62, 1.0],
    to: [8.6, 1.6, 0.8],
    look: [5.7, 1.35, 0.1],
    fov: 34,
    shake: 0.5,
    steady: true,
  },
  {
    start: 15.2,
    from: [6.45, 1.36, 0.62],
    to: [6.55, 1.36, 0.58],
    look: [7.25, 1.33, 0.09],
    fov: 30,
    shake: 0.5,
    steady: true,
  },
  // Boss
  {
    start: 17.5,
    from: [6.75, 1.5, -0.62],
    to: [6.62, 1.52, -0.56],
    look: [5.55, 1.55, 0.18],
    fov: 30,
    shake: 0.5,
    steady: true,
  },
  // The threat
  {
    start: 21.4,
    from: [6.85, 1.36, -0.72],
    to: [6.75, 1.34, -0.55],
    look: [6.12, 1.52, 1.4],
    fov: 42,
    shake: 1,
    steady: true,
  },
  {
    start: 23.9,
    from: [5.2, 1.56, 1.2],
    to: [5.32, 1.54, 1.12],
    look: [7.35, 1.28, 0.55],
    fov: 40,
    shake: 1,
    steady: true,
  },
  // Shanto on the road: feet and dust, then the man
  {
    start: 26.0,
    from: [0.85, 0.24, -17.2],
    to: [0.95, 0.24, -14.2],
    look: [-0.25, 0.28, -18.9],
    lookTo: [-0.2, 0.26, -15.9],
    fov: 36,
    shake: 0.4,
    steady: true,
  },
  {
    start: 28.7,
    from: [0.55, 1.5, -12.6],
    to: [0.7, 1.5, -9.4],
    look: [-0.22, 1.32, -16],
    lookTo: [-0.1, 1.36, -12.2],
    fov: 32,
    shake: 0.7,
    steady: true,
  },
  // He walks up to them
  {
    start: 31.5,
    from: [-1.6, 1.75, -13],
    to: [-0.8, 1.7, -8.0],
    look: [2.6, 1.1, -3],
    lookTo: [4.2, 1.15, -1],
    fov: 40,
    shake: 0.5,
    steady: true,
  },
  {
    start: 36.0,
    from: [3.45, 1.55, -1.65],
    to: [3.35, 1.56, -1.72],
    look: [2.2, 1.55, -2.85],
    fov: 32,
    shake: 0.5,
    steady: true,
  },
  // Who are you?
  {
    start: 39.95,
    from: [1.1, 1.62, -2.35],
    to: [1.3, 1.6, -2.3],
    look: [4.0, 1.38, -2.05],
    fov: 36,
    shake: 0.6,
    steady: true,
  },
  {
    start: 44.2,
    from: [3.15, 1.52, -1.95],
    to: [3.02, 1.54, -2.06],
    look: [2.2, 1.57, -2.88],
    fov: 30,
    shake: 0.5,
    steady: true,
  },
  {
    start: 48.15,
    from: [3.55, 1.48, -0.25],
    to: [3.68, 1.5, -0.1],
    look: [4.62, 1.5, 1.22],
    fov: 31,
    shake: 0.7,
    steady: true,
  },
  // The first blow
  {
    start: 50.9,
    from: [1.35, 1.3, -3.95],
    to: [1.6, 1.32, -3.75],
    look: [4.7, 1.25, -2.7],
    lookTo: [3.4, 1.4, -2.75],
    fov: 42,
    shake: 1.2,
    steady: true,
  },
  {
    start: 53.35,
    from: [2.42, 1.52, -2.62],
    look: [3.5, 1.52, -2.76],
    fov: 52,
    shake: 1.6,
  },
];

/** The picture turns black here: the blow lands. */
const BLACK_AT = 54.35;
const BLOW_AT = 53.2;

/** One moment in the acting. */
type Cue = [time: number, who: Name | Name[], run: (a: Actor) => void];

const GOONS: Name[] = ["goon1", "goon2", "goon3", "goon4", "goon5", "goon6"];

const CUES: Cue[] = [
  [
    0,
    GOONS,
    (a) => {
      a.play("idle", 0);
      a.setAnimationTime(((a.name.charCodeAt(4) - 48) * 1.37) % 8);
    },
  ],
  [0, GOONS, (a) => (a.watching = "farmer")],
  [0, GOONS, (a) => (a.expression = { browDown: 0.55, sneer: 0.2 })],
  [0, "farmer", (a) => a.play("idle", 0)],
  [0, "farmer", (a) => (a.watching = "goon1")],
  [0, "farmer", (a) => (a.expression = { browSad: 1, frown: 0.4 })],
  [0, "shanto", (a) => a.play("walk", 0)],
  [17.6, "goon1", (a) => a.play("talking", 0.4)],
  [21.4, "goon1", (a) => a.play("idle", 0.5)],
  [
    21.3,
    "goon2",
    (a) => (a.expression = { browDown: 1, sneer: 0.8, frown: 0.3 }),
  ],
  [22.4, "farmer", (a) => (a.watching = "goon2")],
  [
    22.4,
    "farmer",
    (a) => (a.expression = { browSad: 1, frown: 0.7, jawOpen: 0.12 }),
  ],
  [28.9, "shanto", (a) => (a.watching = "farmer")],
  [29.6, "shanto", (a) => (a.expression = { browDown: 0.7 })],
  [34.6, ["goon3", "goon5"], (a) => (a.watching = "shanto")],
  [35.4, ["goon1", "goon4", "goon6"], (a) => (a.watching = "shanto")],
  [36.0, ["goon2", "farmer"], (a) => (a.watching = "shanto")],
  [36.7, "shanto", (a) => a.play("idle", 0.35)],
  [37.0, "shanto", (a) => (a.watching = "goon1")],
  [39.9, "shanto", (a) => (a.watching = "goon3")],
  [40.0, "goon3", (a) => a.play("walk", 0.2)],
  [40.0, "goon3", (a) => (a.expression = { browDown: 0.9, sneer: 0.5 })],
  [41.2, "goon3", (a) => a.play("angry", 0.3)],
  [44.1, "goon3", (a) => a.play("idle", 0.5)],
  [44.2, "shanto", (a) => a.play("talking", 0.4)],
  [44.2, "shanto", (a) => (a.expression = { browDown: 1, frown: 0.2 })],
  [48.1, "shanto", (a) => a.play("idle", 0.4)],
  [48.1, "shanto", (a) => (a.watching = "goon4")],
  [48.0, "goon4", (a) => a.play("angry", 0.3)],
  [48.0, "goon4", (a) => (a.expression = { browDown: 1, sneer: 0.7 })],
  [50.8, "goon4", (a) => a.play("idle", 0.4)],
  [50.9, "goon6", (a) => a.play("walk", 0.1)],
  [
    50.9,
    "goon6",
    (a) => (a.expression = { browDown: 1, sneer: 1, jawOpen: 0.15 }),
  ],
  [51.2, "shanto", (a) => (a.watching = "goon6")],
  [52.1, "shanto", (a) => a.play("fight_idle", 0.5)],
  [52.7, "goon6", (a) => a.play("cross", 0.2, true)],
  [
    52.7,
    "goon6",
    (a) => (a.expression = { browDown: 1, sneer: 1, jawOpen: 0.4 }),
  ],
];

/**
 * The opening film, played by the game's own characters in the game's own
 * village. It always runs the same way, so it can be saved as a video
 * (see tools/render-film) and looks exactly like the game that follows.
 */
export class OpeningScene {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.05, 420);
  /** Times when a foot comes down: for the sound of the steps. */
  readonly steps: { time: number; who: Name; near: number }[] = [];
  time = 0;
  /** 0 = normal picture, 1 = black. */
  black = 0;
  private readonly world: VillageWorld;
  private readonly cast = {} as Record<Name, Actor>;
  private cue = 0;
  private readonly cues = [...CUES].sort((a, b) => a[0] - b[0]);

  static async create(
    renderer: THREE.WebGLRenderer,
    density: number,
  ): Promise<OpeningScene> {
    const film = new OpeningScene(await VillageWorld.create(renderer, density));
    await Promise.all(Object.values(film.cast).map((a) => a.prepare()));
    for (const a of Object.values(film.cast)) film.scene.add(a.root);
    return film;
  }

  private constructor(world: VillageWorld) {
    this.world = world;
    world.addTo(this.scene);
    for (const name of Object.keys(CAST) as Name[]) {
      const actor = new Actor(CAST[name]);
      const [x, z] = START[name];
      actor.root.position.set(x, 0, z);
      this.cast[name] = actor;
      actor.root.rotation.y =
        name === "shanto"
          ? 0
          : name === "farmer"
            ? -Math.PI / 2
            : Math.atan2(START.farmer[0] - x, START.farmer[1] - z);
    }
  }

  get sun(): THREE.DirectionalLight {
    return this.world.sun;
  }

  /** Moves the film forward. Always use the same dt for the same result. */
  step(dt: number, pictureHeight: number): void {
    this.time += dt;
    performanceClock.time = this.time;
    while (this.cue < this.cues.length && this.cues[this.cue][0] <= this.time) {
      const [, who, run] = this.cues[this.cue++];
      for (const n of [who].flat()) run(this.cast[n]);
    }
    for (const name of Object.keys(this.cast) as Name[]) this.move(name, dt);
    this.gestures();
    for (const name of Object.keys(this.cast) as Name[]) {
      const actor = this.cast[name];
      if (actor.watching) {
        const eyes = this.cast[actor.watching].pose.worldPosition("Head");
        eyes.y += 0.06;
        actor.lookPoint.lerp(eyes, 1 - Math.exp(-7 * dt));
      }
      actor.act(dt, this.voiceOf(name));
      actor.footsteps((x, z) => {
        if (!this.isWalking(name)) return;
        this.world.dust.puff(x, z, name === "shanto" ? 1.15 : 0.6);
        const near = this.camera.position.distanceTo(actor.root.position);
        this.steps.push({ time: this.time, who: name, near });
      });
    }
    this.moveCamera(pictureHeight);
    this.world.update(dt, this.camera);
  }

  private voiceOf(name: Name): { open: number; shape: number } | null {
    for (const l of LINES) {
      if (l.who !== name) continue;
      const i = Math.floor((this.time - l.start) * 30);
      const data = voiceShapes[l.voice];
      if (i >= 0 && i < data.open.length)
        return { open: data.open[i] / 100, shape: data.shape[i] / 100 };
    }
    return null;
  }

  private isWalking(name: Name): boolean {
    return this.cast[name].animation === "walk";
  }

  private move(name: Name, dt: number): void {
    const actor = this.cast[name];
    const path = WALKS[name];
    const at = actor.root.position;
    if (path && this.time >= path[0][0]) {
      let i = 0;
      while (i < path.length - 2 && this.time >= path[i + 1][0]) i++;
      const [t0, x0, z0] = path[i];
      const [t1, x1, z1] = path[i + 1];
      const last = i === path.length - 2;
      let k = Math.min(1, Math.max(0, (this.time - t0) / (t1 - t0)));
      // slow down gently at the end of the walk
      if (last) k = k + k * (1 - k) * 0.35;
      at.set(x0 + (x1 - x0) * k, 0, z0 + (z1 - z0) * k);
      const pace = Math.hypot(x1 - x0, z1 - z0) / (t1 - t0);
      if (pace < 3 && pace > 0.1 && k < 1 && this.isWalking(name)) {
        actor.setAnimationSpeed(Math.max(0.6, pace / WALK_PACE));
        if (name !== "farmer")
          this.turn(actor, Math.atan2(x1 - x0, z1 - z0), 5, dt);
        return;
      }
    }
    if (actor.watching && actor.animation !== "walk") {
      const other = this.cast[actor.watching].root.position;
      const angle = Math.atan2(other.x - at.x, other.z - at.z);
      const off = Math.atan2(
        Math.sin(angle - actor.root.rotation.y),
        Math.cos(angle - actor.root.rotation.y),
      );
      // small turns with the head only
      if (Math.abs(off) > 0.5 || name === "shanto")
        this.turn(actor, angle, 2.6, dt);
    }
  }

  private turn(actor: Actor, angle: number, rate: number, dt: number): void {
    const now = actor.root.rotation.y;
    const diff = Math.atan2(Math.sin(angle - now), Math.cos(angle - now));
    actor.root.rotation.y += diff * (1 - Math.exp(-rate * dt));
  }

  private gestures(): void {
    const t = this.time;
    const { farmer, goon2, goon5 } = this.cast;
    farmer.begging = smoothstep(0, 1, t) * (1 - smoothstep(35.8, 36.8, t));
    goon5.leaning = 1 - smoothstep(51.2, 52, t);
    goon2.raised = smoothstep(21.5, 22.0, t) * (1 - smoothstep(26.6, 27.6, t));
    goon2.leaning = 1 - goon2.raised - smoothstep(51.4, 52.2, t);
    // he shakes the stick with his words
    if (goon2.raised > 0.5) goon2.raised -= Math.max(0, Math.sin(t * 7)) * 0.1;
  }

  private moveCamera(pictureHeight: number): void {
    let i = 0;
    while (i < SHOTS.length - 1 && this.time >= SHOTS[i + 1].start - 1e-6) i++;
    const s = SHOTS[i];
    const end = SHOTS[i + 1]?.start ?? BLACK_AT;
    let k = Math.min(1, (this.time - s.start) / (end - s.start));
    if (!s.steady) k = smoothstep(0, 1, k);
    const from = new THREE.Vector3(...s.from).lerp(
      new THREE.Vector3(...(s.to ?? s.from)),
      k,
    );
    const look = new THREE.Vector3(...s.look).lerp(
      new THREE.Vector3(...(s.lookTo ?? s.look)),
      k,
    );
    const hand = (s.shake ?? 0) * 0.011;
    const drift = (seed: number) =>
      (noise(this.time * 0.8 + seed, seed) - 0.5) * 2 +
      (noise(this.time * 2.3 + seed, seed * 2) - 0.5) * 0.6;
    this.camera.position.set(
      from.x + drift(11) * hand,
      from.y + drift(23) * hand,
      from.z + drift(37) * hand,
    );
    const far = from.distanceTo(look);
    look.x += drift(51) * hand * far * 0.5;
    look.y += drift(63) * hand * far * 0.5;
    this.camera.lookAt(look);
    this.camera.fov = s.fov + ((s.fovTo ?? s.fov) - s.fov) * k;
    this.camera.updateProjectionMatrix();
    this.world.dust.setView(pictureHeight, this.camera.fov);
    const focus = far < 25 ? look : this.cast.farmer.root.position;
    this.world.focus(this.time < 7 ? this.cast.farmer.root.position : focus);
    this.black = Math.max(
      1 - smoothstep(0, 1.4, this.time),
      this.time >= BLACK_AT ? 1 : 0,
    );
  }

  static readonly LENGTH = FILM_LENGTH;
  static readonly BLOW_AT = BLOW_AT;

  dispose(): void {
    this.world.dispose();
  }
}

/** Metres per second at which the walk animation does not slide. */
const WALK_PACE = 1.65;
