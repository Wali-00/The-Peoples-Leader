import * as THREE from "three";
import { freeMemory } from "../../engine/freeMemory";
import { Halos } from "../bazaar/Halos";
import { MotorVehicle } from "../valopur/MotorVehicle";
import type { Point } from "../valopur/plan";

/** Metres per second in a second: how it starts and how it brakes. */
const [STARTS, BRAKES] = [2.6, 5.2];
/** Its lamps: half the way between them, their height, and where they are before and behind. */
const LAMPS = { wide: 0.6, high: 0.66, front: 2.2, back: -2.24 };

/** A black car with black windows. It comes at night, and nobody knows its number. */
export class NightCar {
  readonly root: THREE.Group;
  speed = 0;
  private readonly motor: MotorVehicle;
  private readonly halos = new Halos();
  private readonly ground: (x: number, z: number) => number;
  /** The corners of its way, and how far it is on it. */
  private way: THREE.Vector3[] = [];
  private lengths: number[] = [];
  private driven = 0;
  private ends = 0;
  private pace = 0;
  private readonly tmp = new THREE.Vector3();

  static async load(ground: (x: number, z: number) => number): Promise<NightCar> {
    return new NightCar(await MotorVehicle.load("car", "ভালোপুর|", false, true), ground);
  }

  private constructor(motor: MotorVehicle, ground: (x: number, z: number) => number) {
    this.motor = motor;
    this.ground = ground;
    this.root = motor.root;
    this.root.userData.moves = true;
    const bulb = (color: string, size: number, z: number) =>
      [-1, 1].map((s) => ({ at: new THREE.Vector3(s * LAMPS.wide, LAMPS.high, z), color: new THREE.Color(color), size }));
    this.root.add(this.halos.around([...bulb("#fff1d2", 1.7, LAMPS.front), ...bulb("#ff2a16", 0.55, LAMPS.back)]));
    this.root.visible = false;
  }

  /** It stands at the first corner and looks to the next one. */
  stand(way: Point[]): void {
    this.root.visible = true;
    this.speed = this.pace = this.driven = this.ends = 0;
    this.leads(way);
    this.lie();
  }

  /** The way it takes from now on; it begins where the car is. */
  private leads(way: Point[]): void {
    this.way = way.map(([x, z]) => new THREE.Vector3(x, 0, z));
    this.lengths = this.way.slice(1).map((p, i) => p.distanceTo(this.way[i]));
  }

  /** Drives on for so many metres and stops there. */
  drive(metres: number, pace: number, already = 0): void {
    this.ends = this.driven + metres;
    this.pace = pace;
    this.speed = already;
  }

  get stands(): boolean {
    return this.ends - this.driven < 0.03;
  }

  update(dt: number): void {
    if (!this.root.visible) return;
    const left = Math.max(0, this.ends - this.driven);
    const before = this.speed;
    this.speed = Math.min(this.pace, before + STARTS * dt, Math.sqrt(2 * BRAKES * left));
    if (this.stands) this.speed = 0;
    this.driven += this.speed * dt;
    this.motor.drive(dt, this.driven, this.speed, dt > 0 ? (this.speed - before) / dt : 0);
    this.lie();
  }

  /** So far along its way, in the space of the village. */
  private along(metres: number, out: THREE.Vector3): THREE.Vector3 {
    const { way, lengths } = this;
    let i = 0;
    let rest = metres;
    while (i < lengths.length - 1 && rest > lengths[i]) rest -= lengths[i++];
    out.copy(way[i]).lerp(way[i + 1], rest / lengths[i]);
    return out.setY(this.ground(out.x, out.z));
  }

  /** On the ground, with both axles on its way. */
  private lie(): void {
    const front = this.along(this.driven + 1.3, new THREE.Vector3());
    const back = this.along(this.driven - 1.3, this.tmp);
    this.root.position.lerpVectors(back, front, 0.5);
    this.root.lookAt(front);
  }

  /** A point before its lamps: what they light there. */
  before(metres: number): THREE.Vector3 {
    this.root.updateMatrixWorld(true);
    return this.root.localToWorld(new THREE.Vector3(0, LAMPS.high + 0.2, LAMPS.front + metres));
  }

  dispose(): void {
    freeMemory(this.root);
    this.halos.dispose();
  }
}
