import * as THREE from "three";
import { AudioManager } from "../audio/AudioManager";
import type { CollisionWorld } from "../engine/Collision";
import type { Input } from "../engine/Input";
import type { Player } from "../entities/Player";
import type { Driftwood } from "../world/props/Driftwood";
import { HELM, PADDLE, type RescueBoat, type Seat } from "../world/props/RescueBoat";
import { stream } from "../world/valopur/Flood";
import type { Character } from "../entities/Character";

/** Round parts of the hull that hit something: along the boat, and how wide. */
const HULL: [along: number, radius: number][] = [
  [2.35, 0.3],
  [1.2, 0.5],
  [0, 0.6],
  [-1.2, 0.5],
  [-2.35, 0.3],
];
/** One pull with the paddle: metres per second that it adds each second, and in a hurry. */
const PULL = { calm: 1.15, quick: 1.6, back: 0.75 };
/** The water slows the boat down: with its pace, and with the square of it; and sideways. */
const DRAG = { slow: 0.16, fast: 0.1, side: 1.9 };
/** It turns so quickly, in radians per second. */
const TURNS = 0.85;
/** So much of the current reaches the boat, in metres per second; it swells and falls again. */
const CARRIED = { most: 1.15, swells: 0.22 };
/** The hull needs so much water, in metres. */
const DRAUGHT = 0.27;
/** A hit at this pace makes a hole, and then none for so many seconds. */
const HARD = { trunk: 0.85, wall: 2.1, rest: 2.2 };
/** One stroke of the paddle: how many a second, and which part of it the blade is in the water. */
const STROKE = { calm: 0.62, quick: 0.86, wet: 0.56 };
/** The blade goes past these points along the boat, seen from his bench; and so much room it needs. */
const SWEEP = [-0.2, 0.3, 0.8, 1.3];
const BLADE = 0.34;
/** Hips above the board on which somebody sits, for one of 1.77 m. */
const HIPS = 0.085;
const ANKLE = 0.09;

/** What the water does at a point of the village. */
export interface FloodLand {
  depth(x: number, z: number): number;
  ripple(x: number, z: number, strength: number): void;
  /** Pushes a part of the hull out of the houses, with what hangs over from their roofs. */
  houses(position: THREE.Vector3, radius: number): void;
  /** Pushes a part of the hull away from people in the water. */
  keepOff(position: THREE.Vector3, radius: number): void;
}

/** Somebody sits on a bench of the boat, his feet on its floor. ahead: 1 = he looks to the bow, -1 = to the stern. */
export function sitIn(boat: RescueBoat, body: Character, seat: Seat, ahead: 1 | -1, lean = 0): void {
  const { root, pose, height } = body;
  const size = height / 1.77;
  // nobody sees him, so his bones stand still: it is enough that he comes along
  if (body.resting) {
    root.position.copy(boat.floor(...seat, 0));
    return;
  }
  const { x, y, z } = boat.root.rotation;
  root.rotation.set(x * ahead, y + (ahead === 1 ? 0 : Math.PI), z * ahead, "YXZ");
  root.updateMatrixWorld(true);
  const hips = pose.worldPosition("Hips").sub(root.position);
  root.position.copy(boat.hips(seat, HIPS * size)).sub(hips);
  root.updateMatrixWorld(true);
  if (lean !== 0) pose.bow(lean);
  const way = (a: number, b: number, c: number) =>
    new THREE.Vector3(a, b, c).normalize().transformDirection(boat.root.matrixWorld);
  for (const side of ["Left", "Right"] as const) {
    const s = (side === "Left" ? 1 : -1) * ahead;
    const foot = boat.floor(seat[0] + s * 0.11 * size, seat[1] + ahead * 0.43 * size, ANKLE * size);
    pose.step(side, foot, way(s * 0.15, 0.6, ahead), 1);
    pose.aimFoot(side, way(s * 0.12, -0.36, ahead), 1);
  }
}

