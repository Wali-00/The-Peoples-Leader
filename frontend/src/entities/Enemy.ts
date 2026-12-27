import * as THREE from "three";
import { Fighter, type FighterOptions } from "./Fighter";
import { RUN_PACE, WALK_PACE } from "./Character";
import type { AttackName } from "../combat/attacks";
import type { ClipName } from "../engine/AssetLoader";
import type { CollisionWorld } from "../engine/Collision";

/**
 * What a goon does:
 * watch = stands by and keeps out of the way, fight = decides for himself,
 * obey = the story tells him where to go and when to hit, film = a film moves him.
 */
export type Orders = "watch" | "fight" | "obey" | "film";

/** How somebody fights. */
export interface Temper {
  /** His blows take so many times the usual life. */
  strength: number;
  /** Seconds between two attacks: at least, and so much more at most. */
  pause: [least: number, more: number];
  /** How often he kicks, and how often he sees a blow coming and blocks it, 0..1. */
  kicks: number;
  blocks: number;
}

const CALM: Temper = { strength: 1, pause: [1.8, 1.6], kicks: 0, blocks: 0 };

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
  /** A kick reaches farther. */
  private static readonly KICK_DISTANCE = 1.25;
  /** Seconds he keeps his arms up. */
  private static readonly GUARD = 0.55;

  private orders: Orders = "watch";
  private goal: Goal | null = null;
  private cooldown = 1.5;
  private next: AttackName = "jab";
  /** Speed of the steps he is taking now, in m/s (0 = standing). */
  private pace = 0;
  private acting = false;
  private temper = CALM;
  /** While the others are at him he waits here until it is his turn; null = he goes for him. */
  waitsAt: THREE.Vector3 | null = null;
  /** Seconds he still blocks. */
  private guard = 0;
  /** The blow that comes at him now was seen already. */
  private warned = false;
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

  async loadAll(more: ClipName[] = []): Promise<void> {
    await this.load([
      ...more,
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
    return this.orders === "fight" || this.orders === "obey";
  }

  /** From now on he fights like this. */
  set nature(temper: Temper) {
    this.temper = temper;
    this.strength = temper.strength;
  }

  setOrders(orders: Orders): void {
    this.orders = orders;
    this.goal = null;
    this.waitsAt = null;
    this.showBar();
    if (this.state === "free" && orders !== "film") this.stop();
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
    if (dt <= 0 || this.orders === "film") return;
    if (this.orders === "fight") this.defend(dt, target);
    if (this.state !== "free") return;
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

  /** Some see a blow coming and put their arms up in time. */
  private defend(dt: number, target: Fighter): void {
    this.guard -= dt;
    if (this.state === "blocking" && this.guard <= 0) this.setBlocking(false);
    if (target.timeToHit === Infinity) {
      this.warned = false;
      return;
    }
    if (this.warned || target.timeToHit > 0.3) return;
    this.warned = true;
    const near = this.root.position.distanceTo(target.root.position) < 1.9;
    if (!near || this.state !== "free" || !this.isFacing(target.root.position, 0.4)) return;
    if (Math.random() >= this.temper.blocks) return;
    this.pace = 0;
    this.setAnimationSpeed(1);
    this.setBlocking(true);
    this.guard = Enemy.GUARD;
  }

  /** It is not his turn: he goes round to his place and keeps his eyes on him. */
  private waitThere(dt: number, target: Fighter, at: THREE.Vector3, world: CollisionWorld): void {
    const { position } = this.root;
    const far = Math.hypot(at.x - position.x, at.z - position.z);
    // small ways are not worth a step
    if (far < (this.pace === 0 ? 0.9 : 0.25)) {
      this.stop();
      this.turnTowards(target.root.position, dt, 6);
      return;
    }
    this.turnTowards(at, dt, 7);
    this.step(dt, far > 5 ? Enemy.RUN_SPEED : Enemy.WALK_SPEED, world);
  }

  private fight(dt: number, target: Fighter, world: CollisionWorld): void {
    const distance = this.root.position.distanceTo(target.root.position);
    if (target.isDead || distance > Enemy.NOTICE_DISTANCE) {
      this.stop();
      return;
    }
    this.cooldown -= dt;
    if (this.waitsAt) return this.waitThere(dt, target, this.waitsAt, world);
    this.turnTowards(target.root.position, dt, 6);
    const kicks = this.next === "kick" && this.cooldown <= 0;
    if (distance > (kicks ? Enemy.KICK_DISTANCE : Enemy.ATTACK_DISTANCE)) {
      this.step(dt, distance > 5 ? Enemy.RUN_SPEED : Enemy.WALK_SPEED, world);
      return;
    }
    this.stop();
    if (this.cooldown <= 0 && this.isFacing(target.root.position, 0.8)) {
      this.startAttack(this.next, target);
      this.rest();
    }
  }

  /** After an attack he takes a breath, and knows already what comes next. */
  private rest(): void {
    const { pause, kicks } = this.temper;
    const [least, more] = pause;
    this.next = Math.random() < 0.6 ? "jab" : "cross";
    if (Math.random() < kicks) this.next = "kick";
    this.cooldown = least + Math.random() * more;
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
    this.goal = this.waitsAt = null;
    this.guard = 0;
    super.reset();
    this.showBar();
  }
}
