import * as THREE from "three";
import type { CollisionWorld } from "./Collision";

/**
 * A camera that follows behind the player's shoulder.
 * Mouse left/right turns around the player (yaw), up/down tilts (pitch),
 * the mouse wheel moves it closer or further.
 */
export class ThirdPersonCamera {
  /** Left/right angle in radians. The player walks relative to this. */
  yaw = Math.PI;
  /** Up/down angle in radians. */
  pitch = 0.25;
  private distance = 4;
  /** Metres that a mission moves it farther back, to show more; it also looks from higher up then. */
  back = 0;
  private moved = 0;
  /** It looks at this height above the feet: at the shoulders, or lower if he sits. */
  height = 1.55;
  /** Lowest camera height at a place, e.g. above tall crops; feet = height of the hero. */
  lowest: (x: number, z: number, feet: number) => number = () => 0.3;
  /** The camera stays on this side of the walls. */
  walls: CollisionWorld | null = null;
  /** True when a wall has pushed the camera into the player. */
  tooClose = false;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly focus = new THREE.Vector3();
  private readonly wanted = new THREE.Vector3();

  private static readonly SENSITIVITY = 0.0025;
  private static readonly MIN_PITCH = -0.35;
  private static readonly MAX_PITCH = 1.1;
  private static readonly MIN_DIST = 2;
  private static readonly MAX_DIST = 7;
  /** Radians higher for each metre that it is moved back. */
  private static readonly RISE = 0.035;

  constructor(camera: THREE.PerspectiveCamera) {
    this.camera = camera;
  }

  /** Mouse movement in pixels, wheel in scroll units. */
  rotate(dx: number, dy: number, wheel: number): void {
    this.yaw -= dx * ThirdPersonCamera.SENSITIVITY;
    this.pitch = THREE.MathUtils.clamp(
      this.pitch + dy * ThirdPersonCamera.SENSITIVITY,
      ThirdPersonCamera.MIN_PITCH,
      ThirdPersonCamera.MAX_PITCH,
    );
    this.distance = THREE.MathUtils.clamp(
      this.distance + wheel * 0.003,
      ThirdPersonCamera.MIN_DIST,
      ThirdPersonCamera.MAX_DIST,
    );
  }

  /** The story turns the camera gently to an angle and distance. */
  guide(yaw: number, pitch: number, distance: number, dt: number): void {
    const k = 1 - Math.exp(-3.2 * dt);
    const off = yaw - this.yaw;
    this.yaw += Math.atan2(Math.sin(off), Math.cos(off)) * k;
    this.pitch += (pitch - this.pitch) * k;
    this.distance += (distance - this.distance) * k;
  }

  /** Moves the camera smoothly toward its place behind the target. */
  update(dt: number, target: THREE.Vector3, snap = false): void {
    this.focus.set(target.x, target.y + this.height, target.z);
    this.moved = snap ? this.back : THREE.MathUtils.damp(this.moved, this.back, 1.6, dt);
    const distance = this.distance + this.moved;
    const pitch = Math.min(this.pitch + this.moved * ThirdPersonCamera.RISE, ThirdPersonCamera.MAX_PITCH);
    const horizontal = Math.cos(pitch) * distance;
    this.wanted.set(
      this.focus.x + Math.sin(this.yaw) * horizontal,
      this.focus.y + Math.sin(pitch) * distance,
      this.focus.z + Math.cos(this.yaw) * horizontal,
    );
    this.wanted.y = Math.max(
      this.wanted.y,
      this.lowest(this.wanted.x, this.wanted.z, target.y),
    );

    // Frame-rate independent smoothing: the same feel at 30 or 144 FPS.
    const k = snap ? 1 : 1 - Math.exp(-12 * dt);
    const eye = this.camera.position.lerp(this.wanted, k);
    const far = eye.distanceTo(this.focus);
    const clear = this.walls?.clearView(this.focus, eye, 0.16) ?? far;
    if (clear < far) eye.sub(this.focus).setLength(clear).add(this.focus);
    this.tooClose = Math.min(clear, far) < 0.55;
    this.camera.lookAt(this.focus);
  }

  /** Direction "forward" for the player, flat on the ground. */
  forward(out: THREE.Vector3): THREE.Vector3 {
    return out.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
  }
}
