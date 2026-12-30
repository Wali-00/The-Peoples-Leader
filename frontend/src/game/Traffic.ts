import * as THREE from "three";
import { AudioManager } from "../audio/AudioManager";
import type { Extra } from "../engine/AssetLoader";
import type { Game } from "../engine/Game";
import { Character } from "../entities/Character";
import { Rickshaw } from "../world/bazaar/vehicles";
import { type MotorKind, MotorVehicle } from "../world/valopur/MotorVehicle";
import { ROAD_Z } from "../world/valopur/plan";
import type { ValopurWorld } from "../world/valopur/ValopurWorld";
import { loudness } from "./steer";

type Kind = "rickshaw" | MotorKind;

/** Where somebody sits: the seat, and whether he looks back. */
interface Seat {
  at: [x: number, y: number, z: number];
  back?: boolean;
}

/** What the driver and the road need to know about a kind of vehicle. */
interface Build {
  /** From the middle to the front, to the back and to a side. */
  front: number;
  rear: number;
  side: number;
  /** Metres per second faster in one second. */
  pull: number;
  driver?: Seat;
  riders: Seat[];
  /** The left end of the handlebar, and the height of the floor. */
  grip?: [number, number, number];
  floor?: number;
  sound?: { file: string; loud: number };
  horn: string;
}

const BUILDS: Record<Kind, Build> = {
  rickshaw: {
    front: 1.9,
    rear: 0.95,
    side: 0.58,
    pull: 0.8,
    driver: { at: [0, Rickshaw.SADDLE.y, Rickshaw.SADDLE.z - 0.02] },
    riders: [{ at: [-0.21, 1.05, -0.42] }, { at: [0.21, 1.05, -0.42] }],
    grip: [Rickshaw.GRIPS.x, Rickshaw.GRIPS.y, Rickshaw.GRIPS.z],
    horn: "bell.mp3",
  },
  cng: {
    front: 1.3,
    rear: 1.4,
    side: 0.68,
    pull: 1.7,
    driver: { at: [0, 0.68, 0.24] },
    riders: [{ at: [0.24, 0.69, -0.9] }, { at: [-0.24, 0.69, -0.9] }],
    grip: [0.29, 1.03, 0.63],
    floor: 0.33,
    sound: { file: "cng.mp3", loud: 0.55 },
    horn: "horn.mp3",
  },
  easybike: {
    front: 1.4,
    rear: 1.55,
    side: 0.63,
    pull: 1.3,
    driver: { at: [0, 0.74, 0.54] },
    riders: [
      { at: [0.24, 0.71, -1.02] },
      { at: [-0.24, 0.71, 0.16], back: true },
      { at: [-0.24, 0.71, -1.02] },
    ],
    grip: [0.29, 1.01, 0.77],
    floor: 0.33,
    horn: "horn.mp3",
  },
  car: {
    front: 2.15,
    rear: 2.2,
    side: 0.87,
    pull: 2.2,
    riders: [],
    sound: { file: "car.mp3", loud: 0.5 },
    horn: "horn.mp3",
  },
};

interface Plan {
  kind: Kind;
  driver?: Extra;
  riders?: Extra[];
  /** Metres per second on a free road. */
  pace: number;
  /** Where on the road it is at the beginning, and its way: 1 = east. */
  from: number;
  way: 1 | -1;
  number?: string;
  swap?: boolean;
  /** Seconds until it comes back after it has left; a car is rare. */
  pause: number;
}

const PLANS: Plan[] = [
  { kind: "rickshaw", driver: "rickshawala", riders: ["apa1"], pace: 2.9, from: 30, way: -1, pause: 2 },
  { kind: "rickshaw", driver: "henna_dada", riders: ["master_moshai", "chele3"], pace: 2.6, from: -34, way: 1, pause: 4 },
  { kind: "rickshaw", driver: "sohel", pace: 3.2, from: 92, way: -1, pause: 9 },
  { kind: "cng", driver: "dokandar", riders: ["neta"], pace: 7.2, from: -80, way: 1, number: "রাজবাড়ী থ|১১-২৪৬৮", pause: 5 },
  { kind: "cng", driver: "rakib", pace: 6.6, from: 118, way: -1, number: "রাজবাড়ী থ|১১-৩০৫৭", pause: 14 },
  { kind: "easybike", driver: "majhi", riders: ["apa2", "meye1", "matbor"], pace: 4.9, from: 70, way: -1, pause: 4 },
  { kind: "easybike", driver: "rickshawala", riders: ["matbor", "apa1"], pace: 5.3, from: -110, way: 1, swap: true, pause: 8 },
  { kind: "car", pace: 8.6, from: 170, way: -1, number: "ঢাকা মেট্রো গ|২৩-৭১৪২", pause: 24 },
];

