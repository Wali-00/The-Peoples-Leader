import * as THREE from "three";
import { Character, type CharacterOptions } from "./Character";
import { Health } from "../combat/Health";
import {
  ATTACKS,
  ATTACK_SPEED,
  BLOCK_FACTOR,
  RECOVER_TIME,
  type AttackInfo,
  type AttackName,
} from "../combat/attacks";
import { DEATHS, DEATH_SPEED, type Death } from "../combat/falling";
import { AudioManager } from "../audio/AudioManager";

/** What a fighter is busy with right now. */
export type CombatState =
  | "free"
  | "attacking"
  | "blocking"
  | "hurt"
  | "down"
  | "gettingUp"
  | "dead";

export interface FighterOptions extends CharacterOptions {
  maxHealth?: number;
  /** His own way to fall when his life is over. */
  death?: keyof typeof DEATHS;
}

/** Hit reaction and knock-down animations play this much faster. */
const REACT_SPEED = 1.4;
/** Seconds into the knock-down animation: his back hits the ground, he starts to rise. */
const KNOCKDOWN_LANDS = 1.1;
const KNOCKDOWN_ENDS = 1.75;
/** A punch may carry the attacker this far forward, so the fist really lands. */
const LONGEST_STEP = 0.7;

/**
 * Anyone who can fight: the hero and the enemies.
 * OOP: abstract class. Player and Enemy extend it and only add
 * how they decide what to do (keyboard or AI). Punching, blocking,
 * taking hits, falling and dying are shared here.
 */
export abstract class Fighter extends Character {
  readonly health: Health;
  /** His blows take so many times the usual life. */
  strength = 1;
  protected combat: CombatState = "free";
  private timer = 0;
  private stateEnd = 0;
  private attack: AttackInfo | null = null;
  private hitAt = 0;
  private hitDone = false;
  /** Who the current punch is meant for. */
  private target: Fighter | null = null;
  private readonly death: Death;
  /** When the falling body reaches the ground (Infinity = not falling). */
  private landsAt = Infinity;
  private fallYaw = 0;
  /** Called when a falling body hits the ground, with the place. */
  onLanded: ((x: number, z: number) => void) | null = null;
  private readonly spawn = new THREE.Vector3();
  private spawnRotY = 0;
  private readonly tmp = new THREE.Vector3();

  constructor(options: FighterOptions) {
    super(options);
    this.health = new Health(options.maxHealth ?? 100);
    this.death = DEATHS[options.death ?? "backward"];
  }

  /** Remembers where the fighter starts, for "try again". */
  setSpawn(position: THREE.Vector3, rotY: number): void {
    this.spawn.copy(position);
    this.spawnRotY = rotY;
    this.root.position.copy(position);
    this.root.rotation.y = rotY;
  }

  get state(): CombatState {
    return this.combat;
  }

  get isDead(): boolean {
    return this.combat === "dead";
  }

  /** Free to move or start a new attack. */
  get canAct(): boolean {
    return this.combat === "free" || this.combat === "blocking";
  }

  /** Animations this fighter needs besides his own moves. */
  protected get deathClip() {
    return this.death.clip;
  }

  /** Seconds until the punch he is throwing lands (Infinity = none on its way). */
  get timeToHit(): number {
    return this.combat === "attacking" && !this.hitDone
      ? this.hitAt - this.timer
      : Infinity;
  }

  /**
   * Starts a punch or kick. Returns false if busy.
   * target = whoever it is for: he steps in until the fist can reach.
   * landsIn = hit after this many seconds, skipping the start of the swing.
   * recover = seconds after the hit until he can act again.
   */
  startAttack(
    name: AttackName,
    target: Fighter | null = null,
    landsIn = Infinity,
    recover = RECOVER_TIME,
  ): boolean {
    if (!this.canAct) return false;
    const info = ATTACKS[name];
    this.combat = "attacking";
    this.attack = info;
    this.timer = 0;
    this.target = target;
    this.hitAt = Math.min(landsIn, info.hitTime / ATTACK_SPEED);
    this.stateEnd = this.hitAt + recover;
    this.hitDone = false;
    this.play(info.clip, 0.08, true, true);
    this.setAnimationTime(info.hitTime - this.hitAt * ATTACK_SPEED);
    this.setAnimationSpeed(ATTACK_SPEED);
    return true;
  }

