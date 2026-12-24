import * as THREE from "three";
import type { CharacterId, ClipName } from "../engine/AssetLoader";
import { Actor, type Expression } from "./Actor";
import type { Line } from "./script";
import voiceShapes from "./voiceShapes.json";

export type Point = [x: number, z: number];
export type Stop = [time: number, x: number, z: number];

/** Metres per second at which the walk animation does not slide. */
export const WALK_PACE = 1.65;

/** Seconds a walker needs to get going, and to stop. */
const EASE = 0.3;

/** Time along a way of the given length that starts and ends softly. */
function eased(time: number, length: number): number {
  if (time < EASE) return (time * time) / (2 * EASE);
  if (time < length) return time - EASE / 2;
  const rest = Math.max(0, length + EASE - time);
  return length - (rest * rest) / (2 * EASE);
}

/** One person in the film. */
export interface Role {
  model: CharacterId;
  height: number;
  at: Point;
  /** Turn in radians: 0 looks along +Z. */
  turn: number;
  clip: ClipName;
  /** Starts the animation at another moment, so nobody moves in step. */
  offset?: number;
  /** Height of what they stand or sit on. */
  up?: number;
  walks?: Stop[][];
  expression?: Expression;
}

/** A walk at an even pace: the times follow from the way. */
export function walk(start: number, pace: number, points: Point[]): Stop[] {
  let time = start;
  return points.map(([x, z], i): Stop => {
    if (i > 0)
      time += Math.hypot(x - points[i - 1][0], z - points[i - 1][1]) / pace;
    return [time, x, z];
  });
}

/** Someone on the stage, with the plan for the film. */
export interface Player {
  actor: Actor;
  role: Role;
  walk: number;
  /** When the present walk really began. */
  began: number;
  /** Used while closing in on somebody. */
  velocity: THREE.Vector3;
  shadow: THREE.Mesh;
  skins: THREE.Mesh[];
}

