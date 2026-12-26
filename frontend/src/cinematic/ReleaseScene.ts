import * as THREE from "three";
import type { ClipName } from "../engine/AssetLoader";
import { JailWorld } from "../world/JailWorld";
import { smoothstep } from "../world/layout";
import { Actor, performanceClock } from "./Actor";
import { type Shot, aimCamera } from "./camera";
import { RELEASE_LENGTH, RELEASE_LINES } from "./script";
import {
  type Player,
  type Point,
  type Role,
  Stage,
  walk,
} from "./Stage";

/** Times of the big moments, in seconds. */
const T = {
  /** "103 days later" is on the black screen until now. */
  title: 4.2,
  scratch: 5.5,
  scratched: 6.7,
  /** The first line begins: Shanto turns round. */
  turnRound: 12.15,
  standUp: 18.0,
  shoulder: 20.0,
  letGo: 28.0,
  key: 34.4,
  unlock: 35.6,
  open: 37.3,
  farewell: 40.4,
  leave: 42.0,
  shut: 46.4,
  bars: 47.5,
  away: 51.4,
};

/** Before the marks on the wall. */
const WALL: Point = [1.42, 1.19];
/** Where the two say goodbye. */
const SHANTO: Point = [1.42, 1.0];
const TEACHER: Point = [1.7, 0.4];
const BED: Point = [2.3, -1.12];
/** Where the constable unlocks the door, and where he holds it open. */
const LOCK: Point = [-0.56, -1.3];
const ASIDE: Point = [-1.42, -0.62];

const MAIN: Record<string, Role> = {
  shanto: {
    model: "shanto_jail",
    height: 1.77,
    at: WALL,
    turn: 0,
    clip: "idle",
    walks: [
      [
        [T.turnRound + 0.2, ...WALL],
        [T.turnRound + 1.1, ...SHANTO],
      ],
      walk(T.leave, 1.25, [
        SHANTO,
        [0.75, -0.2],
        [0.35, -0.78],
        [-0.4, -0.88],
        [-0.6, -1.6],
        [-0.72, -2.7],
      ]),
      walk(T.away - 2.2, 1.3, [[-0.72, -2.7], [-0.75, -5], [-0.85, -16]]),
    ],
  },
  jakir: {
    model: "jakir",
    height: 1.71,
    at: BED,
    turn: 0,
    clip: "sit",
    up: 0.03,
    walks: [
      [
        [T.standUp, ...BED],
        [T.standUp + 0.8, 2.22, -0.72],
      ],
      walk(T.standUp + 1.0, 1.15, [[2.22, -0.72], [2.05, -0.1], TEACHER]),
      walk(44.4, 1.1, [TEACHER, [1.1, 0.55], [0.44, 0.615]]),
    ],
  },
  constable: {
    model: "police5",
    height: 1.79,
    at: [-1.25, -12.6],
    turn: 0,
    clip: "idle",
    offset: 1.3,
    walks: [
      walk(26.0, 1.55, [
        [-1.25, -12.6],
        [-1.25, -3.2],
        [-0.95, -1.9],
        LOCK,
      ]),
      [
        [T.open + 0.1, ...LOCK],
        [T.open + 1.4, ...ASIDE],
      ],
      walk(T.away - 2.0, 1.32, [[-1.2, -2.0], [-1.5, -5], [-1.4, -16]]),
    ],
  },
};

const CLIPS: ClipName[] = ["idle", "walk", "talking"];

