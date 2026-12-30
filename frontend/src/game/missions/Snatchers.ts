import * as THREE from "three";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Townsfolk } from "../Townsfolk";
import { keepApart, turn, walk, wayTo } from "../steer";
import { POSTS } from "./sir";

/** They run a little slower than Shanto, so he can still get away; and they walk back to their post. */
const PACE = { run: 4.7, back: 1.7 };
/** Metres: so far they see him before them, and so near they notice him in any case. */
const SEES = { far: 13, side: 0.1, near: 4.5 };
/** They do not run farther from their post, and lose him from this distance on. */
const LEAVES = 26;
const LOSES = 17;
/** Seconds that they still run after somebody whom they do not see any more. */
const REMEMBERS = 2.5;
/** They never stand nearer to him than this. */
const APART = 0.85;
/** Within an arm's length they have the form. */
const CAUGHT = 1.15;
const BODY = 0.34;

/** One of them. */
interface Man {
  body: Character;
  post: THREE.Vector3;
  turned: number;
  does: "waits" | "runs" | "returns";
  /** The way he has come, so that he finds back round every corner. */
  trail: THREE.Vector3[];
  /** Seconds since he has seen him. */
  blind: number;
}

/** Mission ড: men of Moti Sardar stand in the lanes and snatch the form if they reach Shanto. */
export class Snatchers {
  on = false;
  private readonly game: Game;
  private readonly folk: Townsfolk;
  private readonly men: Man[];
  private readonly eye = new THREE.Vector3();
  private readonly him = new THREE.Vector3();
  private time = 0;

  constructor(game: Game, folk: Townsfolk, bodies: Character[]) {
    this.game = game;
    this.folk = folk;
    this.men = bodies.map((body, i) => {
      const [x, z, turned] = POSTS[i];
      return { body, post: new THREE.Vector3(x, game.groundAt(x, z), z), turned, does: "waits", trail: [], blind: 0 };
    });
  }

  /** One of them has seen him and is on his way. */
  get chasing(): boolean {
    return this.on && this.men.some(({ does }) => does === "runs");
  }

  /** Everybody at his post. Call it when nobody sees it. */
  ready(): void {
    this.on = true;
    for (const man of this.men) {
      man.does = "waits";
      man.trail = [];
      man.body.root.position.copy(man.post);
      man.body.root.rotation.set(0, man.turned, 0);
      man.body.going = 0;
    }
    this.folk.guests = this.men.map(({ body }) => body);
  }

  stop(): void {
    if (!this.on) return;
    this.on = false;
    this.folk.guests = [];
  }

  /** Every frame while he walks. True when one of them has reached him. */
  update(dt: number, hero: THREE.Vector3): boolean {
    if (!this.on) return false;
    this.time += dt;
    let caught = false;
    for (const man of this.men) caught = this.goes(man, dt, hero) || caught;
    keepApart(this.men.map(({ body }) => body), 0.8);
    for (const { body } of this.men) {
      this.keepsOff(body, hero);
      const { position } = body.root;
      position.y = this.game.groundAt(position.x, position.z);
    }
    return caught;
  }

  /** They stand still: a film begins, or they have what they want. */
  halt(dt: number, hero: THREE.Vector3): void {
    if (!this.on) return;
    for (const { body } of this.men) {
      walk(body, 0, dt, true);
      this.keepsOff(body, hero);
    }
  }

  /** Nobody runs into Shanto. */
  private keepsOff(body: Character, hero: THREE.Vector3): void {
    const at = body.root.position;
    const gap = Math.hypot(at.x - hero.x, at.z - hero.z);
    if (gap >= APART || gap < 1e-3) return;
    at.x += ((at.x - hero.x) / gap) * (APART - gap);
    at.z += ((at.z - hero.z) / gap) * (APART - gap);
  }

  private goes(man: Man, dt: number, hero: THREE.Vector3): boolean {
    const { body, post } = man;
    const at = body.root.position;
    const gap = Math.hypot(hero.x - at.x, hero.z - at.z);
    const seen = this.sees(man, hero, gap);
    man.blind = seen ? 0 : man.blind + dt;
    if (seen && man.does !== "runs" && Math.hypot(hero.x - post.x, hero.z - post.z) < LEAVES) man.does = "runs";
    if (man.does === "runs") {
      if (gap < CAUGHT) return true;
      const last = man.trail.at(-1) ?? post;
      if (last.distanceTo(at) > 0.6) man.trail.push(at.clone());
      turn(body, wayTo(at, hero), dt, 8);
      walk(body, PACE.run, dt);
      this.game.world.resolve(at, BODY);
      if (at.distanceTo(post) > LEAVES || gap > LOSES || man.blind > REMEMBERS) man.does = "returns";
      return false;
    }
    if (man.does === "returns") {
      const next = man.trail.at(-1) ?? post;
      const left = Math.hypot(next.x - at.x, next.z - at.z);
      if (left < 0.35 && man.trail.length > 0) man.trail.pop();
      else if (left < 0.25) man.does = "waits";
      turn(body, wayTo(at, next), dt, 5);
      walk(body, Math.min(PACE.back, 0.3 + left * 2), dt);
      this.game.world.resolve(at, BODY);
      return false;
    }
    walk(body, 0, dt);
    // he looks to both sides of the lane
    turn(body, man.turned + Math.sin(this.time * 0.7 + post.x) * 0.6, dt, 2);
    return false;
  }

  private sees({ body, does }: Man, hero: THREE.Vector3, gap: number): boolean {
    if (gap > (does === "runs" ? LOSES : SEES.far)) return false;
    const { position: { x, y, z }, rotation } = body.root;
    const ahead = ((hero.x - x) * Math.sin(rotation.y) + (hero.z - z) * Math.cos(rotation.y)) / Math.max(gap, 0.01);
    if (gap > SEES.near && does !== "runs" && ahead < SEES.side) return false;
    this.eye.set(x, y + 1.6, z);
    this.him.set(hero.x, hero.y + 1.3, hero.z);
    return this.game.world.clearView(this.eye, this.him, 0) > gap - 0.6;
  }
}
