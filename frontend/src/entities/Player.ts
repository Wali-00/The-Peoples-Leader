import * as THREE from "three";
import { Character, type CharacterOptions } from "./Character";
import type { Input } from "../engine/Input";
import type { ThirdPersonCamera } from "../engine/ThirdPersonCamera";
import type { CollisionWorld } from "../engine/Collision";

type MoveState = "idle" | "walk" | "run" | "jump";

/**
 * The hero the player controls (Shanto).
 * Inherits model + animations from Character and adds movement:
 * W A S D walk, Shift run, Space jump. Moves the way the camera looks.
 */
export class Player extends Character {
  private static readonly WALK_SPEED = 1.9; // metres per second
  private static readonly RUN_SPEED = 5.2;
  private static readonly JUMP_SPEED = 5.0;
  private static readonly GRAVITY = 15;
  private static readonly TURN_SPEED = 12;
  private static readonly RADIUS = 0.35; // body size for walls

  private velocityY = 0;
  private grounded = true;
  private speed = 0;
  private state: MoveState = "idle";
  private readonly forward = new THREE.Vector3();
  private readonly right = new THREE.Vector3();
  private readonly move = new THREE.Vector3();

  constructor(options: CharacterOptions) {
    super(options);
  }

  async loadAll(): Promise<void> {
    await this.load(["idle", "walk", "run", "jump"]);
    this.play("idle");
  }

  /** Reads the keys, moves Shanto and picks the right animation. */
  control(
    dt: number,
    input: Input,
    camera: ThirdPersonCamera,
    world: CollisionWorld,
  ): void {
    // 1. Which way do the keys point, relative to the camera?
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

    // 2. Speed up / slow down smoothly instead of jumping to full speed.
    const target = moving
      ? running
        ? Player.RUN_SPEED
        : Player.WALK_SPEED
      : 0;
    this.speed = THREE.MathUtils.damp(this.speed, target, 10, dt);

    if (moving) {
      this.move.normalize();
      // Turn smoothly to face where we walk.
      const angle = Math.atan2(this.move.x, this.move.z);
      const diff = Math.atan2(
        Math.sin(angle - this.root.rotation.y),
        Math.cos(angle - this.root.rotation.y),
      );
      this.root.rotation.y += diff * Math.min(1, Player.TURN_SPEED * dt);
    } else {
      // keep sliding a tiny bit in the facing direction while stopping
      this.move.set(
        Math.sin(this.root.rotation.y),
        0,
        Math.cos(this.root.rotation.y),
      );
    }
    this.root.position.addScaledVector(this.move, this.speed * dt);
    world.resolve(this.root.position, Player.RADIUS); // walls stop us

    // 3. Jump and gravity.
    if (this.grounded && input.wasPressed("Space")) {
      this.velocityY = Player.JUMP_SPEED;
      this.grounded = false;
    }
    if (!this.grounded) {
      this.velocityY -= Player.GRAVITY * dt;
      this.root.position.y += this.velocityY * dt;
      if (this.root.position.y <= 0) {
        this.root.position.y = 0;
        this.velocityY = 0;
        this.grounded = true;
      }
    }

    // 4. Animation follows the state.
    const next: MoveState = !this.grounded
      ? "jump"
      : this.speed > 3.2
        ? "run"
        : this.speed > 0.3
          ? "walk"
          : "idle";
    if (next !== this.state) {
      this.state = next;
      if (next === "jump") this.play("jump", 0.1, true);
      else this.play(next, 0.2);
    }
    // Match leg speed to ground speed so feet do not slide.
    if (this.state === "walk")
      this.setAnimationSpeed(this.speed / Player.WALK_SPEED);
    else if (this.state === "run")
      this.setAnimationSpeed(this.speed / Player.RUN_SPEED);
    else this.setAnimationSpeed(1);
  }
}