const SHOTS: Shot[] = [
  // The last of 103 days
  {
    start: T.title,
    from: [0.98, 1.47, 0.86],
    to: [1.02, 1.45, 0.98],
    look: [1.27, 1.37, 1.7],
    fov: 36,
    fovTo: 34,
    shake: 0.25,
    steady: true,
  },
  // Morning in the cell
  {
    start: 8.3,
    from: [-1.95, 1.62, -0.95],
    to: [-1.7, 1.6, -0.55],
    look: [2.3, 1.1, 0.15],
    fov: 46,
    shake: 0.35,
    steady: true,
  },
  // "At last you are getting out today"
  {
    start: 12.2,
    from: [0.72, 1.46, 1.05],
    to: [0.78, 1.45, 0.98],
    look: [2.22, 1.1, -1.05],
    fov: 30,
    shake: 0.35,
    steady: true,
  },
  // "Yes, sir"
  {
    start: 15.2,
    from: [1.92, 1.52, -0.25],
    to: [1.88, 1.52, -0.18],
    look: [1.4, 1.54, 1.0],
    fov: 26,
    shake: 0.35,
    steady: true,
  },
  // The professor gets up and comes to him
  {
    start: 18.0,
    from: [0.2, 1.5, -0.75],
    to: [0.3, 1.5, -0.62],
    look: [2.05, 1.12, 0.1],
    lookTo: [1.75, 1.28, 0.5],
    fov: 46,
    fovTo: 42,
    shake: 0.4,
  },
  // "All that I taught you"
  {
    start: 20.9,
    from: [0.7, 1.55, 1.12],
    to: [0.76, 1.55, 1.08],
    look: [1.7, 1.47, 0.44],
    fov: 36,
    fovTo: 34,
    shake: 0.35,
    steady: true,
  },
  // Shanto listens
  {
    start: 24.6,
    from: [2.3, 1.55, 0.615],
    to: [2.25, 1.55, 0.6],
    look: [1.44, 1.5, 0.94],
    fov: 36,
    shake: 0.35,
    steady: true,
  },
  // Somebody comes along the corridor
  {
    start: 30.6,
    from: [-1.55, 1.3, 0.9],
    to: [-1.5, 1.35, 0.5],
    look: [-1.15, 1.2, -9],
    fov: 36,
    shake: 0.4,
    steady: true,
  },
  // The key turns
  {
    start: 34.3,
    from: [-0.62, 1.27, -0.72],
    to: [-0.56, 1.24, -0.76],
    look: [0.0, 1.09, -1.2],
    fov: 32,
    shake: 0.3,
    steady: true,
  },
  // The door opens
  {
    start: 37.1,
    from: [3.3, 1.6, -0.4],
    to: [3.12, 1.58, -0.36],
    look: [0.1, 1.22, -0.14],
    fov: 42,
    shake: 0.4,
    steady: true,
  },
  // Goodbye
  {
    start: T.farewell,
    from: [0.4, 1.56, 1.15],
    to: [0.42, 1.55, 1.05],
    look: [1.6, 1.42, 0.6],
    fov: 42,
    shake: 0.35,
    steady: true,
  },
  // Out of the cell
  {
    start: 42.7,
    from: [-1.3, 1.52, -3.5],
    to: [-1.45, 1.52, -3.65],
    look: [0.1, 1.2, -0.7],
    lookTo: [-0.3, 1.2, -0.9],
    fov: 40,
    shake: 0.4,
    steady: true,
  },
  // The professor stays behind
  {
    start: T.bars,
    from: [-0.98, 1.5, -0.1],
    to: [-0.88, 1.5, -0.05],
    look: [0.38, 1.45, 0.53],
    fov: 36,
    shake: 0.35,
    steady: true,
  },
  // Towards the light
  {
    start: T.away,
    from: [-1.2, 1.5, -0.4],
    to: [-1.18, 1.5, -2.2],
    look: [-1.12, 1.2, -14],
    fov: 38,
    shake: 0.4,
    steady: true,
  },
];

/**
 * The third film: after 103 days in jail Shanto says goodbye to Professor Jakir,
 * and a constable leads him out. It ends the first part of the story.
 */
export class ReleaseScene extends Stage {
  /** 1 = white: the daylight at the gate. */
  private white = 0;
  private clock = 0;
  private readonly world: JailWorld;
  private readonly ready: Promise<unknown>;
  private readonly stone: THREE.Mesh;
  private readonly book: THREE.Group;
  private readonly keys: THREE.Group;
  private readonly key: THREE.Mesh;

  static readonly LENGTH = RELEASE_LENGTH;

  static async create(renderer: THREE.WebGLRenderer): Promise<ReleaseScene> {
    renderer.toneMappingExposure = JailWorld.EXPOSURE;
    await document.fonts.load('600 96px "Hind Siliguri"', TITLE);
    const film = new ReleaseScene(await JailWorld.create(renderer));
    await film.ready;
    return film;
  }