  setBlocking(on: boolean): void {
    if (on && this.combat === "free") {
      this.combat = "blocking";
      this.play("block", 0.1, true);
    } else if (!on && this.combat === "blocking") {
      this.combat = "free";
      this.onFree();
    }
  }

  /** Direction the fighter looks at (flat). */
  facing(out: THREE.Vector3): THREE.Vector3 {
    return out.set(
      Math.sin(this.root.rotation.y),
      0,
      Math.cos(this.root.rotation.y),
    );
  }

  /** True if `pos` is in front of this fighter (within about 60 degrees). */
  isFacing(pos: THREE.Vector3, cosLimit = 0.5): boolean {
    this.tmp.subVectors(pos, this.root.position).setY(0);
    const len = this.tmp.length();
    if (len < 0.001) return true;
    return this.facing(new THREE.Vector3()).dot(this.tmp) / len >= cosLimit;
  }

  /** Turns towards a point. turnRate = how fast (Infinity = at once, dt is then ignored). */
  turnTowards(pos: THREE.Vector3, dt: number, turnRate = Infinity): void {
    const angle = Math.atan2(
      pos.x - this.root.position.x,
      pos.z - this.root.position.z,
    );
    this.turnToYaw(
      angle,
      turnRate === Infinity ? 1 : Math.min(1, turnRate * dt),
    );
  }

  /** Turns by a part (0..1) of the way to an angle, the short way round. */
  private turnToYaw(yaw: number, part: number): void {
    const off = yaw - this.root.rotation.y;
    this.root.rotation.y += Math.atan2(Math.sin(off), Math.cos(off)) * part;
  }

  /**
   * Someone hit us. Blocking from the front takes only a little damage.
   * Returns what happened, so the game can play the right sound.
   */
  takeHit(
    info: AttackInfo,
    attacker: Fighter,
  ): "blocked" | "hit" | "killed" | "none" {
    if (
      this.combat === "dead" ||
      this.combat === "down" ||
      this.combat === "gettingUp"
    )
      return "none";

    // Push back a little, away from the attacker.
    this.tmp
      .subVectors(this.root.position, attacker.root.position)
      .setY(0)
      .normalize();

    if (
      this.combat === "blocking" &&
      this.isFacing(attacker.root.position, 0.3)
    ) {
      this.health.damage(info.damage * attacker.strength * BLOCK_FACTOR);
      this.root.position.addScaledVector(this.tmp, 0.08);
      if (this.health.isDead) this.die();
      return this.health.isDead ? "killed" : "blocked";
    }

    this.health.damage(info.damage * attacker.strength);
    this.attack = null; // getting hit stops our own punch
    this.root.position.addScaledVector(
      this.tmp,
      info.reaction === "knockdown" ? 0.35 : 0.15,
    );
    this.turnTowards(attacker.root.position, 0); // face the one who hit us
    if (this.health.isDead) {
      this.die();
      return "killed";
    }
    this.timer = 0;
    if (info.reaction === "knockdown") {
      this.combat = "down";
      this.play("knockdown", 0.08, true, true);
      this.stateEnd = KNOCKDOWN_ENDS / REACT_SPEED;
      this.landsAt = KNOCKDOWN_LANDS / REACT_SPEED;
    } else {
      this.combat = "hurt";
      const clip = info.reaction === "head" ? "hit_head" : "hit_stomach";
      this.play(clip, 0.06, true, true);
      this.stateEnd = (this.clipDuration(clip) / REACT_SPEED) * 0.55;
    }
    this.setAnimationSpeed(REACT_SPEED);
    return "hit";
  }

