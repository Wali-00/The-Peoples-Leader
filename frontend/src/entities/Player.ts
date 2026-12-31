import * as THREE from "three";
import { Fighter, type FighterOptions } from "./Fighter";
import type { ClipName } from "../engine/AssetLoader";
import { COMBO, type AttackName } from "../combat/attacks";
import { MouseFight } from "../combat/MouseFight";
import type { Input } from "../engine/Input";
import type { ThirdPersonCamera } from "../engine/ThirdPersonCamera";
import type { CollisionWorld } from "../engine/Collision";

/** On foot he stands, walks or runs; Character mixes these by his speed. */
type MoveState = "foot" | "jump" | "hop" | "swim" | "tread";

/** Faster than this he runs, metres per second. */
const RUNNING = 3.2;

/** The moments of the "hop" clip in seconds: up from the knees, off the ground, down again, straight. */
const HOP = { rise: 0.17, off: 0.27, down: 0.78, end: 1.12 };

/** Where the water is deeper than this he swims; where it is less deep than the second he stands. */
const DEEP = { swim: 1.3, stand: 1.15 };
/** The soles are this far below the surface while he swims, and while he stays in one place. */
const SOLES = { swim: 1.11, tread: 1.4 };
/** So near above the surface the water already carries him, in metres. */
const AFLOAT = 0.45;
/** Between two things he may touch both of them by so much, in metres. */
const SQUEEZE = 0.12;
/** He walks down a step or a slope; what is lower than this he falls down. */
const LEDGE = 0.5;

/** Enemies closer than this put Shanto in fighting stance. */
const FIGHT_RANGE = 6;
/** Punches turn to an enemy this close. */
const AIM_RANGE = 2.5;

/** Looked at from here: standing, on one knee, sitting, lying; metres above the ground. */
const EYE = { stand: 1.55, crouch: 1.02, sit: 1.1, lie: 0.72 };

/** Seconds he stands still before he looks around. */
const FIDGET = 8;

/**
 * The hero the player controls (Shanto).
 * Fighter gives him life, punches, blocking and hit reactions.
 * This class adds the keyboard: W A S D walk, Shift run, Space jump, C crouch,
 * and in a fight the mouse: left button strikes, right button blocks (see MouseFight).
 */
export class Player extends Fighter {
  private static readonly WALK_SPEED = 1.9; // metres per second
  private static readonly RUN_SPEED = 5.2;
  private static readonly SNEAK_SPEED = 1.1;
  private static readonly SWIM_SPEED = 1.15;
  private static readonly SWIM_FAST = 1.9;
  private static readonly JUMP_SPEED = 2.8; // his feet come up to 40 cm off the ground
  private static readonly HOP_SPEED = 2.5; // straight up, 32 cm
  private static readonly GRAVITY = 9.8;
  static readonly RADIUS = 0.3; // body size for walls

  /** He falls or steps into the water: 0 = gently, 1 = with a big splash. */
  onSplash: ((x: number, z: number, strength: number) => void) | null = null;
  private velocityY = 0;
  private grounded = true;
  /** Seconds into a hop; null when he is not hopping. */
  private hop: number | null = null;
  private speed = 0;
  private moveState: MoveState | null = "foot";
  /** How fast he turns, radians per second, and how far he leans: forward, to his left. */
  private turning = 0;
  private readonly tilt = { forward: 0, left: 0 };
  /** Seconds he has been standing still. */
  private still = 0;
  /** How far he has turned his head to look around. */
  private gaze = 0;
  /** Seconds for the change to walking; longer when he comes out of the water. */
  private rising = 0.25;
  private inFight = false;
  private readonly mouse = new MouseFight();
  /** On one knee, or going with bent knees. */
  private crouching = false;
  /** He sits or lies down somewhere; another class moves him meanwhile. */
  private rests: "sit" | "lie" | null = null;
  /** Seconds in which his body goes over to swimming. */
  private entry = 0.4;
  /** Seconds until his arms push the water again. */
  private stroke = 0;
  private readonly forward = new THREE.Vector3();
  private readonly right = new THREE.Vector3();
  private readonly move = new THREE.Vector3();

  constructor(options: FighterOptions) {
    super(options);
    this.sureFooted = true;
  }