/** Shanto rows: W and S, A and D steer, Shift is quicker. The river pushes the boat. */
export class Rowing {
  /** Forward metres per second. */
  speed = 0;
  /** So many holes the hits have made since the last look. */
  hits = 0;
  private readonly boat: RescueBoat;
  private readonly hero: Player;
  private readonly world: CollisionWorld;
  private readonly wood: Driftwood;
  private readonly land: FloodLand;
  private readonly pace = new THREE.Vector2();
  private turning = 0;
  /** Where the boat looked in the last picture. */
  private headed = 0;
  /** Where the stroke is, 0..1, and how much he rows at all. */
  private stroke = 0;
  private effort = 0;
  private back = false;
  private strong = 0;
  /** Seconds since the last hole, and since something was last heard to hit the boat. */
  private whole = 9;
  private quiet = 9;
  private sinceRing = 0;
  private looked = 9;
  private time = 0;
  /** How much a trunk or a wall leaves no room for the paddle beside the boat, 0..1. */
  private crowded = 0;
  private readonly tmp = new THREE.Vector3();

  constructor(boat: RescueBoat, hero: Player, world: CollisionWorld, wood: Driftwood, land: FloodLand) {
    this.boat = boat;
    this.hero = hero;
    this.world = world;
    this.wood = wood;
    this.land = land;
  }

  /** The boat lies still. */
  halt(): void {
    this.pace.set(0, 0);
    this.speed = this.turning = this.effort = 0;
    this.hits = 0;
    this.whole = this.quiet = 9;
    this.headed = this.boat.root.rotation.y;
  }

  /** keys = null: he rests. heavy = 1 for a boat with too many people. */
  update(dt: number, keys: Input | null, heavy: boolean): void {
    const { boat, pace } = this;
    const { position, rotation } = boat.root;
    const down = (...names: string[]) => names.some((name) => keys?.isDown(name));
    const ahead = Number(down("KeyW", "ArrowUp")) - Number(down("KeyS", "ArrowDown"));
    const turn = Number(down("KeyA", "ArrowLeft")) - Number(down("KeyD", "ArrowRight"));
    const quick = down("ShiftLeft", "ShiftRight");
    this.paddling(dt, ahead, turn, quick);

    const load = heavy ? 0.62 : 1 - boat.guests * 0.035;
    // the boat is quicker while the blade pulls
    const pull = 0.45 + 1.1 * Math.max(0, Math.sin((this.stroke / STROKE.wet) * Math.PI)) * Number(this.stroke < STROKE.wet);
    const force = ahead > 0 ? (quick ? PULL.quick : PULL.calm) : ahead < 0 ? -PULL.back : 0;
    const [fx, fz] = [Math.sin(rotation.y), Math.cos(rotation.y)];
    this.time += dt;
    const carried = CARRIED.most * (1 + CARRIED.swells * Math.sin(this.time * 0.6));
    const flow = stream(position.x, position.z).map((v) => v * carried);
    // what the hull feels is the water that passes it
    const [wx, wz] = [pace.x - flow[0], pace.y - flow[1]];
    let along = wx * fx + wz * fz;
    let side = wx * fz - wz * fx;
    along += force * pull * load * dt;
    along -= (DRAG.slow * along + DRAG.fast * along * Math.abs(along)) * dt;
    side *= Math.exp(-DRAG.side * dt);
    pace.set(flow[0] + along * fx + side * fz, flow[1] + along * fz - side * fx);
    this.speed = along;
    // it steers better while it moves
    const want = turn * TURNS * load * (0.62 + Math.min(1, Math.abs(along) / 1.6) * 0.38) * (along < -0.3 ? -1 : 1);
    this.turning = THREE.MathUtils.damp(this.turning, want, 2.6, dt);
    rotation.y += this.turning * dt;
    position.x += pace.x * dt;
    position.z += pace.y * dt;
    this.whole += dt;
    this.quiet += dt;
    this.bump(dt);
    this.crowded = THREE.MathUtils.damp(this.crowded, this.narrow() ? 1 : 0, 9, dt);
    this.wake(dt);
  }