const HEIGHT: Partial<Record<Extra, number>> = {
  chele3: 1.36,
  meye1: 1.36,
  apa1: 1.56,
  apa2: 1.54,
};

/** They keep to the left, this far from the middle of the road. */
const LANE = 1.3;
/** To overtake they go over to the other side by so much. */
const OUT = 2.45;
/** Traffic runs only round Shanto; farther away nobody would see it. */
const NEAR = 135;
const ROAD = { from: -285, to: 315 };
/** Metres between two vehicles that stand behind each other. */
const GAP = 1.5;
/** Where somebody sits, his feet are this much lower in the animation. */
const LAP = 0.5;

interface Ride {
  plan: Plan;
  build: Build;
  root: THREE.Object3D;
  /** One of the two. */
  cycle: Rickshaw | null;
  motor: MotorVehicle | null;
  driver: Character | null;
  riders: { body: Character; seat: Seat }[];
  way: 1 | -1;
  x: number;
  speed: number;
  driven: number;
  /** How far it is over on the other side of the road, and how far it wants to be. */
  out: number;
  over: Ride | null;
  /** Seconds until it comes back onto the road; it is hidden meanwhile. */
  away: number;
  /** Seconds Shanto has been standing in its way, until the horn. */
  patience: number;
}

/** Everything that drives on the main road: rickshaws, CNGs, battery rickshaws and a car. */
export class Traffic {
  readonly bodies: Character[] = [];
  private readonly rides: Ride[] = [];
  private readonly game: Game;
  private readonly tmp = new THREE.Vector3();

  private constructor(game: Game) {
    this.game = game;
  }

  static async start(game: Game, world: ValopurWorld): Promise<Traffic> {
    const all = new Traffic(game);
    const rides = await Promise.all(PLANS.map((plan, i) => all.make(plan, i, world)));
    all.rides.push(...rides);
    for (const ride of rides) all.place(ride, 0, 0);
    return all;
  }

  private async make(plan: Plan, i: number, world: ValopurWorld): Promise<Ride> {
    const build = BUILDS[plan.kind];
    let cycle: Rickshaw | null = null;
    let motor: MotorVehicle | null = null;
    if (plan.kind === "rickshaw") {
      cycle = new Rickshaw(world.surfaces, 11 + i * 7);
      cycle.root.traverse((o) => {
        o.castShadow = o.receiveShadow = true;
      });
    } else
      motor = await MotorVehicle.load(plan.kind, plan.number ?? "", plan.swap);
    const { root } = (cycle ?? motor)!;
    root.userData.moves = true;
    this.game.scene.add(root);
    const people = plan.riders ?? [];
    const seats =
      cycle && people.length === 1
        ? [{ at: [0, 1.05, -0.42] } as Seat]
        : build.riders;
    const [driver, ...riders] = await Promise.all([
      plan.driver ? this.seat(plan.driver, i) : null,
      ...people.map((who, n) => this.seat(who, i + n + 1)),
    ]);
    return {
      plan,
      build,
      root,
      cycle,
      motor,
      driver,
      riders: riders.map((body, n) => ({ body: body!, seat: seats[n] })),
      way: plan.way,
      x: plan.from,
      speed: plan.pace,
      driven: 0,
      out: 0,
      over: null,
      away: 0,
      patience: 0,
    };
  }

  private async seat(who: Extra, seed: number): Promise<Character> {
    const body = new Character({ model: `extras/${who}`, height: HEIGHT[who] ?? 1.64 });
    await this.game.addCharacter(body, ["sit"]);
    // he sits on the vehicle, whatever the road below is like
    body.ground = () => 0;
    body.level = () => 0;
    body.play("sit", 0);
    body.setAnimationTime(seed * 0.7);
    this.bodies.push(body);
    return body;
  }

