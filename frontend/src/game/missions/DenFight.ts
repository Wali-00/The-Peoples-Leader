import * as THREE from "three";
import type { Game } from "../../engine/Game";
import type { Enemy } from "../../entities/Enemy";
import type { Player } from "../../entities/Player";
import type { CampFire } from "../../world/props/CampFire";
import type { Point } from "../../world/valopur/plan";
import type { DenCrew } from "./DenCrew";
import { wayTo } from "../steer";

/** Where the fight begins: Shanto before the fire, and the four men with their backs to it. */
export const HERO_START: Point = [14.2, -95.1];
export const MEN_START: [x: number, z: number, turned: number][] = [
  [11.5, -95.2, 1.55],
  [11.9, -93.2, 2.3],
  [11.7, -97.1, 0.85],
  [12.7, -91.9, 2.7],
];

/** So many go for him at the same time; the others stand round him. */
const AT_ONCE = 2;
/** Those who wait stand so far from him, and so far from each other (radians). */
const CIRCLE = 2.8;
const APART = 0.85;
/** Seconds after which it is decided again whose turn it is. */
const TURNS = 1.1;
/** Nobody fights between the seats round the fire. */
const HEARTH = 2.35;
/** So far from the fire they follow him, and from here on he runs away. */
const LEASH = 19;
const FLED = 24;
/** He has won: so many seconds the last one needs to fall. */
const FALLING = 2.4;

/** What Mitu sees while she films. */
export type Danger = "careful" | "behind";

/** The fight behind the school: one against four. */
export class DenFight {
  /** It goes on just now. */
  active = false;
  /** Mitu sees that he is in danger. */
  onDanger: ((danger: Danger) => void) | null = null;
  private readonly game: Game;
  private readonly hero: Player;
  private readonly crew: DenCrew;
  private readonly fire: CampFire;
  private readonly front = new Set<Enemy>();
  /** Seconds each of them has fought or waited in a row. */
  private readonly since = new Map<Enemy, number>();
  private decide = 0;
  private time = 0;
  private over = 0;

  constructor(game: Game, hero: Player, crew: DenCrew, fire: CampFire) {
    this.game = game;
    this.hero = hero;
    this.crew = crew;
    this.fire = fire;
  }

  /** From the beginning, also when he tries again. */
  begin(): void {
    const { hero, game, crew } = this;
    const [x, z] = HERO_START;
    hero.setSpawn(new THREE.Vector3(x, game.groundAt(x, z), z), -Math.PI / 2);
    hero.reset();
    crew.stand(MEN_START);
    for (const man of crew.men) {
      man.setSpawn(man.root.position.clone(), man.root.rotation.y);
      man.reset();
      man.setOrders("fight");
      man.setFace("browDown", 0.85);
      this.since.set(man, 0);
    }
    this.front.clear();
    this.decide = this.time = this.over = 0;
    this.active = true;
    const middle = this.fire.root.position;
    game.hazards = [0, 1, 2, 3, 4, 5].map((i) =>
      middle.clone().add(new THREE.Vector3(Math.sin(i) * 1.2, 0, Math.cos(i) * 1.2)),
    );
    game.cameraBehindHero();
  }

  /** All four lie on the ground. */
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
    for (const man of this.crew.men) {
      man.setOrders("film");
      man.setFace("browDown", 0);
    }
  }

  private away({ root }: { root: THREE.Object3D }): number {
    return root.position.distanceTo(this.fire.root.position);
  }

  update(dt: number): void {
    if (!this.active) return;
    this.time += dt;
    const standing = this.crew.men.filter((man) => !man.isDead);
    this.over = standing.length === 0 && !this.hero.isDead ? this.over + dt : 0;
    for (const man of standing) this.since.set(man, this.since.get(man)! + dt);
    this.decide -= dt;
    if (this.decide <= 0 || [...this.front].some((man) => man.isDead)) this.takeTurns(standing);
    this.circle(standing);
    for (const who of [this.hero, ...standing]) this.keepOffFire(who.root.position);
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
        man.waitsAt = this.fire.root.position.clone();
        continue;
      }
      if (this.front.has(man)) {
        man.waitsAt = this.roundFire(man.root.position, hero);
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
      this.keepOffFire(at);
      man.waitsAt = this.roundFire(man.root.position, at) ?? at;
    }
  }

  /** The fire is between them: the next point of the way round it. */
  private roundFire(from: THREE.Vector3, to: THREE.Vector3): THREE.Vector3 | null {
    const fire = this.fire.root.position;
    const [dx, dz] = [to.x - from.x, to.z - from.z];
    const long = dx * dx + dz * dz;
    const k = ((fire.x - from.x) * dx + (fire.z - from.z) * dz) / Math.max(long, 1e-3);
    if (k <= 0 || k >= 1) return null;
    if (Math.hypot(from.x + dx * k - fire.x, from.z + dz * k - fire.z) > HEARTH - 0.15) return null;
    const [now, goal] = [wayTo(fire, from), wayTo(fire, to)];
    const turned = now + (Math.sin(goal - now) < 0 ? -0.8 : 0.8);
    const far = HEARTH + 0.35;
    return new THREE.Vector3(fire.x + Math.sin(turned) * far, from.y, fire.z + Math.cos(turned) * far);
  }

  private keepOffFire(at: THREE.Vector3): void {
    const { x, z } = this.fire.root.position;
    const [dx, dz] = [at.x - x, at.z - z];
    const far = Math.hypot(dx, dz);
    if (far >= HEARTH || far < 1e-3) return;
    at.x = x + (dx / far) * HEARTH;
    at.z = z + (dz / far) * HEARTH;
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