  protected die(): void {
    this.combat = "dead";
    this.attack = null;
    this.timer = 0;
    this.fallYaw = this.root.rotation.y;
    this.landsAt = this.death.landsAt / DEATH_SPEED;
    this.play(this.death.clip, 0.12, true, true);
    this.setAnimationSpeed(DEATH_SPEED);
    this.onDeath();
  }

  /** How far and in which direction he falls when he dies. */
  get fall(): Death {
    return this.death;
  }

  /** The blow turns a dying man this way while he goes down. */
  fallFacing(yaw: number): void {
    this.fallYaw = yaw;
  }

  /** Where a dying man will lie, known as soon as he starts to fall. */
  landingPoints(): THREE.Vector3[] {
    const s = Math.sin(this.fallYaw);
    const c = Math.cos(this.fallYaw);
    return [0, 0.35, 0.7, 1].map((part) => {
      const reach = this.death.reach * part;
      return new THREE.Vector3(s * reach, 0, c * reach).add(this.root.position);
    });
  }

  /** Where a lying body is, from head to feet, so others can walk around it. */
  bodyPoints(): THREE.Vector3[] {
    return ["Head", "Hips", "LeftFoot", "RightFoot"].map((b) =>
      this.pose.worldPosition(b).setY(0),
    );
  }

  /**
   * Runs the fight timers. Returns the attack if a punch/kick lands on THIS frame,
   * so the game can check who is standing in front.
   */
  combatUpdate(dt: number): AttackInfo | null {
    this.timer += dt;
    if (this.timer >= this.landsAt) this.land();
    switch (this.combat) {
      case "attacking":
        this.stepIn(dt);
        if (this.attack && !this.hitDone && this.timer >= this.hitAt) {
          this.hitDone = true;
          return this.attack;
        }
        if (this.timer >= this.stateEnd) this.becomeFree();
        break;
      case "hurt":
        if (this.timer >= this.stateEnd) this.becomeFree();
        break;
      case "down":
        if (this.timer >= this.stateEnd) {
          this.combat = "gettingUp";
          this.timer = 0;
          this.play("getup", 0.3, true, true);
          this.setAnimationSpeed(REACT_SPEED);
          this.stateEnd = this.clipDuration("getup") / REACT_SPEED;
        }
        break;
      case "gettingUp":
        if (this.timer >= this.stateEnd) this.becomeFree();
        break;
      case "dead":
        if (this.timer < 1) this.turnToYaw(this.fallYaw, 1 - Math.exp(-6 * dt));
        break;
    }
    return null;
  }

  /** The body hits the ground: a thud, and dust. */
  private land(): void {
    this.landsAt = Infinity;
    AudioManager.get().playEffect("fall.mp3", this.isDead ? 1 : 0.8);
    const hips = this.pose.worldPosition("Hips");
    this.onLanded?.(hips.x, hips.z);
  }

  /** Moves in during the swing, so the fist reaches him instead of the air. */
  private stepIn(dt: number): void {
    const left = this.hitAt - this.timer;
    if (!this.target || !this.attack || this.hitDone || dt <= 0) return;
    this.tmp
      .subVectors(this.target.root.position, this.root.position)
      .setY(0);
    const distance = this.tmp.length();
    const missing = distance - this.attack.contact;
    if (missing <= 0 || missing > LONGEST_STEP) return;
    const part = dt / Math.max(dt, left + dt);
    this.root.position.addScaledVector(this.tmp, (missing * part) / distance);
  }

  private becomeFree(): void {
    this.combat = "free";
    this.attack = null;
    this.setAnimationSpeed(1);
    this.onFree();
  }

  /** Back to the start, full life (used by "try again"). */
  reset(): void {
    this.root.position.copy(this.spawn);
    this.root.rotation.y = this.spawnRotY;
    this.health.refill();
    this.calmDown();
  }

  /** No punch and no fall goes on any more. */
  protected calmDown(): void {
    this.landsAt = Infinity;
    this.becomeFree();
  }

  /** Subclasses choose the animation to go back to (idle, fight stance...). */
  protected abstract onFree(): void;

  /** Subclasses can react to dying (hide life bar, tell the game...). */
  protected onDeath(): void {}
}