  /** more = animations that only this place needs. */
  async loadAll(more: ClipName[] = []): Promise<void> {
    await this.load([
      ...more,
      "idle",
      "walk",
      "run",
      "jump",
      "hop",
      "crouch",
      "sneak",
      "fight_idle",
      "jab",
      "cross",
      "hook",
      "kick",
      "block",
      "hit_head",
      "hit_stomach",
      "knockdown",
      "getup",
      this.deathClip,
    ]);
    this.play("idle");
  }

  override startAttack(
    name: AttackName,
    target: Fighter | null = null,
    landsIn?: number,
    recover?: number,
  ): boolean {
    if (!super.startAttack(name, target, landsIn, recover)) return false;
    this.crouching = false;
    this.speed = 0;
    this.moveState = null;
    return true;
  }

  /** He swims. */
  get inWater(): boolean {
    return this.floating;
  }

  /** He stands or walks on firm ground, and nobody fights with him. */
  get steady(): boolean {
    return this.grounded && !this.floating && this.hop === null && this.canAct && !this.inFight;
  }

  /** The camera looks at this height above his feet. */
  get eyeHeight(): number {
    return EYE[this.rests ?? (this.crouching ? "crouch" : "stand")];
  }

  /**
   * He sits or lies down, or gets up again (null). From now on somebody else puts him
   * where he belongs; he only changes his posture. seconds = how long that takes.
   */
  rest(how: "sit" | "lie" | null, seconds: number): void {
    this.rests = how;
    this.crouching = false;
    this.lying = true;
    this.speed = 0;
    this.moveState = null;
    this.play(how === "sit" ? "sit" : "idle", seconds);
    this.setAnimationSpeed(how === null ? 1 : 0.6);
  }

  /** He stands on his own feet again. */
  wake(): void {
    this.rests = null;
    this.lying = false;
    this.still = 0;
    this.rising = 0.3;
  }

  /** He is in the air and falls, e.g. from his bicycle into the water. */
  tumble(): void {
    this.wake();
    this.grounded = false;
    this.velocityY = -2.5;
    this.speed = 1;
  }

  /**
   * The story holds him: he stays where he is and looks at a point.
   * ready = in fighting stance.
   */
  stand(dt: number, lookAt: THREE.Vector3 | null, ready: boolean): void {
    this.inFight = ready;
    if (!ready) this.setBlocking(false);
    this.crouching = false;
    this.speed = 0;
    this.hop = null;
    this.applyGravity(dt);
    if (!this.canAct) return;
    if (lookAt) this.turnTowards(lookAt, dt, 7);
    if (this.state !== "free" || !this.grounded) return;
    this.moveState = null;
    this.play(this.idleClip(), 0.25);
    this.setAnimationSpeed(1);
  }

  /** The ground under him moves: he leans to his left, in radians. */
  balance(left: number): void {
    this.lean(0, left);
  }

  /**
   * Behind a black picture, before a film: whatever he was doing is over, a jump, a kick or
   * a fall, and he stands on the ground.
   */
  compose(): void {
    this.calmDown();
    this.halt();
    this.tilt.forward = this.tilt.left = this.turning = this.still = this.gaze = 0;
    this.lean(0, 0);
    this.inFight = false;
    const { position } = this.root;
    position.y = this.ground(position.x, position.z);
    this.moveState = null;
    this.play("idle", 0);
    this.setAnimationSpeed(1);
  }

  /** What the buttons of the mouse say: he blocks, or the next blow comes. */
  private strikes(dt: number, input: Input, nearest: Fighter): void {
    const { mouse } = this;
    if (this.state === "hurt" || this.state === "down" || this.state === "dead") return mouse.forget();
    mouse.update(dt, input);
    this.setBlocking(mouse.blocks(input));
    const blow = mouse.next();
    if (!blow || !this.canAct) return;
    mouse.take();
    // Auto-aim: turn to the closest enemy if he is near.
    const aim = nearest.root.position.distanceTo(this.root.position) < AIM_RANGE ? nearest : null;
    if (aim) this.turnTowards(aim.root.position, 0);
    // what belongs to a combo comes quickly after the blow before
    const quick = mouse.next()?.quick;
    this.startAttack(blow.attack, aim, blow.quick ? COMBO.lands : undefined, quick ? COMBO.recover : undefined);
  }

