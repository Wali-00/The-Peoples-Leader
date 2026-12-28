import * as THREE from "three";
import type { Game } from "../../engine/Game";
import type { Enemy } from "../../entities/Enemy";
import type { Player } from "../../entities/Player";
import type { Place } from "./Crew";
import { wayTo } from "../steer";

/** So many go for him at the same time; the others stand round him. */
const AT_ONCE = 2;
/** Those who wait stand so far from him, and so far from each other (radians). */
const CIRCLE = 2.8;
const APART = 0.85;
/** Seconds after which it is decided again whose turn it is. */
const TURNS = 1.1;
/** So far from the middle they follow him, and from here on he runs away. */
const LEASH = 19;
const FLED = 24;
/** He has won: so many seconds the last one needs to fall. */
const FALLING = 2.4;

/** What Mitu sees while she films. */
export type Danger = "careful" | "behind";

/** Shanto alone against several men, somewhere in the village. */
export abstract class Brawl {
  /** It goes on just now. */
  active = false;
  /** Mitu sees that he is in danger. */
  onDanger: ((danger: Danger) => void) | null = null;
  protected readonly hero: Player;
  private readonly game: Game;
  private readonly front = new Set<Enemy>();
  /** Seconds each of them has fought or waited in a row. */
  private readonly since = new Map<Enemy, number>();
  private decide = 0;
  private time = 0;
  private over = 0;

  constructor(game: Game, hero: Player) {
    this.game = game;
    this.hero = hero;
  }

  /** Those who fight, and the middle of the place. */
  protected abstract get men(): Enemy[];
  protected abstract get middle(): THREE.Vector3;
  /** Where the fight begins. */
  protected abstract get heroStart(): Place;

  /** Behind a cut: all men stand where the fight begins. */
  protected abstract lineUp(): void;

  /** Moves a point away from where nobody can stand. */
  protected abstract keepClear(at: THREE.Vector3): void;

  /** Something is between them: the next point of the way round it. */
  protected round(_from: THREE.Vector3, _to: THREE.Vector3): THREE.Vector3 | null {
    return null;
  }

  /** Nobody falls onto these points. */
  protected get hazards(): THREE.Vector3[] {
    return [];
  }

  /** From the beginning, also when he tries again. */
  begin(): void {
    const { hero, game } = this;
    const [x, z, turned] = this.heroStart;
    hero.setSpawn(new THREE.Vector3(x, game.groundAt(x, z), z), turned);
    hero.reset();
    this.lineUp();
    for (const man of this.men) {
      man.setSpawn(man.root.position.clone(), man.root.rotation.y);
      man.reset();
      man.setOrders("fight");
      man.setFace("browDown", 0.85);
      this.since.set(man, 0);
    }
    this.front.clear();
    this.decide = this.time = this.over = 0;
    this.active = true;
    game.hazards = this.hazards;
    game.cameraBehindHero();
  }

  /** All of them lie on the ground. */
  get won(): boolean {
    return this.active && this.over > FALLING;
  }

  /** He is too far away from them. */
  get fled(): boolean {
    return this.active && this.away(this.hero) > FLED;
  }

  end(): void {
    this.active = false;
    this.game.hazards = [];
    for (const man of this.men) {
      man.setOrders("film");
      man.setFace("browDown", 0);
    }
  }

  private away({ root }: { root: THREE.Object3D }): number {
    return root.position.distanceTo(this.middle);
  }

  update(dt: number): void {
    if (!this.active) return;
    this.time += dt;
    const standing = this.men.filter((man) => !man.isDead);
    this.over = standing.length === 0 && !this.hero.isDead ? this.over + dt : 0;
    for (const man of standing) this.since.set(man, this.since.get(man)! + dt);
    this.decide -= dt;
    if (this.decide <= 0 || [...this.front].some((man) => man.isDead)) this.takeTurns(standing);
    this.circle(standing);
    for (const who of [this.hero, ...standing]) this.keepClear(who.root.position);
    this.watch(standing);
  }

  /** The nearest ones go for him; who has waited long comes in, who has fought long steps back. */
  private takeTurns(standing: Enemy[]): void {
    this.decide = TURNS;
    const hero = this.hero.root.position;
    const wish = (man: Enemy) => {
      const long = Math.min(9, this.since.get(man)!);
      return man.root.position.distanceTo(hero) + (this.front.has(man) ? long * 0.3 - 0.6 : -long * 0.4);
    };
    const chosen = new Set(
      standing
        .filter((man) => man.state !== "down" && man.state !== "gettingUp")
        .sort((a, b) => wish(a) - wish(b))
        .slice(0, AT_ONCE),
    );
    for (const man of standing) {
      if (chosen.has(man) !== this.front.has(man)) this.since.set(man, 0);
    }
    this.front.clear();
    for (const man of chosen) this.front.add(man);
  }

  /** Those who wait spread round him, so that he has somebody on every side. */
  private circle(standing: Enemy[]): void {
    const { position: hero } = this.hero.root;
    const angles: number[] = [];
    // the attackers keep their side
    for (const man of standing)
      if (this.front.has(man)) angles.push(wayTo(hero, man.root.position));
    for (const man of standing) {
      if (this.away(man) > LEASH) {
        man.waitsAt = this.middle.clone();
        continue;
      }
      if (this.front.has(man)) {
        man.waitsAt = this.round(man.root.position, hero);
        continue;
      }
      let angle = wayTo(hero, man.root.position);
      for (let round = 0; round < 3; round++)
        for (const other of angles) {
          const off = Math.atan2(Math.sin(angle - other), Math.cos(angle - other));
          if (Math.abs(off) < APART) angle = other + (off < 0 ? -APART : APART);
        }
      angles.push(angle);
      const at = new THREE.Vector3(Math.sin(angle), 0, Math.cos(angle)).multiplyScalar(CIRCLE).add(hero);
      this.keepClear(at);
      man.waitsAt = this.round(man.root.position, at) ?? at;
    }
  }

  /** What Mitu calls out. */
  private watch(standing: Enemy[]): void {
    const { hero } = this;
    if (hero.isDead || standing.length === 0) return;
    const behind = standing.some(
      (man) => man.timeToHit < 0.5 && !hero.isFacing(man.root.position, -0.15) && this.near(man),
    );
    if (behind) this.onDanger?.("behind");
    else if (this.time > 2.5 && this.time < 3 && !hero.isDead) this.onDanger?.("careful");
    else if (hero.health.ratio < 0.45) this.onDanger?.("careful");
  }

  private near(man: Enemy): boolean {
    return man.root.position.distanceTo(this.hero.root.position) < 1.8;
  }
}