  /** onFoot = everybody who may come onto the road; the drivers stop for them. */
  update(dt: number, onFoot: Character[], hero: THREE.Vector3): void {
    const middle = this.game.camera.position.x;
    for (const ride of this.rides) {
      if (ride.away > 0) {
        ride.away -= dt;
        if (ride.away <= 0) this.enter(ride, middle);
        continue;
      }
      const before = ride.speed;
      const want = this.wish(ride, onFoot, hero, dt);
      const most = want > ride.speed ? ride.build.pull : 6.5;
      const change = THREE.MathUtils.clamp((want - ride.speed) * 2.5, -most, most);
      ride.speed = Math.max(0, ride.speed + change * dt);
      if (want === 0 && ride.speed < 0.05) ride.speed = 0;
      ride.x += ride.way * ride.speed * dt;
      ride.driven += ride.speed * dt;
      const push = dt > 0 ? (ride.speed - before) / dt : 0;
      this.place(ride, dt, push);
      this.pushAside(ride, hero);
      const gone = (ride.x - middle) * ride.way > NEAR;
      const lost = Math.abs(ride.x - middle) > NEAR + 40;
      if (gone || lost || ride.x < ROAD.from || ride.x > ROAD.to) this.leave(ride);
    }
    this.hum();
  }

  /** Is one of them about to pass this point? Then one waits before crossing. */
  comesTo(at: THREE.Vector3): boolean {
    return this.rides.some(({ x, way, speed, build, away }) => {
      if (speed < 0.5 || away > 0) return false;
      const ahead = (at.x - x) * way;
      return ahead > -build.rear - 0.5 && ahead < build.front + 2 + speed * 3;
    });
  }

  /** Everybody has driven home; with the next update the first ones come back. */
  stop(): void {
    for (const ride of this.rides) this.leave(ride);
    this.hum();
  }

  private leave(ride: Ride): void {
    ride.away = ride.plan.pause * (0.6 + Math.random() * 0.9);
    ride.root.visible = false;
    ride.over = null;
    ride.out = ride.speed = 0;
    // far below the road, so nobody has to think of the people on it
    for (const body of this.people(ride)) body.root.position.set(ride.x, -60, ROAD_Z);
  }

  /** Comes back at one end of the part of the road one can see. */
  private enter(ride: Ride, middle: number): void {
    ride.way = Math.random() < 0.5 ? 1 : -1;
    ride.x = THREE.MathUtils.clamp(
      middle - ride.way * (NEAR - 4),
      ROAD.from + 2,
      ROAD.to - 2,
    );
    const taken = this.rides.some(
      (o) => o !== ride && o.away <= 0 && (o.over || Math.abs(o.x - ride.x) < 11),
    );
    if (taken) {
      ride.away = 1.5;
      return;
    }
    ride.speed = ride.plan.pace;
    ride.root.visible = true;
    this.place(ride, 0, 0);
  }

  private people({ driver, riders }: Ride): Character[] {
    const bodies = riders.map(({ body }) => body);
    return driver ? [driver, ...bodies] : bodies;
  }

  /** The place across the road. */
  private lane({ way, out }: Ride): number {
    return ROAD_Z - way * (LANE - out);
  }

  /** How fast the driver wants to go, with everything he sees. */
  private wish(
    ride: Ride,
    onFoot: Character[],
    hero: THREE.Vector3,
    dt: number,
  ): number {
    const { build, plan, way } = ride;
    const z = this.lane(ride);
    let speed = plan.pace;
    let leader: Ride | null = null;
    let room = Infinity;
    for (const other of this.rides) {
      if (other === ride || other.away > 0) continue;
      const ahead = (other.x - ride.x) * way;
      if (ahead < 0) continue;
      const wide = build.side + other.build.side + 0.12;
      if (Math.abs(this.lane(other) - z) > wide) continue;
      const same = other.way === way;
      const gap = ahead - build.front - (same ? other.build.rear : other.build.front);
      const theirs = same ? other.speed : 0;
      speed = Math.min(speed, Math.max(0, theirs + (gap - GAP) * 0.75));
      if (same && gap < room) [leader, room] = [other, gap];
    }
    const stopFor = (p: THREE.Vector3, wide: number) => {
      const gap = (p.x - ride.x) * way - build.front;
      if (gap < -build.front || Math.abs(p.z - z) > build.side + wide || p.y < -5)
        return false;
      const safe = Math.max(0, (gap - 1) * 1.15);
      if (safe >= speed) return false;
      speed = safe;
      return true;
    };
    for (const { root } of onFoot) stopFor(root.position, 0.4);
    const heroInWay = stopFor(hero, 0.45);
    this.complain(ride, heroInWay && ride.speed < 1.5, dt);
    if (ride.over) speed = Math.min(speed, this.pass(ride));
    else this.overtake(ride, leader, room, speed);
    return speed < 0.12 ? 0 : speed;
  }