  private constructor(world: JailWorld) {
    super();
    this.gait = { start: 0.72, stop: 0.68, rest: 0.5 };
    this.world = world;
    world.addTo(this.scene);
    const loading: Promise<unknown>[] = [];
    for (const [name, role] of Object.entries(MAIN)) {
      const actor = new Actor({ model: role.model, height: role.height });
      actor.ground = () => 0;
      actor.root.position.set(role.at[0], role.up ?? 0, role.at[1]);
      actor.root.rotation.y = role.turn;
      this.cast[name] = {
        actor,
        role,
        walk: 0,
        began: 0,
        velocity: new THREE.Vector3(),
        shadow: this.footShadow(),
        skins: [],
      };
      const clips = [...new Set<ClipName>([role.clip, ...CLIPS])];
      loading.push(
        actor.load(clips).then(() => {
          actor.play(role.clip, 0);
          actor.setAnimationTime(role.offset ?? 0);
          world.light.lightAll(actor.root, PEOPLE);
        }),
      );
      this.scene.add(actor.root);
    }
    this.stone = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.014, 1),
      new THREE.MeshStandardMaterial({ color: "#8d877b", roughness: 0.95 }),
    );
    this.book = openBook();
    const iron = new THREE.MeshStandardMaterial({
      color: "#a79f90",
      roughness: 0.35,
      metalness: 0.35,
    });
    this.key = bigKey(iron);
    this.keys = keyRing(iron);
    for (const o of [this.stone, this.book, this.key, this.keys]) {
      o.traverse((m) => {
        m.castShadow = true;
        m.receiveShadow = true;
      });
      world.light.lightAll(o);
      this.scene.add(o);
    }
    this.ready = Promise.all(loading);
  }

  /** Moves the film forward. Always use the same dt for the same result. */
  step(dt: number, pictureHeight: number): void {
    this.clock += dt;
    this.time = Math.round(this.clock * 1e6) / 1e6;
    performanceClock.time = this.time;
    this.swing();
    this.direct(dt);
    for (const [name, p] of Object.entries(this.cast)) {
      this.follow(p, dt);
      p.actor.act(dt, this.voiceOf(name, RELEASE_LINES));
      p.actor.footsteps(() => {
        if (p.actor.animation !== "walk") return;
        const near = this.camera.position.distanceTo(p.actor.root.position);
        this.steps.push({ time: this.time, who: name, near });
      });
    }
    this.hands();
    this.shadows();
    this.moveCamera(pictureHeight);
  }

  // ---------------------------------------------------------------- the people

  /** The cell door: how far it is open now, 0 to 1. */
  private swing(): void {
    const t = this.time;
    const open = smoothstep(T.open + 0.1, T.open + 1.7, t);
    // it is pushed shut and falls into the lock
    const back = THREE.MathUtils.clamp((t - T.shut + 1.15) / 1.15, 0, 1);
    this.world.openDoor(open * (1 - back * back * (1.6 - 0.6 * back)));
  }

  private direct(dt: number): void {
    const t = this.time;
    const { shanto, jakir, constable } = this.cast;
    const s = shanto.actor;
    const j = jakir.actor;
    const c = constable.actor;
    const between = (a: number, b: number) => t >= a && t < b;
    const nod = (from: number, times = 1) =>
      between(from, from + 0.62 * times)
        ? Math.sin(((t - from) / 0.62) * Math.PI) ** 2 * 0.17
        : 0;
    const low = (p: THREE.Vector3, by: number) => p.setY(p.y - by);
    const door = new THREE.Vector3(-0.4, 1.5, -1.1);

    // Shanto
    if (t < T.turnRound - 0.3)
      this.look(
        shanto,
        t < 8 ? JailWorld.scratch(0.5) : JailWorld.scratch(-3),
        dt,
      );
    else if (t < T.turnRound + 0.5) this.look(shanto, null, dt);
    else if (t < 36.3)
      this.look(shanto, low(this.eyes("jakir"), nod(16.0) + nod(28.5, 2)), dt);
    else if (t < 39.9) this.look(shanto, door, dt);
    else if (t < T.leave + 0.1)
      this.look(shanto, low(this.eyes("jakir"), nod(41.2)), dt);
    else if (between(44.9, 46.4)) this.look(shanto, this.eyes("jakir"), dt);
    else if (between(53.0, 55.0))
      this.look(shanto, s.near(1.2, 1.55, -0.25), dt);
    else this.look(shanto, null, dt);
    if (between(T.turnRound, 36.3)) this.face(shanto, j.root.position, 4, dt);
    else if (between(36.3, 39.9))
      this.face(shanto, new THREE.Vector3(0, 0, 0.1), 3, dt);
    else if (between(39.9, T.leave)) this.face(shanto, j.root.position, 5, dt);
    s.expression =
      t < 11.5
        ? { browSad: 0.45, browDown: 0.15 }
        : between(15.2, 18.6) || between(40.4, 42.6)
          ? { wide: 0.28, browSad: 0.25 }
          : between(20.5, 30.5)
            ? { browDown: 0.35, browSad: 0.25 }
            : { browSad: 0.25, wide: 0.12 };

    // the professor
    const page = j.near(0, 0.78, 0.42);
    if (t < 12.2)
      this.look(
        jakir,
        page.lerp(this.eyes("shanto"), smoothstep(11.2, 12.1, t)),
        dt,
      );
    else if (between(37.0, 39.8)) this.look(jakir, door, dt);
    else if (t < 46.2)
      this.look(
        jakir,
        low(this.eyes("shanto"), nod(24.0) + nod(41.0, 2)),
        dt,
      );
    else this.look(jakir, j.near(1.0, 1.5, 0.75), dt);
    if (between(T.standUp, T.standUp + 0.8)) {
      j.root.position.y = 0.03 * (1 - smoothstep(0, 0.6, t - T.standUp));
      j.play("idle", 0.75);
    }
    if (between(T.standUp + 2, 44.4)) this.face(jakir, s.root.position, 5, dt);
    if (t > 46) this.face(jakir, new THREE.Vector3(-2, 0, 0.1), 5, dt);
    j.expression =
      between(11.9, 18.5) || between(40.4, 43)
        ? { wide: 0.55 }
        : between(20.5, 28)
          ? { browDown: 0.3 }
          : t > 46.5
            ? { wide: 0.22, browSad: 0.5 }
            : { wide: 0.15 };

    // the constable
    c.expression = { browDown: 0.25 };
    if (between(33.0, T.open + 0.2)) {
      this.face(constable, new THREE.Vector3(0.05, 0, -1.2), 6, dt);
      this.look(constable, JailWorld.DOOR.lock, dt);
    } else if (between(T.open + 0.2, T.shut)) {
      const at = c.root.position;
      this.turn(c, Math.atan2(0.6 - at.x, -0.75 - at.z), 4, dt);
      this.look(constable, this.eyes("shanto"), dt);
    } else this.look(constable, null, dt);
    // pulling the door he goes backwards
    if (between(T.open + 0.1, T.open + 1.45)) {
      const [x, z] = [c.root.position.x - ASIDE[0], c.root.position.z - ASIDE[1]];
      if (Math.hypot(x, z) > 0.12) {
        c.play("walk", 0.3);
        c.setAnimationSpeed(-0.55);
      } else c.play("idle", 0.4);
    } else if (between(T.open + 1.45, T.shut - 1.3)) c.play("idle", 0.4);
    this.closeUp(constable, dt);
  }

  /** The constable steps forward again with the door, until it is shut. */
  private closeUp(p: Player, dt: number): void {
    const t = this.time;
    if (t < T.shut - 1.25 || t > T.away - 2.0) return;
    this.approach(p, new THREE.Vector3(-0.85, 0, -1.55), 1.2, dt);
    this.turn(p.actor, t < T.bars + 0.1 ? 1.1 : Math.PI, 4, dt);
  }

  // ---------------------------------------------------------------- hands and what they hold

  private hands(): void {
    const t = this.time;
    this.scratching(t);
    this.reading(t);
    this.comfort(t);
    this.unlocking(t);
    this.behindBars(t);
  }

  private scratching(t: number): void {
    const s = this.cast.shanto.actor;
    const w = 1 - smoothstep(7.2, 8.1, t);
    this.stone.visible = t < 11.4;
    if (!this.stone.visible) return;
    const done = THREE.MathUtils.clamp(
      (t - T.scratch) / (T.scratched - T.scratch),
      0,
      1,
    );
    this.world.lastDay.value = done;
    const point = JailWorld.scratch(done);
    // before and after, the stone does not touch the wall
    const off =
      1 -
      smoothstep(T.scratch - 0.5, T.scratch - 0.05, t) +
      smoothstep(T.scratched + 0.1, T.scratched + 0.6, t);
    point.z -= 0.012 + 0.05 * off;
    point.y += 0.02 * off + Math.sin(t * 31) * 0.0008 * (1 - off);
    if (w > 0) {
      const fingers = s.direction(0.12, 0.5, 0.86);
      const palm = s.direction(-0.55, -0.72, 0.42);
      const wrist = point
        .clone()
        .addScaledVector(fingers, -0.152)
        .addScaledVector(palm, -0.03);
      s.pose.reach("Right", wrist, s.direction(0.75, -0.9, -0.1), w);
      s.pose.aimHand("Right", { fingers, palm }, w);
      s.pose.curlFingers("Right", 0.3, w);
    }
    if (w > 0.99) this.stone.position.copy(point);
    else {
      const { fingers, palm } = s.pose.handAxes("Right");
      this.stone.position
        .copy(s.pose.worldPosition("RightHand"))
        .addScaledVector(fingers, 0.095)
        .addScaledVector(palm, 0.035);
      this.stone.visible = false;
    }
  }

  /** The professor reads, then lays the book beside him on the bed. */
  private reading(t: number): void {
    const j = this.cast.jakir.actor;
    const { height } = JailWorld.BUNK;
    const down = smoothstep(16.4, 17.6, t);
    const shut = smoothstep(12.0, 13.0, t);
    const w = 1 - smoothstep(17.5, 18.1, t);
    const lap = new THREE.Vector3(BED[0], 0.76, BED[1] + 0.36);
    const bed = new THREE.Vector3(BED[0] + 0.42, height + 0.062, BED[1] - 0.05);
    const at = lap
      .clone()
      .lerp(bed, down)
      .setY(
        THREE.MathUtils.lerp(lap.y - 0.05 * shut, bed.y, down) +
          Math.sin(down * Math.PI) * 0.1,
      );
    this.book.position.copy(at);
    this.book.rotation.set(-0.62 * (1 - down) * (1 - shut * 0.4), 0.3 * down, 0);
    if (w <= 0) return;
    for (const side of ["Left", "Right"] as const) {
      const k = side === "Right" ? 1 : -1;
      // his left hand (towards the pillow) lays the book down
      const hold = side === "Right" ? w * (1 - smoothstep(16.2, 16.8, t)) : w;
      const wrist = at
        .clone()
        .add(new THREE.Vector3(-k * 0.155, -0.035, -0.085));
      j.pose.reach(side, wrist, j.direction(k * 0.9, -0.8, -0.2), hold);
      j.pose.aimHand(
        side,
        {
          fingers: j.direction(-k * 0.45, 0.15, 0.85),
          palm: j.direction(-k * 0.35, 0.9, -0.1),
        },
        hold,
      );
      j.pose.curlFingers(side, 0.3, hold);
    }
  }

  /** The professor's hand on Shanto's shoulder. */
  private comfort(t: number): void {
    const j = this.cast.jakir.actor;
    const s = this.cast.shanto.actor;
    const w =
      smoothstep(T.shoulder + 0.4, T.shoulder + 1.2, t) *
      (1 - smoothstep(T.letGo, T.letGo + 0.8, t));
    if (w <= 0) return;
    // his right hand takes the left shoulder of the man before him
    const joint = s.pose.worldPosition("LeftArm");
    const pat = Math.max(0, Math.sin((t - 25.2) * 9)) * 0.012;
    const top = joint
      .clone()
      .addScaledVector(s.direction(1, 0, 0), 0.015)
      .addScaledVector(s.direction(0, 0, 1), 0.02)
      .setY(joint.y + 0.092 + (t > 25.2 && t < 26.3 ? pat : 0));
    top.addScaledVector(j.direction(1, 0.2, 0), Math.sin(w * Math.PI) * 0.1);
    j.pose.reach("Right", top, j.direction(0.75, -0.8, 0), w);
    const fingers = s.direction(0.1, -0.12, -1);
    j.pose.aimHand("Right", { fingers, palm: s.direction(0.05, -1, 0.1) }, w);
    j.pose.curlFingers("Right", 0.14, w);
  }

  private unlocking(t: number): void {
    const c = this.cast.constable.actor;
    const { lock } = JailWorld.DOOR;
    const w =
      smoothstep(33.5, 34.3, t) * (1 - smoothstep(T.open - 0.15, T.open + 0.1, t));
    const turned = smoothstep(T.unlock, T.unlock + 0.55, t);
    if (w > 0) {
      // knuckles up; the wrist turns with the key
      const spin = turned * 0.9 - 0.2;
      const fingers = new THREE.Vector3(0.93, -0.08, 0.36).normalize();
      const palm = new THREE.Vector3(
        0,
        -Math.cos(spin),
        -Math.sin(spin),
      ).normalize();
      const push = smoothstep(34.3, 34.9, t);
      const wrist = lock
        .clone()
        .add(new THREE.Vector3(-0.166 - 0.05 * (1 - push), 0.018, -0.045));
      c.pose.reach("Right", wrist, c.direction(0.7, -0.9, -0.2), w);
      c.pose.aimHand("Right", { fingers, palm }, w);
      c.pose.curlFingers("Right", 0.62, w);
      this.key.position.set(lock.x - 0.012 - 0.05 * (1 - push), lock.y, lock.z);
      this.key.rotation.set(-spin - 0.2, 0, 0);
    }
    this.key.visible = w > 0.9 && t > 33.9;
    // the other keys hang from the hand
    const { fingers, palm } = c.pose.handAxes("Right");
    const hang = c.pose
      .worldPosition("RightHand")
      .addScaledVector(fingers, 0.085)
      .addScaledVector(palm, 0.035);
    this.keys.position.copy(this.key.visible ? this.key.position : hang);
    if (this.key.visible) this.keys.position.x -= 0.068;
    const walking = c.animation === "walk" ? 1 : 0.15;
    this.keys.rotation.set(
      Math.sin(t * 9.4) * 0.22 * walking,
      c.root.rotation.y + 0.5,
      Math.sin(t * 11.3 + 1) * 0.16 * walking,
    );
    if (w < 0.5) c.pose.curlFingers("Right", 0.72, 1 - w);

    // he pulls the door open and later pushes it shut
    const pull =
      smoothstep(T.open - 0.3, T.open + 0.05, t) *
      (1 - smoothstep(T.shut + 0.05, T.shut + 0.55, t));
    if (pull <= 0) return;
    const grip = this.world.onDoor(1.27, JailWorld.DOOR.width - 0.03, 0.085);
    c.pose.reach("Left", grip, c.direction(-0.7, -0.9, 0), pull);
    c.pose.aimHand(
      "Left",
      { fingers: c.direction(0.3, 0.25, 1), palm: c.direction(0.9, 0, -0.35) },
      pull,
    );
    c.pose.curlFingers("Left", 0.6, pull);
  }

  /** The professor holds the bars and looks after Shanto. */
  private behindBars(t: number): void {
    const j = this.cast.jakir.actor;
    const w = smoothstep(46.0, 46.9, t);
    if (w <= 0) return;
    for (const [side, z, y] of [
      ["Left", 0.773, 1.3],
      ["Right", 0.3095, 1.35],
    ] as const) {
      const k = side === "Right" ? 1 : -1;
      const fingers = j.direction(-k * 0.1, 0.25, 1);
      const palm = j.direction(-k, 0, 0.1);
      // the bar lies across the palm
      const wrist = new THREE.Vector3(0.05, y, z)
        .addScaledVector(fingers, -0.082)
        .addScaledVector(palm, -0.034);
      j.pose.reach(side, wrist, j.direction(k * 0.6, -1, -0.1), w);
      j.pose.aimHand(
        side,
        { fingers, palm },
        w,
      );
      j.pose.curlFingers(side, 0.7, w);
    }
  }

  private shadows(): void {
    for (const { actor, shadow, role } of Object.values(this.cast)) {
      const at = actor.root.position;
      const hips = actor.pose.worldPosition("Hips");
      const sitting = role.clip === "sit" && this.time < T.standUp + 0.4;
      shadow.position.set(
        (hips.x + at.x) / 2,
        0.006,
        (hips.z + at.z) / 2 + (sitting ? 0.42 : 0),
      );
      shadow.visible = at.x > -2.2;
    }
  }

  // ---------------------------------------------------------------- the picture

  private moveCamera(pictureHeight: number): void {
    const t = this.time;
    aimCamera(this.camera, SHOTS, t, RELEASE_LENGTH);
    this.camera.updateMatrixWorld();
    this.world.update(t, pictureHeight);
    if (t > T.away - 0.01 || (t > 30.5 && t < 34.3)) this.world.shine(-14.6, 2);
    else if (t >= 42.69 && t < T.bars - 0.01) this.world.shine(-5, 14.4);
    else this.world.shine(-6, 6);
    this.white = smoothstep(57.0, 58.5, t);
    this.black = Math.max(
      1 - smoothstep(T.title, T.title + 0.9, t),
      smoothstep(58.6, 59.7, t),
    );
  }

  /** Draws what lies over the picture: the title, and the light at the end. */
  overlay(ink: CanvasRenderingContext2D, width: number, height: number): void {
    const fill = (color: string) => {
      ink.fillStyle = color;
      ink.fillRect(0, 0, width, height);
    };
    if (this.white > 0) fill(`rgba(255,250,240,${this.white})`);
    if (this.black > 0) fill(`rgba(0,0,0,${this.black})`);
    const t = this.time;
    const title = smoothstep(0.5, 1.5, t) * (1 - smoothstep(3.15, 3.93, t));
    if (title <= 0) return;
    ink.fillStyle = "rgb(238,232,220)";
    ink.font = `600 ${Math.round(height * (0.088 + t * 0.0012))}px "Hind Siliguri"`;
    ink.textAlign = "center";
    ink.textBaseline = "middle";
    ink.fillText(TITLE, width / 2, height / 2);
    // it fades as a whole, so that no seams between the letters are seen
    fill(`rgba(0,0,0,${1 - title})`);
  }

  dispose(): void {
    this.world.dispose();
  }
}

