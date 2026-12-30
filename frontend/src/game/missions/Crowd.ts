import * as THREE from "three";
import type { Character } from "../../entities/Character";
import type { Point } from "../../world/valopur/plan";
import type { Townsfolk } from "../Townsfolk";
import { turn, walk, wayTo } from "../steer";
import { Action } from "./FilmScene";
import { applaud } from "./gestures";

/** So far away they notice somebody. */
const SEES = 16;

/** A few villagers who stand together somewhere, listen and clap. */
export class Crowd {
  /** They look at this when it is near. */
  target: THREE.Vector3 | null = null;
  readonly claps = new Action();
  /** They do not like what they hear, and look away. */
  turned = false;
  private people: { body: Character; home: number; gaze: THREE.Vector3 }[] = [];
  private readonly folk: Townsfolk;
  private readonly ground: (x: number, z: number) => number;
  private time = 0;
  /** Seconds they still clap by themselves. */
  private clapping = 0;

  constructor(folk: Townsfolk, ground: (x: number, z: number) => number) {
    this.folk = folk;
    this.ground = ground;
  }

  get bodies(): Character[] {
    return this.people.map(({ body }) => body);
  }

  /** While nobody sees it: they are there, and look at this point. */
  gather(who: [body: Character, at: Point][], to: Point): void {
    this.people = who.map(([body, [x, z]], i) => {
      this.folk.call(body);
      this.folk.act(body, true);
      const home = wayTo({ x, z }, { x: to[0], z: to[1] });
      body.root.position.set(x, this.ground(x, z), z);
      body.root.rotation.y = home;
      body.going = 0;
      body.play("idle", 0);
      body.setAnimationSpeed(1);
      body.setAnimationTime(i * 1.1);
      return { body, home, gaze: new THREE.Vector3(to[0], this.ground(...to) + 1.5, to[1]) };
    });
    this.turned = false;
    this.clapping = 0;
    this.claps.stop();
  }

  /** They clap for so many seconds. */
  applaud(seconds: number): void {
    this.clapping = seconds;
    this.claps.on = true;
  }

  /** They go home; also behind a black picture. */
  dismiss(): void {
    for (const { body } of this.people) {
      this.folk.act(body, false);
      this.folk.bringHome(body);
    }
    this.people = [];
    this.target = null;
    this.claps.stop();
  }

  private sees({ position }: THREE.Object3D): boolean {
    return this.target !== null && Math.hypot(this.target.x - position.x, this.target.z - position.z) < SEES;
  }

  update(dt: number): void {
    if (this.clapping > 0 && (this.clapping -= dt) <= 0) this.claps.on = false;
    this.people.forEach(({ body, home }, i) => {
      if (body.resting) return;
      walk(body, 0, dt);
      // whoever does not like it turns half away, each to another side
      const away = this.turned ? (i % 2 ? 1 : -1) * 1.7 : 0;
      const to = this.sees(body.root) ? wayTo(body.root.position, this.target!) : home;
      turn(body, to + away, dt, 2.2);
    });
  }

  /** After the animations: heads and hands. */
  finish(dt: number): void {
    this.time += dt;
    const claps = this.claps.update(dt, 5);
    this.people.forEach(({ body, gaze }, i) => {
      if (body.resting) return;
      if (this.sees(body.root) && !this.turned) gaze.lerp(this.target!, 1 - Math.exp(-3 * dt));
      body.pose.lookAt(gaze, body.root.rotation.y, this.turned ? 0 : 0.7);
      applaud(body, this.time * (0.9 + (i % 4) * 0.06) + i * 0.7, claps);
    });
  }
}