  /**
   * On the other side of the road: stays there while somebody is beside him.
   * Returns how fast he may go; when something comes, he drops back again.
   */
  private pass(ride: Ride): number {
    const { build, way, x } = ride;
    const onRoad = this.rides.filter((o) => o !== ride && o.away <= 0);
    ride.over =
      onRoad.find((o) => {
        const ahead = (o.x - x) * way;
        return (
          o.way === way &&
          !o.over &&
          ahead > -(build.rear + o.build.front + 1.6) &&
          ahead < build.front + o.build.rear + 1.2
        );
      }) ?? (ride.over && (ride.over.x - x) * way > 0 ? ride.over : null);
    const danger = onRoad.some((o) => {
      const ahead = (o.x - x) * way;
      return o.way !== way && ahead > -2 && ahead < 14 + ride.speed + o.speed;
    });
    if (!ride.over || !danger) return Infinity;
    if ((ride.over.x - x) * way > build.front + ride.over.build.rear + 1.2)
      ride.over = null;
    return Math.max(0.6, (ride.over?.speed ?? 9) - 1.8);
  }

  /** Behind somebody slower he looks whether the other side is free, and passes. */
  private overtake(ride: Ride, leader: Ride | null, room: number, speed: number): void {
    const { plan, way } = ride;
    if (!leader || room > 7 || leader.speed > plan.pace - 1.2) return;
    if (leader.over || speed < 1) return;
    // while he passes, the others come nearer
    const seconds = (room + 9) / (plan.pace - leader.speed);
    const free = this.rides.every((o) => {
      if (o === ride || o === leader || o.away > 0) return true;
      const ahead = (o.x - ride.x) * way;
      if (o.way !== way)
        return ahead < -4 || ahead > seconds * (plan.pace + o.plan.pace) + 14;
      // one at a time
      if (o.over && Math.abs(ahead) < 30) return false;
      const inFront = (o.x - leader.x) * way;
      return inFront < 0 || inFront > 12;
    });
    if (free) ride.over = leader;
  }

  /** Bell or horn, when Shanto does not go out of the way. */
  private complain(ride: Ride, waits: boolean, dt: number): void {
    if (!waits) {
      ride.patience = 0.7;
      return;
    }
    ride.patience -= dt;
    if (ride.patience > 0) return;
    ride.patience = 4 + Math.random() * 3;
    AudioManager.get().playEffect(ride.build.horn, 0.6);
  }

  private place(ride: Ride, dt: number, push: number): void {
    const { root, way } = ride;
    const before = ride.out;
    const goal = THREE.MathUtils.damp(ride.out, ride.over ? OUT : 0, 1.5, dt);
    const most = Math.max(0.3, ride.speed * 0.35) * dt;
    ride.out += THREE.MathUtils.clamp(goal - before, -most, most);
    const aside = dt > 0 ? (ride.out - before) / dt : 0;
    root.position.set(ride.x, 0, this.lane(ride));
    const turn = Math.atan2(way * aside, way * Math.max(1.5, ride.speed));
    root.rotation.y = Math.PI / 2 - turn;
    ride.cycle?.roll(ride.driven);
    ride.motor?.drive(dt, ride.driven, ride.speed, push);
    root.updateMatrixWorld(true);
    const sit = (body: Character, { at, back }: Seat) => {
      root.localToWorld(body.root.position.set(at[0], at[1] - LAP, at[2]));
      body.root.rotation.y = root.rotation.y + (back ? Math.PI : 0);
    };
    if (ride.driver) sit(ride.driver, ride.build.driver!);
    for (const { body, seat } of ride.riders) sit(body, seat);
  }

  /** Moves a point out of every vehicle, e.g. the wheel of a bicycle. */
  pushOut(at: THREE.Vector3, radius: number): void {
    for (const ride of this.rides) if (ride.away <= 0) this.pushAside(ride, at, radius);
  }