  /** Reads the keys, moves Shanto, starts punches and picks the right animation. */
  control(
    dt: number,
    input: Input,
    camera: ThirdPersonCamera,
    world: CollisionWorld,
    enemies: Fighter[],
  ): void {
    const nearest = this.nearestEnemy(enemies);
    this.inFight =
      !!nearest &&
      nearest.root.position.distanceTo(this.root.position) < FIGHT_RANGE;

    // 1. The mouse fights, but only where there is somebody to fight (only on the ground).
    if (nearest && this.grounded && !this.floating) this.strikes(dt, input, nearest);
    else {
      this.mouse.forget();
      this.setBlocking(false);
    }

    // 2. Busy (punching, blocking, hurt, on the ground)? Then no walking.
    if (this.state !== "free") {
      this.speed = 0;
      this.hop = null;
      this.applyGravity(dt);
      world.resolve(this.root.position, Player.RADIUS);
      return;
    }

    // 3. Which way do the keys point, relative to the camera?
    camera.forward(this.forward);
    this.right.set(-this.forward.z, 0, this.forward.x);
    this.move.set(0, 0, 0);
    if (input.isDown("KeyW") || input.isDown("ArrowUp"))
      this.move.add(this.forward);
    if (input.isDown("KeyS") || input.isDown("ArrowDown"))
      this.move.sub(this.forward);
    if (input.isDown("KeyD") || input.isDown("ArrowRight"))
      this.move.add(this.right);
    if (input.isDown("KeyA") || input.isDown("ArrowLeft"))
      this.move.sub(this.right);
    // bending his knees to jump, his feet stay where they are
    if (this.hop !== null && this.hop < HOP.off && this.grounded)
      this.move.set(0, 0, 0);
    const moving = this.move.lengthSq() > 0;
    const running =
      moving && (input.isDown("ShiftLeft") || input.isDown("ShiftRight"));
    // on one knee and up again; who wants to run, jump or swim gets up as well
    const upright = running || this.floating || !this.grounded || this.inFight;
    const jumps = input.wasPressed("Space");
    const rose = this.crouching && jumps;
    if (input.wasPressed("KeyC")) this.crouching = !this.crouching;
    if (upright || jumps) this.crouching = false;

    // 4. Turn, speed up and slow down like a body with some weight.
    const { position, rotation } = this.root;
    const off = moving ? this.steer(dt) : this.steer(dt, 0);
    const [slow, fast] = this.floating
      ? [Player.SWIM_SPEED, Player.SWIM_FAST]
      : [this.crouching ? Player.SNEAK_SPEED : Player.WALK_SPEED, Player.RUN_SPEED];
    // who turns round is slower meanwhile
    const straight = Math.max(0.2, Math.cos(off));
    const target = moving
      ? (running ? fast : slow) * straight * this.hindrance()
      : 0;
    const before = this.speed;
    const quick = this.floating ? 2.5 : target > this.speed ? 6 : 8.5;
    this.speed = THREE.MathUtils.damp(this.speed, target, quick, dt);
    if (!moving && this.speed < 0.04) this.speed = 0;
    this.bendOver(dt, before);
    this.move.set(Math.sin(rotation.y), 0, Math.cos(rotation.y));
    const by = this.move.clone().multiplyScalar(this.speed * dt);
    this.advance(by, world);

    if (this.floating) {
      this.swim(dt, moving);
      return;
    }

    // 5. Jump and gravity.
    const dry = this.depth(position.x, position.z) < 0.6;
    if (this.grounded && dry && jumps && !rose) {
      if (this.speed > RUNNING) {
        this.velocityY = Player.JUMP_SPEED;
        this.grounded = false;
      } else if (this.hop === null || this.hop > HOP.down) {
        // out of a walk there is no time to bend the knees
        this.startHop(this.speed > 0.3 ? HOP.rise : 0);
      }
    }
    this.updateHop(dt, moving);
    this.applyGravity(dt);
    if (this.floating) return;

    // 6. Animation follows the state.
    const next: MoveState =
      this.hop !== null ? "hop" : this.grounded ? "foot" : "jump";
    if (next === "foot") {
      this.still = this.speed > 0 || this.inFight ? 0 : this.still + dt;
      const fade = this.still > 0 ? Math.max(this.rising, 0.7) : this.rising;
      if (this.crouching) this.stride(this.speed, dt, "crouch", 0.45, "sneak");
      else this.stride(this.speed, dt, this.idleClip(), fade);
    } else if (next !== this.moveState) {
      if (next === "jump") this.play("jump", 0.1, true);
      else this.showHop();
      this.setAnimationSpeed(1);
    }
    if (next === this.moveState) this.rising = 0.25;
    this.moveState = next;
  }