/** People get more of the light in the air, as if a reflector stood beside the camera. */
const PEOPLE = 2.3;

const TITLE = "১০৩ দিন পর…";

// ---------------------------------------------------------------- small things

/** An open book: two leaves of pages in a cloth cover. */
function openBook(): THREE.Group {
  const book = new THREE.Group();
  const paper = new THREE.MeshStandardMaterial({
    color: "#cfc3a6",
    roughness: 0.95,
  });
  const cover = new THREE.MeshStandardMaterial({
    color: "#5e2b25",
    roughness: 0.8,
  });
  const print = document.createElement("canvas");
  print.width = 128;
  print.height = 180;
  const ink = print.getContext("2d")!;
  ink.fillStyle = "#cfc3a6";
  ink.fillRect(0, 0, 128, 180);
  ink.fillStyle = "#5d5648";
  for (let y = 16; y < 166; y += 7)
    ink.fillRect(12, y, y % 35 === 16 ? 66 : 104, 2.4);
  const map = new THREE.CanvasTexture(print);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const page = new THREE.MeshStandardMaterial({ map, roughness: 0.95 });
  for (const side of [-1, 1]) {
    const pages = new THREE.Mesh(
      new THREE.BoxGeometry(0.135, 0.012, 0.195),
      [paper, paper, page, paper, paper, paper],
    );
    pages.position.set(side * 0.067, 0.01, 0);
    pages.rotation.z = side * 0.1;
    const back = new THREE.Mesh(
      new THREE.BoxGeometry(0.142, 0.003, 0.205),
      cover,
    );
    back.position.set(side * 0.069, 0.0015, 0);
    back.rotation.z = side * 0.1;
    book.add(pages, back);
  }
  return book;
}