  /** A walker who is in the way of a vehicle, or beside it, steps aside while he goes on. */
  stepAside(at: THREE.Vector3, dt: number): void {
    for (const { root, build, away } of this.rides) {
      if (away > 0 || Math.abs(at.x - root.position.x) > 5) continue;
      const p = root.worldToLocal(this.tmp.copy(at));
      if (p.z > build.front + 1.2 || p.z < -build.rear - 0.4) continue;
      const deep = build.side + 0.32 - Math.abs(p.x);
      if (deep <= 0) continue;
      p.x += (p.x < 0 ? -1 : 1) * Math.min(deep, 1.4 * dt);
      root.localToWorld(p);
      at.x = p.x;
      at.z = p.z;
    }
  }

  /** Nobody walks through a vehicle: he is pushed out on the nearest side. */
  private pushAside({ root, build }: Ride, hero: THREE.Vector3, skin = 0.3): void {
    if (hero.y > 1.2 || Math.abs(hero.x - root.position.x) > 4) return;
    const p = root.worldToLocal(this.tmp.copy(hero));
    const x = build.side + skin - Math.abs(p.x);
    const z = p.z > 0 ? build.front + skin - p.z : build.rear + skin + p.z;
    if (x <= 0 || z <= 0) return;
    if (x < z) p.x += (p.x < 0 ? -1 : 1) * x;
    else p.z += (p.z < 0 ? -1 : 1) * z;
    root.localToWorld(p);
    hero.x = p.x;
    hero.z = p.z;
  }

  /** The nearest engine of each kind is heard. */
  private hum(): void {
    const ear = this.game.camera.position;
    for (const { sound } of Object.values(BUILDS)) {
      if (!sound) continue;
      let loud = 0;
      for (const { build, root, away, speed } of this.rides)
        if (build.sound === sound && away <= 0)
          loud = Math.max(
            loud,
            loudness(ear, root.position, 38) * (0.45 + Math.min(1, speed / 6) * 0.55),
          );
      AudioManager.get().playNearby(sound.file, loud * sound.loud);
    }
  }

  /** After the animations: feet on the pedals or the floor, hands on the handlebar. */
  finish(): void {
    for (const ride of this.rides) {
      if (ride.away > 0) continue;
      const { root, build, driver, cycle, riders } = ride;
      const forward = new THREE.Vector3(0, 0.35, 1).applyQuaternion(root.quaternion);
      if (driver && !driver.resting && driver.detail !== "far") {
        driver.root.updateMatrixWorld(true);
        for (const side of ["Left", "Right"] as const) {
          const s = side === "Left" ? 1 : -1;
          if (cycle) {
            const pedal = root.localToWorld(cycle.pedal(side, new THREE.Vector3()));
            pedal.y += 0.1;
            pedal.addScaledVector(forward, -0.1);
            driver.pose.step(side, pedal, forward, 1);
          }
          const [x, y, z] = build.grip!;
          const grip = root.localToWorld(this.tmp.set(x * s, y, z)).clone();
          grip.y += 0.05;
          grip.addScaledVector(forward, -0.07);
          const elbow = new THREE.Vector3(s * 0.8, -0.6, -0.2);
          driver.pose.reach(side, grip, elbow.applyQuaternion(root.quaternion), 1);
          driver.pose.curlFingers(side, 0.6);
        }
      }
      if (build.floor === undefined) continue;
      if (driver) this.footrest(driver, build.floor);
      for (const { body } of riders) this.footrest(body, build.floor);
    }
  }

  /** The feet of somebody who sits low stand on the floor, not under it. */
  private footrest(body: Character, floor: number): void {
    if (body.resting || body.detail === "far") return;
    body.root.updateMatrixWorld(true);
    const { quaternion } = body.root;
    const knee = new THREE.Vector3(0, 0.6, 1).applyQuaternion(quaternion);
    for (const side of ["Left", "Right"] as const) {
      const foot = body.pose.worldPosition(`${side}Foot`);
      foot.y = Math.max(foot.y, floor + 0.09);
      body.pose.step(side, foot, knee, 1);
    }
  }

  dispose(): void {
    for (const { sound } of Object.values(BUILDS))
      if (sound) AudioManager.get().playNearby(sound.file, 0);
  }
}