  /** One step; he does not squeeze into a gap that is too narrow for him. */
  private advance(by: THREE.Vector3, world: CollisionWorld): void {
    const { position } = this.root;
    const start = position.clone();
    const deep = world.depth(start, Player.RADIUS);
    world.resolve(position.add(by), Player.RADIUS);
    if (world.depth(position, Player.RADIUS) > Math.max(SQUEEZE, deep))
      position.copy(start);
  }

  /** Turns towards `move`; gives back how far (radians) he still has to turn. */
  private steer(dt: number, most = this.floating ? 2.6 : 9): number {
    let off = 0;
    if (most > 0) {
      const { y } = this.root.rotation;
      const angle = Math.atan2(this.move.x, this.move.z);
      off = Math.atan2(Math.sin(angle - y), Math.cos(angle - y));
    }
    // fast at first, gently at the end, and never at once
    const want = THREE.MathUtils.clamp(off * (this.floating ? 3 : 11), -most, most);
    this.turning = THREE.MathUtils.damp(this.turning, want, 18, dt);
    const by = this.turning * dt;
    this.root.rotation.y +=
      off !== 0 && Math.abs(by) > Math.abs(off) ? off : by;
    return off;
  }

  /** Water, slopes and stairs make him slower: 1 = not at all. */
  private hindrance(): number {
    if (this.floating) return 1;
    const { x, z } = this.root.position;
    const { y } = this.root.rotation;
    const wading = Math.min(1, this.depth(x, z) / DEEP.swim);
    const here = this.ground(x, z);
    const there = this.ground(x + Math.sin(y) * 0.5, z + Math.cos(y) * 0.5);
    const slope = Math.abs(there - here) > LEDGE ? 0 : Math.abs(there - here) * 2;
    return (1 - wading * 0.62) / (1 + slope * 0.9);
  }

  /** Leans into a bend, forward when he starts and back when he stops. */
  private bendOver(dt: number, before: number): void {
    const { tilt } = this;
    const push = dt > 0 ? (this.speed - before) / dt : 0;
    const dry = this.floating || !this.grounded ? 0 : 1;
    const limit = THREE.MathUtils.clamp;
    const forward = limit(push * 0.012, -0.06, 0.09) * dry;
    const left = limit(this.turning * this.speed * 0.008, -0.13, 0.13) * dry;
    tilt.forward = THREE.MathUtils.damp(tilt.forward, forward, 7, dt);
    tilt.left = THREE.MathUtils.damp(tilt.left, left, 7, dt);
    this.lean(tilt.forward, tilt.left);
  }

  private startHop(from: number): void {
    this.hop = from;
    if (this.moveState === "hop") this.showHop();
  }

  private showHop(): void {
    this.play("hop", 0.09, true, true);
    this.setAnimationTime(this.hop ?? 0);
  }

  /** Knees bend, he pushes off, and after landing the knees catch him. */
  private updateHop(dt: number, moving: boolean): void {
    if (this.hop === null) return;
    const before = this.hop;
    this.hop += dt;
    if (before < HOP.off && this.hop >= HOP.off) {
      this.velocityY = Player.HOP_SPEED;
      this.grounded = false;
    }
    // walking on needs no straightening up
    if (this.hop > HOP.off && this.grounded && (moving || this.hop > HOP.end))
      this.hop = null;
  }