/** An old iron key; its tip points along +x. */
function bigKey(iron: THREE.Material): THREE.Mesh {
  const stem = new THREE.CylinderGeometry(0.0036, 0.0036, 0.06, 12);
  stem.rotateZ(Math.PI / 2);
  const mesh = new THREE.Mesh(stem, iron);
  const bow = new THREE.Mesh(new THREE.TorusGeometry(0.014, 0.003, 10, 24), iron);
  bow.position.x = -0.044;
  bow.scale.y = 0.8;
  const collar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0055, 0.0055, 0.004, 12).rotateZ(Math.PI / 2),
    iron,
  );
  collar.position.x = -0.026;
  mesh.add(bow, collar);
  return mesh;
}

/** A ring with more keys, hanging down from its origin. */
function keyRing(iron: THREE.Material): THREE.Group {
  const keys = new THREE.Group();
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.034, 0.0018, 8, 40),
    iron,
  );
  ring.position.y = -0.03;
  keys.add(ring);
  [-0.55, -0.2, 0.12, 0.5].forEach((lean, i) => {
    const key = bigKey(iron);
    key.scale.setScalar(0.8 + 0.08 * (i % 2));
    const hold = new THREE.Group();
    // from the lowest part of the ring straight down
    hold.position.set(Math.sin(lean) * 0.034, -0.03 - Math.cos(lean) * 0.034, 0);
    hold.rotation.set(0.12 * (i - 1.5), i * 0.7, lean * 0.45);
    key.rotation.z = -Math.PI / 2;
    key.position.y = -0.045;
    hold.add(key);
    keys.add(hold);
  });
  return keys;
}
