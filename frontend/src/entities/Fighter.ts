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
}

/** Hit reaction and knock-down animations play this much faster. */
const REACT_SPEED = 1.4;

/**
 * Anyone who can fight: the hero and the enemies.
 * OOP: abstract class. Player and Enemy extend it and only add
 * how they decide what to do (keyboard or AI). Punching, blocking,
 * taking hits, falling and dying are shared here.
 */
export abstract class Fighter extends Character {
  readonly health: Health;
  protected combat: CombatState = "free";
  private timer = 0;
  private stateEnd = 0;
  private attack: AttackInfo | null = null;
  private hitAt = 0;
  private hitDone = false;
  private readonly spawn = new THREE.Vector3();
  private spawnRotY = 0;
  private readonly tmp = new THREE.Vector3();

  constructor(options: FighterOptions) {
    super(options);
    this.health = new Health(options.maxHealth ?? 100);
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

  /** Starts a punch or kick. Returns false if busy. */
  protected startAttack(name: AttackName): boolean {
    if (!this.canAct) return false;
    const info = ATTACKS[name];
    this.combat = "attacking";
    this.attack = info;
    this.timer = 0;
    this.hitAt = info.hitTime / ATTACK_SPEED;
    this.stateEnd = this.hitAt + RECOVER_TIME;
    this.hitDone = false;
    this.play(info.clip, 0.08, true, true);
    this.setAnimationSpeed(ATTACK_SPEED);
    return true;
  }

  protected setBlocking(on: boolean): void {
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
    const diff = Math.atan2(
      Math.sin(angle - this.root.rotation.y),
      Math.cos(angle - this.root.rotation.y),
    );
    const amount = turnRate === Infinity ? 1 : Math.min(1, turnRate * dt);
    this.root.rotation.y += diff * amount;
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
      this.health.damage(info.damage * BLOCK_FACTOR);
      this.root.position.addScaledVector(this.tmp, 0.08);
      if (this.health.isDead) this.die();
      return this.health.isDead ? "killed" : "blocked";
    }

    this.health.damage(info.damage);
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
      this.stateEnd = this.clipDuration("knockdown") / REACT_SPEED;
      AudioManager.get().playEffect("fall.mp3", 0.8);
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
    this.play("knockdown", 0.08, true, true);
    this.setAnimationSpeed(1.2);
    AudioManager.get().playEffect("fall.mp3");
    this.onDeath();
  }

  /**
   * Runs the fight timers. Returns the attack if a punch/kick lands on THIS frame,
   * so the game can check who is standing in front.
   */
  combatUpdate(dt: number): AttackInfo | null {
    this.timer += dt;
    switch (this.combat) {
      case "attacking":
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
          this.play("getup", 0.15, true, true);
          this.setAnimationSpeed(REACT_SPEED);
          this.stateEnd = this.clipDuration("getup") / REACT_SPEED;
        }
        break;
      case "gettingUp":
        if (this.timer >= this.stateEnd) this.becomeFree();
        break;
    }
    return null;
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
    this.becomeFree();
  }

  /** Subclasses choose the animation to go back to (idle, fight stance...). */
  protected abstract onFree(): void;

  /** Subclasses can react to dying (hide life bar, tell the game...). */
  protected onDeath(): void {}
}