  /** Down to the ground he stands on, or into the water. */
  private applyGravity(dt: number): void {
    const { position } = this.root;
    const floor = this.ground(position.x, position.z);
    if (this.depth(position.x, position.z) > DEEP.swim) {
      // walking in he is carried as soon as he is nearly deep enough; falling, once he is under
      const over = position.y - (this.surface - SOLES.swim);
      if (over < (this.grounded ? AFLOAT : 0)) {
        this.dive();
        return;
      }
    }
    if (this.grounded) {
      if (position.y - floor < LEDGE) {
        position.y = THREE.MathUtils.damp(position.y, floor, 14, dt);
        return;
      }
      this.grounded = false;
      this.velocityY = 0;
    }
    this.velocityY -= Player.GRAVITY * dt;
    position.y += this.velocityY * dt;
    if (position.y > floor || this.velocityY > 0) return;
    position.y = floor;
    this.velocityY = 0;
    this.grounded = true;
  }

  /** The water carries him from now on. */
  private dive(): void {
    const { x, z } = this.root.position;
    this.onSplash?.(x, z, this.grounded ? 0.12 : 1);
    this.entry = this.grounded ? 0.9 : 0.4;
    this.floating = true;
    this.grounded = true;
    this.hop = null;
    this.moveState = null;
    this.stroke = 0.5;
  }

  /** He lies in the water and moves arms and legs, or stays in one place. */
  private swim(dt: number, moving: boolean): void {
    const { position } = this.root;
    // sinking after a jump, then coming up again
    this.velocityY = THREE.MathUtils.damp(this.velocityY, 0, 4, dt);
    const next: MoveState = moving || this.speed > 0.45 ? "swim" : "tread";
    const level = Math.max(
      this.surface - SOLES[next],
      this.ground(position.x, position.z),
    );
    const waves = Math.sin(performance.now() * 0.0021) * 0.025;
    position.y = THREE.MathUtils.damp(
      position.y + this.velocityY * dt,
      level + waves,
      2.8,
      dt,
    );
    if (next !== this.moveState) {
      this.play(next, this.moveState === null ? this.entry : 0.6);
      this.moveState = next;
    }
    const pace = next === "swim" ? 0.55 + (this.speed / Player.SWIM_SPEED) * 0.45 : 1;
    this.setAnimationSpeed(pace);
    this.stroke -= dt * pace;
    if (this.stroke <= 0) {
      this.stroke = next === "swim" ? 1.5 : 1.9;
      this.onSplash?.(position.x, position.z, next === "swim" ? 0.3 : 0.08);
    }
    if (this.depth(position.x, position.z) > DEEP.stand) return;
    // his feet touch the ground again
    this.floating = false;
    this.velocityY = 0;
    this.moveState = null;
    this.rising = 0.9;
  }

  private idleClip(): ClipName {
    return this.inFight ? "fight_idle" : "idle";
  }

  /** Who stands still for a while looks to one side, then to the other. */
  override update(dt: number): void {
    super.update(dt);
    const moment = (this.still % (FIDGET + 5)) - FIDGET;
    const looks = this.still > 0 && this.rests === null && moment > 0;
    const to = looks ? Math.sin((moment / 5) * Math.PI * 2) * 0.55 : 0;
    this.gaze = THREE.MathUtils.damp(this.gaze, to, 4, dt);
    if (Math.abs(this.gaze) < 0.005) return;
    this.root.updateMatrixWorld(true);
    this.pose.twist(this.gaze * 0.25);
    this.pose.turnHead(this.gaze);
  }

  private nearestEnemy(enemies: Fighter[]): Fighter | null {
    let best: Fighter | null = null;
    let bestDist = Infinity;
    for (const e of enemies) {
      if (e.isDead) continue;
      const d = e.root.position.distanceTo(this.root.position);
      if (d < bestDist) {
        bestDist = d;
        best = e;
      }
    }
    return best;
  }

  protected onFree(): void {
    this.moveState = null; // the next frame picks idle/walk again
    this.rising = 0.2;
  }

  /** He is on the ground and does not move. */
  private halt(): void {
    this.velocityY = 0;
    this.grounded = true;
    this.floating = false;
    this.hop = null;
    this.speed = 0;
    this.crouching = false;
  }

  override reset(): void {
    this.halt();
    super.reset();
  }
}