  private paddling(dt: number, ahead: number, turn: number, quick: boolean): void {
    const rows = ahead !== 0 || turn !== 0;
    this.effort = THREE.MathUtils.damp(this.effort, rows ? 1 : 0, 5, dt);
    this.strong = THREE.MathUtils.damp(this.strong, quick && ahead > 0 ? 1 : 0, 3, dt);
    if (!rows) return;
    this.back = ahead < 0;
    const before = this.stroke;
    this.stroke = (before + dt * THREE.MathUtils.lerp(STROKE.calm, STROKE.quick, this.strong)) % 1;
    // the blade goes into the water
    if (this.stroke < before) AudioManager.get().playEffect("wade.mp3", 0.3, 0.12);
  }

  /** Something solid is where the blade would go through the water. */
  private narrow(): boolean {
    const { boat, world, tmp } = this;
    boat.root.updateMatrixWorld();
    return SWEEP.some((z) => {
      boat.root.localToWorld(tmp.set(HELM[0] - 0.95, 0, HELM[1] + z));
      const { x, z: at } = tmp;
      if (world.depth(tmp, BLADE) > 0) return true;
      this.land.houses(tmp, BLADE);
      return tmp.x !== x || tmp.z !== at;
    });
  }

  /** Walls, trees, floating trunks and the bank push the boat away; hard hits make a hole. */
  private bump(dt: number): void {
    const { boat, world, wood, tmp } = this;
    const { position, rotation } = boat.root;
    for (const [along, radius] of HULL) {
      const [sin, cos] = [Math.sin(rotation.y), Math.cos(rotation.y)];
      const x = position.x + sin * along;
      const z = position.z + cos * along;
      tmp.set(x, position.y + 0.05, z);
      world.resolve(tmp, radius);
      this.land.houses(tmp, radius);
      if (this.pushed(along, tmp.x - x, tmp.z - z, HARD.wall)) continue;
      tmp.set(x, position.y, z);
      this.land.keepOff(tmp, radius);
      if (this.pushed(along, tmp.x - x, tmp.z - z, Infinity)) continue;
      tmp.set(x, position.y, z);
      const push = wood.hit(tmp, radius);
      if (push) this.pushed(along, push.x, push.y, HARD.trunk);
      else this.ground(along, x, z, dt);
    }
  }

  /** The bottom touches the land: it slides back into deeper water. */
  private ground(along: number, x: number, z: number, dt: number): void {
    const { depth } = this.land;
    const here = depth(x, z);
    if (here >= DRAUGHT) return;
    const dx = depth(x + 0.8, z) - depth(x - 0.8, z);
    const dz = depth(x, z + 0.8) - depth(x, z - 0.8);
    const steep = Math.hypot(dx, dz);
    if (steep < 1e-4) {
      this.pace.multiplyScalar(Math.exp(-3 * dt));
      return;
    }
    const far = Math.min(0.12, (DRAUGHT - here) * 0.6);
    this.pushed(along, (dx / steep) * far, (dz / steep) * far, Infinity);
  }

  /** Something has pushed this part of the hull away; true if it was more than a touch. */
  private pushed(along: number, dx: number, dz: number, hard: number): boolean {
    const far = Math.hypot(dx, dz);
    if (far < 1e-4) return false;
    const { boat, pace } = this;
    const { position, rotation } = boat.root;
    const [nx, nz] = [dx / far, dz / far];
    position.x += dx;
    position.z += dz;
    // the boat turns away from it
    const lever = along * (Math.cos(rotation.y) * nx - Math.sin(rotation.y) * nz);
    rotation.y += THREE.MathUtils.clamp(lever * far * 0.22, -0.05, 0.05);
    const into = -(pace.x * nx + pace.y * nz);
    if (into <= 0) return true;
    pace.x += nx * into * 1.25;
    pace.y += nz * into * 1.25;
    const hole = into > hard && this.whole > HARD.rest;
    if (hole) {
      this.hits++;
      this.whole = 0;
    }
    if (hole || (into > 0.45 && this.quiet > 0.6)) {
      this.quiet = 0;
      AudioManager.get().playEffect("bump.mp3", hole ? 0.9 : 0.4, 0.06);
    }
    return true;
  }

  /** Rings on the water behind the boat and at the blade. */
  private wake(dt: number): void {
    this.sinceRing += dt * (0.5 + Math.abs(this.speed));
    if (this.sinceRing < 0.8) return;
    this.sinceRing = 0;
    const { x, z } = this.boat.root.localToWorld(this.tmp.set(0, 0, -2.4));
    this.land.ripple(x, z, Math.min(0.6, 0.12 + Math.abs(this.speed) * 0.16));
  }

