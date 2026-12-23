import * as THREE from "three";
import { Fighter, type FighterOptions } from "./Fighter";
import type { CollisionWorld } from "../engine/Collision";

/**
 * A goon Shanto fights.
 * Part 4: a simple practice partner. He turns to Shanto, walks up,
 * and throws a jab or cross now and then. Part 5 makes him smart.
 */
export class Enemy extends Fighter {
  static readonly RADIUS = 0.35;
  private static readonly WALK_SPEED = 1.3;
  private static readonly ATTACK_DISTANCE = 1.15;
  private static readonly NOTICE_DISTANCE = 14;

  /** False while he only watches the fight. */
  private active = true;
  private cooldown = 1.5;
  private walking = false;
  private readonly bar: THREE.Sprite;
  private readonly barCanvas = document.createElement("canvas");
  private readonly barTexture: THREE.CanvasTexture;

  constructor(options: FighterOptions) {
    super(options);
    // Small life bar that floats above the head and always faces the camera.
    this.barCanvas.width = 128;
    this.barCanvas.height = 16;
    this.barTexture = new THREE.CanvasTexture(this.barCanvas);
    this.barTexture.colorSpace = THREE.SRGBColorSpace;
    this.bar = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: this.barTexture, depthTest: false }),
    );
    this.bar.scale.set(0.7, 0.09, 1);
    this.bar.position.y = (options.height ?? 1.75) + 0.12;
    this.bar.renderOrder = 10;
    this.root.add(this.bar);
    this.health.subscribe((value, max) => this.drawBar(value / max));
  }

  async loadAll(): Promise<void> {
    await this.load([
      "idle",
      "fight_idle",
      "walk",
      "jab",
      "cross",
      "block",
      "hit_head",
      "hit_stomach",
      "knockdown",
      "getup",
    ]);
    this.play("fight_idle");
  }

  /** Sends him into the fight, or makes him stand by. */
  setActive(active: boolean): void {
    this.active = active;
    this.bar.visible = active && !this.health.isDead;
    if (this.state === "free") {
      this.walking = false;
      this.play(this.restClip(), 0.3);
    }
  }

  get isActive(): boolean {
    return this.active;
  }

  private restClip() {
    return this.active ? "fight_idle" : "idle";
  }

  private drawBar(ratio: number): void {
    const g = this.barCanvas.getContext("2d")!;
    g.fillStyle = "rgba(0,0,0,0.75)";
    g.fillRect(0, 0, 128, 16);
    g.fillStyle =
      ratio > 0.5 ? "#d9a441" : ratio > 0.25 ? "#e07a2e" : "#d33a2c";
    g.fillRect(3, 3, 122 * ratio, 10);
    this.barTexture.needsUpdate = true;
    this.bar.visible = ratio > 0 && this.active;
  }

  /** Decides what to do this frame. */
  think(dt: number, target: Fighter, world: CollisionWorld): void {
    if (!this.active) {
      if (this.state === "free") this.turnTowards(target.root.position, dt, 3);
      return;
    }
    if (this.state !== "free" || target.isDead) {
      if (this.walking && this.state === "free") this.stopWalking();
      return;
    }
    const distance = this.root.position.distanceTo(target.root.position);
    if (distance > Enemy.NOTICE_DISTANCE) {
      if (this.walking) this.stopWalking();
      return;
    }
    this.turnTowards(target.root.position, dt, 6);
    this.cooldown -= dt;

    if (distance > Enemy.ATTACK_DISTANCE) {
      // Walk up to Shanto.
      if (!this.walking) {
        this.walking = true;
        this.play("walk", 0.2);
      }
      this.root.position.addScaledVector(
        this.facing(new THREE.Vector3()),
        Enemy.WALK_SPEED * dt,
      );
      world.resolve(this.root.position, Enemy.RADIUS);
      return;
    }
    if (this.walking) this.stopWalking();
    if (this.cooldown <= 0 && this.isFacing(target.root.position, 0.8)) {
      this.startAttack(Math.random() < 0.6 ? "jab" : "cross");
      this.cooldown = 1.8 + Math.random() * 1.6;
    }
  }

  private stopWalking(): void {
    this.walking = false;
    this.play(this.restClip(), 0.2);
  }

  protected onFree(): void {
    this.walking = false;
    this.play(this.restClip(), 0.2);
  }

  override reset(): void {
    this.cooldown = 1.5;
    super.reset();
  }
}