/** What every film with walking people needs: the cast, their steps and their eyes. */
export abstract class Stage {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.05, 420);
  /** Times when a foot comes down: for the sound of the steps. */
  readonly steps: { time: number; who: string; near: number }[] = [];
  time = 0;
  /** 0 = normal picture, 1 = black. */
  black = 0;
  protected readonly cast: Record<string, Player> = {};
  /** Speeds at which the legs start and stop walking, and the seconds to come to rest. */
  protected gait = { start: 0.12, stop: 0.3, rest: 0.35 };

  abstract step(dt: number, pictureHeight: number): void;

  private static shadowPicture: THREE.Texture | null = null;

  /** The soft dark spot under every person. */
  protected footShadow(): THREE.Mesh {
    if (!Stage.shadowPicture) {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 64;
      const ink = canvas.getContext("2d")!;
      const g = ink.createRadialGradient(32, 32, 2, 32, 32, 32);
      g.addColorStop(0, "rgba(0,0,0,0.8)");
      g.addColorStop(0.45, "rgba(0,0,0,0.4)");
      g.addColorStop(1, "rgba(0,0,0,0)");
      ink.fillStyle = g;
      ink.fillRect(0, 0, 64, 64);
      Stage.shadowPicture = new THREE.CanvasTexture(canvas);
    }
    const shape = new THREE.PlaneGeometry(0.85, 0.85);
    shape.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(
      shape,
      new THREE.MeshBasicMaterial({
        map: Stage.shadowPicture,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      }),
    );
    this.scene.add(mesh);
    return mesh;
  }

  protected voiceOf(
    name: string,
    lines: Line[],
  ): { open: number; shape: number } | null {
    for (const l of lines) {
      if (l.who !== name) continue;
      const i = Math.floor((this.time - l.start) * 30);
      const data = voiceShapes[l.voice];
      if (i >= 0 && i < data.open.length)
        return { open: data.open[i] / 100, shape: data.shape[i] / 100 };
    }
    return null;
  }

  /** Moves somebody along the planned walks. */
  protected follow(p: Player, dt: number): void {
    const { actor, role } = p;
    if (!role.walks) return;
    const t = this.time;
    while (p.walk < role.walks.length) {
      const way = role.walks[p.walk];
      const start = way[0][0];
      if (t < start) return;
      if (p.began < start) p.began = t;
      const gone = t - p.began;
      const [end, lastX, lastZ] = way[way.length - 1];
      const at = actor.root.position;
      if (
        gone >= end - start + EASE &&
        Math.hypot(at.x - lastX, at.z - lastZ) < 0.004
      ) {
        p.walk++;
        continue;
      }
      if (Math.hypot(at.x - way[0][1], at.z - way[0][2]) > 1 && t < start + dt)
        at.set(way[0][1], at.y, way[0][2]);
      // nobody starts or stops at once
      const clock = start + eased(gone, end - start);
      let i = 0;
      while (i < way.length - 2 && clock >= way[i + 1][0]) i++;
      const [t0, x0, z0] = way[i];
      const [t1, x1, z1] = way[i + 1];
      const k = (clock - t0) / (t1 - t0);
      const beforeX = at.x;
      const beforeZ = at.z;
      // round off the corners
      at.x = THREE.MathUtils.damp(at.x, x0 + (x1 - x0) * k, 14, dt);
      at.z = THREE.MathUtils.damp(at.z, z0 + (z1 - z0) * k, 14, dt);
      const pace = Math.hypot(x1 - x0, z1 - z0) / (t1 - t0);
      if (pace > 1) {
        this.stride(p, Math.hypot(at.x - beforeX, at.z - beforeZ) / dt);
        if (gone < end - start)
          this.turn(actor, Math.atan2(x1 - x0, z1 - z0), 7, dt);
      }
      return;
    }
  }

  /** Legs that fit the speed: walking, or standing. */
  protected stride(p: Player, speed: number): void {
    const walking = p.actor.animation === "walk";
    if (speed > (walking ? this.gait.stop : this.gait.start)) {
      p.actor.play("walk", 0.25);
      p.actor.setAnimationSpeed(
        THREE.MathUtils.clamp(speed / WALK_PACE, 0.4, 1.3),
      );
    } else if (walking) p.actor.play("idle", this.gait.rest);
  }

  /** Walks to a place that may move, slower as it comes near. */
  protected approach(
    p: Player,
    to: THREE.Vector3,
    top: number,
    dt: number,
  ): void {
    const at = p.actor.root.position;
    const want = to.clone().sub(at).setY(0).multiplyScalar(4);
    want.clampLength(0, top);
    p.velocity.lerp(want, 1 - Math.exp(-8 * dt));
    at.addScaledVector(p.velocity, dt);
    this.stride(p, p.velocity.length());
  }

  protected turn(actor: Actor, angle: number, rate: number, dt: number): void {
    const now = actor.root.rotation.y;
    const diff = Math.atan2(Math.sin(angle - now), Math.cos(angle - now));
    const fastest = 4.5 * dt;
    const step = diff * (1 - Math.exp(-rate * dt));
    actor.root.rotation.y += THREE.MathUtils.clamp(step, -fastest, fastest);
  }

  protected face(
    p: Player,
    point: THREE.Vector3,
    rate: number,
    dt: number,
  ): void {
    const at = p.actor.root.position;
    if (p.actor.animation === "walk") return;
    this.turn(p.actor, Math.atan2(point.x - at.x, point.z - at.z), rate, dt);
  }

  protected look(p: Player, point: THREE.Vector3 | null, dt: number): void {
    p.actor.watching = point ? "someone" : null;
    if (!point) return;
    // The head turns over the front, never through the back: move the angle,
    // not the point.
    const { root, lookPoint } = p.actor;
    const angle = (to: THREE.Vector3) => {
      const turn =
        Math.atan2(to.x - root.position.x, to.z - root.position.z) -
        root.rotation.y;
      return THREE.MathUtils.clamp(
        Math.atan2(Math.sin(turn), Math.cos(turn)),
        -1.3,
        1.3,
      );
    };
    const away = (to: THREE.Vector3) =>
      Math.max(0.3, Math.hypot(to.x - root.position.x, to.z - root.position.z));
    const k = 1 - Math.exp(-6 * dt);
    const now = angle(lookPoint);
    const fastest = 3.4 * dt;
    const step = (angle(point) - now) * k;
    const turn =
      root.rotation.y + now + THREE.MathUtils.clamp(step, -fastest, fastest);
    const far = THREE.MathUtils.lerp(away(lookPoint), away(point), k);
    lookPoint.set(
      root.position.x + Math.sin(turn) * far,
      THREE.MathUtils.lerp(lookPoint.y, point.y, k),
      root.position.z + Math.cos(turn) * far,
    );
  }

  protected eyes(name: string): THREE.Vector3 {
    const e = this.cast[name].actor.pose.worldPosition("Head");
    e.y += 0.06;
    return e;
  }
}