  /** The camera goes round with the boat, and after a while looks ahead again. */
  camera(dt: number, rig: { yaw: number }, input: Input): void {
    const { x, y } = input.mouseDelta();
    this.looked = Math.abs(x) + Math.abs(y) > 0 ? 0 : this.looked + dt;
    // whatever turns the boat, he himself or a wall, turns the camera
    const { y: way } = this.boat.root.rotation;
    rig.yaw += way - this.headed;
    this.headed = way;
    if (this.looked < 1.6 || this.speed < 0.5) return;
    const off = this.boat.root.rotation.y + Math.PI - rig.yaw;
    const calm = Math.min(1, (this.looked - 1.6) / 1.5) * 1.1;
    rig.yaw += Math.atan2(Math.sin(off), Math.cos(off)) * (1 - Math.exp(-calm * dt));
  }

  // ---- after the animation ----

  /** He sits at the stern, and both hands are on the paddle. */
  finish(): void {
    const { boat, hero, effort } = this;
    const phase = this.back ? 1 - this.stroke : this.stroke;
    // in the water the blade goes from the front to the back, then through the air to the front
    const wet = phase < STROKE.wet;
    const k = wet ? phase / STROKE.wet : (phase - STROKE.wet) / (1 - STROKE.wet);
    const smooth = THREE.MathUtils.smootherstep(k, 0, 1);
    const reach = wet ? 1 - smooth : smooth;
    const high = wet ? 0 : Math.sin(k * Math.PI);
    const swing = (reach - 0.5) * effort;
    const rests = 1 - effort;
    sitIn(boat, hero, HELM, 1, 0.13 + swing * (0.3 + this.strong * 0.12));
    const { pose } = hero;
    const [hx, hz] = HELM;
    const way = (x: number, y: number, z: number) =>
      new THREE.Vector3(x, y, z).normalize().transformDirection(boat.root.matrixWorld);
    // the upper hand stays before his chest, the blade swings on his right side
    const top = new THREE.Vector3(hx - 0.13 + high * 0.05, 1.06 + high * 0.03, hz + 0.44 + swing * 0.3);
    const tip = new THREE.Vector3(
      hx - 0.98 - high * 0.1 - rests * 0.1,
      -0.42 + high * 0.5 + rests * 0.42,
      hz + 0.5 + swing * 1.15 + rests * 0.35,
    );
    // no room there: he lifts the blade over the side and into the boat
    tip.lerp(new THREE.Vector3(hx - 0.2, 0.68, hz + 1.55), this.crowded);
    top.lerp(new THREE.Vector3(hx - 0.02, 0.92, hz + 0.36), this.crowded);
    const { paddle } = boat;
    paddle.position.copy(top);
    const along = tip.clone().sub(top).normalize();
    paddle.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), along);
    // the flat side of the blade pushes the water
    paddle.updateMatrixWorld(true);
    for (const side of ["Left", "Right"] as const) {
      const left = side === "Left";
      const down = left ? 0.03 : PADDLE * 0.36;
      const grip = paddle.localToWorld(new THREE.Vector3(0, -down, 0));
      const shaft = along.clone().transformDirection(boat.root.matrixWorld);
      // the upper hand lies over the end, the lower one round the shaft
      const palm = left ? shaft.clone().multiplyScalar(0.55).add(way(-0.35, 0, 0.6)).normalize() : way(-0.2, 0.05, 1).addScaledVector(shaft, -0.1).normalize();
      const fingers = left ? way(-1, -0.25, 0.35) : way(-1, -0.3, 0.1);
      const wrist = grip.clone().addScaledVector(fingers, -0.082).addScaledVector(palm, -0.034);
      const elbow = left ? way(1, -0.55, -0.1) : way(-0.7, -0.6, -0.5);
      pose.reach(side, wrist, elbow, 1);
      pose.aimHand(side, { fingers, palm }, 1);
      pose.curlFingers(side, 0.8, 1);
    }
    pose.turnHead(THREE.MathUtils.clamp(this.turning, -0.6, 0.6) * 0.5);
  }
}
