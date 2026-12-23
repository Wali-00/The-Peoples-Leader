import * as THREE from "three";
import { Fighter, type FighterOptions } from "./Fighter";
import { RUN_PACE, WALK_PACE } from "./Character";
import type { CollisionWorld } from "../engine/Collision";

/**
 * What a goon does:
 * watch = stands by and keeps out of the way, fight = decides for himself,
 * obey = the story tells him where to go and when to hit.
 */
export type Orders = "watch" | "fight" | "obey";

interface Goal {
  point: THREE.Vector3;
  speed: number;
  /** Walks backwards, eyes on Shanto. */
  backwards: boolean;
}

/**
 * A goon Shanto fights. He turns to Shanto, walks up,
 * and throws a jab or cross now and then.
 */
export class Enemy extends Fighter {
  static readonly RADIUS = 0.35;
  static readonly WALK_SPEED = 1.5;
  static readonly RUN_SPEED = 4.7;
  private static readonly ATTACK_DISTANCE = 1.05;
  private static readonly NOTICE_DISTANCE = 14;
  /** Closer than this, a watching goon steps back. */
  private static readonly KEEP_AWAY = 2.4;

  private orders: Orders = "watch";
  private goal: Goal | null = null;
  private cooldown = 1.5;
  /** Speed of the steps he is taking now, in m/s (0 = standing). */
  private pace = 0;
  private acting = false;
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
      "run",
      "jab",
      "cross",
      "block",
      "hit_head",
      "hit_stomach",
      "knockdown",
      "getup",
      this.deathClip,
    ]);
    this.play("idle");
  }

  /** Only men who are in the fight can hit or be hit. */
  get isInFight(): boolean {
    return this.orders !== "watch";
  }

  setOrders(orders: Orders): void {
    this.orders = orders;
    this.goal = null;
    this.showBar();
    if (this.state === "free") this.stop();
  }

  /** Sends him somewhere (orders: obey). backwards = facing Shanto all the way. */
  goTo(
    point: THREE.Vector3,
    speed = Enemy.WALK_SPEED,
    backwards = false,
  ): void {
    this.goal = { point: point.clone(), speed, backwards };
  }

  /** True when he is where goTo() sent him. */
  get hasArrived(): boolean {
    return this.goal === null;
  }

  get isRunning(): boolean {
    return this.pace > 3;
  }

  /** In a film scene: no life bar, no fighting stance. */
  setActing(on: boolean): void {
    this.acting = on;
    this.showBar();
  }

  private restClip() {
    return this.isInFight && !this.acting ? "fight_idle" : "idle";
  }

  private showBar(): void {
    this.bar.visible =
      !this.acting && this.isInFight && !this.health.isDead;
  }

  private drawBar(ratio: number): void {
    const g = this.barCanvas.getContext("2d")!;
    g.fillStyle = "rgba(0,0,0,0.75)";
    g.fillRect(0, 0, 128, 16);
    g.fillStyle =
      ratio > 0.5 ? "#d9a441" : ratio > 0.25 ? "#e07a2e" : "#d33a2c";
    g.fillRect(3, 3, 122 * ratio, 10);
    this.barTexture.needsUpdate = true;
    this.showBar();
  }

  /** Decides what to do this frame. */
  think(dt: number, target: Fighter, world: CollisionWorld): void {
    if (this.state !== "free" || dt <= 0) return;
    if (this.orders === "watch") this.watch(dt, target, world);
    else if (this.orders === "obey") this.obey(dt, target, world);
    else this.fight(dt, target, world);
  }

  private watch(dt: number, target: Fighter, world: CollisionWorld): void {
    this.turnTowards(target.root.position, dt, 3);
    const distance = this.root.position.distanceTo(target.root.position);
    // Once he moves he takes a full step or two, not a twitch.
    const near = Enemy.KEEP_AWAY + (this.pace !== 0 ? 0.7 : 0);
    if (distance < near && !target.isDead) this.step(dt, -1.1, world);
    else this.stop();
  }

  private obey(dt: number, target: Fighter, world: CollisionWorld): void {
    if (!this.goal) {
      this.stop();
      this.turnTowards(target.root.position, dt, 6);
      return;
    }
    const { point, speed, backwards } = this.goal;
    const left = Math.hypot(
      point.x - this.root.position.x,
      point.z - this.root.position.z,
    );
    if (left <= Math.max(0.06, speed * dt)) {
      this.goal = null;
      return;
    }
    if (backwards) this.turnTowards(target.root.position, dt, 6);
    else this.turnTowards(point, dt, 9);
    this.step(dt, backwards ? -speed : speed, world);
  }

  private fight(dt: number, target: Fighter, world: CollisionWorld): void {
    const distance = this.root.position.distanceTo(target.root.position);
    if (target.isDead || distance > Enemy.NOTICE_DISTANCE) {
      this.stop();
      return;
    }
    this.turnTowards(target.root.position, dt, 6);
    this.cooldown -= dt;
    if (distance > Enemy.ATTACK_DISTANCE) {
      this.step(dt, distance > 5 ? Enemy.RUN_SPEED : Enemy.WALK_SPEED, world);
      return;
    }
    this.stop();
    if (this.cooldown <= 0 && this.isFacing(target.root.position, 0.8)) {
      this.startAttack(Math.random() < 0.6 ? "jab" : "cross", target);
      this.cooldown = 1.8 + Math.random() * 1.6;
    }
  }

  /** One step the way he faces; a negative speed goes backwards. */
  private step(dt: number, speed: number, world: CollisionWorld): void {
    const running = speed > 3;
    if (speed !== this.pace) {
      this.pace = speed;
      this.play(running ? "run" : "walk", 0.2);
      // Feet move as fast as the ground passes, so they do not slide.
      this.setAnimationSpeed(speed / (running ? RUN_PACE : WALK_PACE));
    }
    this.root.position.addScaledVector(
      this.facing(new THREE.Vector3()),
      speed * dt,
    );
    world.resolve(this.root.position, Enemy.RADIUS);
  }

  private stop(): void {
    this.pace = 0;
    this.play(this.restClip(), 0.25);
    this.setAnimationSpeed(1);
  }

  protected onFree(): void {
    this.stop();
  }

  override reset(): void {
    this.cooldown = 1.5;
    this.goal = null;
    super.reset();
    this.showBar();
  }
}
