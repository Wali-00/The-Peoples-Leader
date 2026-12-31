import * as THREE from "three";
import type { Character } from "../../entities/Character";
import type { MeetingGround } from "../../world/props/MeetingGround";
import { type Point } from "../../world/valopur/plan";
import type { Townsfolk } from "../Townsfolk";
import { NORTH, type Villager } from "../villagers";
import { Action } from "./FilmScene";
import { applaud } from "./gestures";
import { shocked } from "./seize";

/** Those who sit on the benches: where they usually are, and their row and seat. */
const SEATED: [who: Villager, near: Point, row: number, seat: number][] = [
  ["apa1", [8.9, 2.65], 0, 4],
  ["apa2", [-14.6, -15.1], 0, 5],
  ["sohel", [-3.2, 16.95], 1, 1],
  ["meye1", [17, -20], 1, 3],
  ["apa1", [-47.6, 56.9], 1, 5],
  ["rickshawala", [-62.8, 52.3], 2, 0],
  ["rakib", [8.3, -0.55], 2, 1],
  ["matbor", [-61.6, 51.8], 2, 2],
  ["chele1", [49.2, 25.7], 2, 3],
  ["apa2", [-6.2, 49.6], 2, 4],
  ["chele2", [48.1, 25.4], 2, 5],
];
/** Behind the benches some stand. */
const STANDS: [who: Villager, near: Point, at: Point][] = [
  ["sohel", [-17.9, -9.1], [-7.9, -56.2]],
  ["majhi", [3.2, 16.95], [-6.4, -55.9]],
  ["dokandar", [110.4, 26.4], [-1.2, -56]],
  ["imam_chacha", [2.6, 13.4], [-3.1, -55.7]],
  ["neta", [-14.5, 4.5], [-4.8, -55.5]],
];

/** One of the crowd. */
interface Guest {
  body: Character;
  at: Point;
  sits: boolean;
  /** Everybody claps in his own time. */
  beat: number;
  gaze: THREE.Vector3 | null;
}

/** The village at the meeting: people of ভালোপুর who sit on the benches, listen and clap. */
export class Audience {
  /** They look at this. */
  target: THREE.Vector3 | null = null;
  readonly claps = new Action();
  /** They have seen something terrible. */
  readonly shock = new Action();
  /** The lights are out: heads turn round. */
  restless = false;
  private readonly guests: Guest[];
  private readonly folk: Townsfolk;
  private time = 0;
  private readonly look = new THREE.Vector3();

  constructor(folk: Townsfolk, ground: MeetingGround) {
    this.folk = folk;
    const guest = (who: Villager, [x, z]: Point, at: Point, sits: boolean, i: number): Guest => ({
      body: folk.find(who, new THREE.Vector3(x, 0, z)),
      at,
      sits,
      beat: (i * 0.37) % 1,
      gaze: null,
    });
    this.guests = [
      ...SEATED.map(([who, near, row, seat], i) => guest(who, near, ground.seat(row, seat), true, i)),
      ...STANDS.map(([who, near, at], i) => guest(who, near, at, false, i + 5)),
    ];
  }

  /** Behind a black picture: everybody is at his place. */
  gather(): void {
    this.restless = false;
    this.claps.stop();
    this.shock.stop();
    this.guests.forEach(({ body, at: [x, z], sits }, i) => {
      this.folk.call(body);
      this.folk.act(body, true);
      body.going = 0;
      body.root.position.set(x, body.ground(x, z), z);
      body.root.rotation.y = NORTH + Math.sin(i * 2.4) * 0.12;
      body.play(sits ? "sit" : "idle", 0);
      body.setAnimationSpeed(1);
      body.setAnimationTime(i * 0.9);
    });
  }

  /** The meeting is over; call it behind a black picture, too. */
  dismiss(): void {
    this.claps.stop();
    this.target = null;
    for (const guest of this.guests) {
      guest.gaze = null;
      this.folk.act(guest.body, false);
      guest.body.play("idle", 0);
      this.folk.bringHome(guest.body);
    }
  }

  /** After everybody moved: heads and hands. */
  finish(dt: number): void {
    if (!this.target) return;
    this.time += dt;
    const claps = this.claps.update(dt, 6);
    const shock = this.shock.update(dt, 3.2);
    this.guests.forEach((guest, i) => {
      const { body, beat } = guest;
      if (body.resting) return;
      this.look.copy(this.target!);
      if (this.restless) {
        // they look for the light, and at each other
        const turn = Math.sin(this.time * (0.7 + beat * 0.5) + i * 1.9);
        this.look.x += turn * 7;
        this.look.z += turn * turn * 5;
      }
      guest.gaze ??= this.look.clone();
      guest.gaze.lerp(this.look, 1 - Math.exp(-(2.5 + beat * 2) * dt));
      body.pose.lookAt(guest.gaze, body.root.rotation.y, 0.75);
      applaud(body, this.time * (0.88 + beat * 0.3) + beat * 3, claps);
      shocked(body, THREE.MathUtils.smoothstep(shock, 0.3 * beat, 0.7 + 0.3 * beat), i % 3 === 1);
    });
  }
}
