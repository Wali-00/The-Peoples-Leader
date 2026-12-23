import * as THREE from "three";
import { RUN_PACE, WALK_PACE } from "./Character";
import { Fighter, type FighterOptions } from "./Fighter";
import type { AttackName } from "../combat/attacks";
import type { Input } from "../engine/Input";
import type { ThirdPersonCamera } from "../engine/ThirdPersonCamera";
import type { CollisionWorld } from "../engine/Collision";

type MoveState = "idle" | "walk" | "run" | "jump";

/** Keys for the fight moves (top row or number pad). */
const ATTACK_KEYS: [string[], AttackName][] = [
  [["Digit1", "Numpad1"], "jab"],
  [["Digit2", "Numpad2"], "cross"],
  [["Digit3", "Numpad3"], "hook"],
  [["Digit4", "Numpad4"], "kick"],
];
const BLOCK_KEYS = ["Digit5", "Numpad5"];

/** Enemies closer than this put Shanto in fighting stance. */
const FIGHT_RANGE = 6;
/** Punches turn to an enemy this close. */
const AIM_RANGE = 2.5;

/**
 * The hero the player controls (Shanto).
 * Fighter gives him life, punches, blocking and hit reactions.
 * This class adds the keyboard: W A S D walk, Shift run, Space jump,
 * 1 2 3 punches, 4 kick, 5 (hold) block.
 */
export class Player extends Fighter {
  private static readonly WALK_SPEED = 1.9; // metres per second
  private static readonly RUN_SPEED = 5.2;
  private static readonly JUMP_SPEED = 5.0;
  private static readonly GRAVITY = 15;
  private static readonly TURN_SPEED = 12;
  static readonly RADIUS = 0.35; // body size for walls

  private velocityY = 0;
  private grounded = true;
  private speed = 0;
  private moveState: MoveState | null = "idle";
  private inFight = false;
  private readonly forward = new THREE.Vector3();
  private readonly right = new THREE.Vector3();
  private readonly move = new THREE.Vector3();

  constructor(options: FighterOptions) {
    super(options);
  }

  async loadAll(): Promise<void> {
    await this.load([
      "idle",
      "walk",
      "run",
      "jump",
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
    landsIn = Infinity,
  ): boolean {
    if (!super.startAttack(name, target, landsIn)) return false;
    this.speed = 0;
    this.moveState = null;
    return true;
  }

  /**
   * The story holds him: he stays where he is and looks at a point.
   * ready = in fighting stance.
   */
  stand(dt: number, lookAt: THREE.Vector3 | null, ready: boolean): void {
    this.inFight = ready;
    this.speed = 0;
    this.applyGravity(dt);
    if (!this.canAct) return;
    if (lookAt) this.turnTowards(lookAt, dt, 7);
    if (this.state !== "free" || !this.grounded) return;
    this.moveState = null;
    this.play(this.idleClip(), 0.25);
    this.setAnimationSpeed(1);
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

    // 1. Fight keys (only on the ground).
    if (this.grounded) {
      this.setBlocking(BLOCK_KEYS.some((k) => input.isDown(k)));
      for (const [keys, attack] of ATTACK_KEYS) {
        if (!keys.some((k) => input.wasPressed(k))) continue;
        // Auto-aim: turn to the closest enemy if he is near.
        const aim =
          nearest &&
          nearest.root.position.distanceTo(this.root.position) < AIM_RANGE
            ? nearest
            : null;
        if (this.canAct && aim) this.turnTowards(aim.root.position, 0);
        this.startAttack(attack, aim);
        break;
      }
    }

    // 2. Busy (punching, blocking, hurt, on the ground)? Then no walking.
    if (this.state !== "free") {
      this.speed = 0;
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
    const moving = this.move.lengthSq() > 0;
    const running =
      moving && (input.isDown("ShiftLeft") || input.isDown("ShiftRight"));

    // 4. Speed up / slow down smoothly.
    const target = moving
      ? running
        ? Player.RUN_SPEED
        : Player.WALK_SPEED
      : 0;
    this.speed = THREE.MathUtils.damp(this.speed, target, 10, dt);

    if (moving) {
      this.move.normalize();
      const angle = Math.atan2(this.move.x, this.move.z);
      const diff = Math.atan2(
        Math.sin(angle - this.root.rotation.y),
        Math.cos(angle - this.root.rotation.y),
      );
      this.root.rotation.y += diff * Math.min(1, Player.TURN_SPEED * dt);
    } else {
      this.move.set(
        Math.sin(this.root.rotation.y),
        0,
        Math.cos(this.root.rotation.y),
      );
    }
    this.root.position.addScaledVector(this.move, this.speed * dt);
    world.resolve(this.root.position, Player.RADIUS);

    // 5. Jump and gravity.
    if (this.grounded && input.wasPressed("Space")) {
      this.velocityY = Player.JUMP_SPEED;
      this.grounded = false;
    }
    this.applyGravity(dt);

    // 6. Animation follows the state.
    const next: MoveState = !this.grounded
      ? "jump"
      : this.speed > 3.2
        ? "run"
        : this.speed > 0.3
          ? "walk"
          : "idle";
    if (next !== this.moveState) {
      this.moveState = next;
      if (next === "jump") this.play("jump", 0.1, true);
      else this.play(next === "idle" ? this.idleClip() : next, 0.2);
    } else if (next === "idle") {
      this.play(this.idleClip(), 0.3); // switch stance when enemies come or go
    }
    if (this.moveState === "walk")
      this.setAnimationSpeed(this.speed / WALK_PACE);
    else if (this.moveState === "run")
      this.setAnimationSpeed(this.speed / RUN_PACE);
    else this.setAnimationSpeed(1);
  }

  private applyGravity(dt: number): void {
    if (this.grounded) return;
    this.velocityY -= Player.GRAVITY * dt;
    this.root.position.y += this.velocityY * dt;
    if (this.root.position.y <= 0) {
      this.root.position.y = 0;
      this.velocityY = 0;
      this.grounded = true;
    }
  }

  private idleClip() {
    return this.inFight ? "fight_idle" : "idle";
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
    this.play(this.idleClip(), 0.2);
  }

  override reset(): void {
    this.velocityY = 0;
    this.grounded = true;
    this.speed = 0;
    super.reset();
  }
}
