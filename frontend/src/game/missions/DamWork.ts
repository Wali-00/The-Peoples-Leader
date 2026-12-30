import * as THREE from "three";
import { AudioManager } from "../../audio/AudioManager";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import { HEAP, PER_HOLE, type RiverDam, beforeDam } from "../../world/props/RiverDam";
import type { Point } from "../../world/valopur/plan";
import { keepApart, turn, walk, wayTo } from "../steer";
import { carrySack } from "./carrySack";
import { FULL, HOLES, NEXT, ORDER, RISES } from "./dam";

/** Metres per second of Kalu and Raju: with a bag, and on the way back. */
const PACE = { laden: 1.9, back: 3.1 };
/** Shanto takes a bag so near to the heap, and lays it down so near to a hole. */
const REACH = { heap: 2.0, hole: 1.55 };
/** Seconds until a bag is in his arms, or lies on the ground. */
const LIFTS = 0.45;
const BODY = 0.32;
const APART = 0.8;
/** The two others take their bags at this side of the heap. */
const TAKES: Point[] = [[55.25, -111.7], [55.25, -113.7]];

type Does = "comes" | "lifts" | "carries" | "lays";

/** Somebody who carries bags. */
interface Carrier {
  body: Character;
  sack: THREE.Mesh;
  does: Does;
  /** Seconds since that began. */
  time: number;
  /** The hole he goes to; -1 = none. */
  hole: number;
  rest: THREE.Vector3;
  /** For so long he has not come on, and then goes round what is in his way. */
  stuck: number;
  round: number;
}

/** The race against the river: bags from the heap to the holes, before the water is too high. */
export class DamWork {
  on = false;
  /** All holes are closed. */
  won = false;
  /** 0..FULL. */
  water = 0;
  private readonly game: Game;
  private readonly hero: Player;
  private readonly dam: RiverDam;
  private readonly carriers: Carrier[];
  /** So many holes have opened already, and seconds until the next one. */
  private opened = 0;
  private next = 0;
  private readonly heap = new THREE.Vector3(HEAP[0], 0.55, HEAP[1]);
  private readonly tmp = new THREE.Vector3();

  constructor(game: Game, hero: Player, dam: RiverDam, helpers: Character[]) {
    this.game = game;
    this.hero = hero;
    this.dam = dam;
    this.carriers = [hero, ...helpers].map((body) => {
      const sack = dam.sack();
      game.scene.add(sack);
      return { body, sack, does: "comes", time: 0, hole: -1, rest: new THREE.Vector3(), stuck: 0, round: 0 };
    });
  }

  /** So many holes are not closed yet, also those that are still to come. */
  get left(): number {
    return HOLES.filter((_, i) => this.dam.bagsAt(i) < PER_HOLE).length;
  }

  get carrying(): boolean {
    const { does } = this.carriers[0];
    return this.on && (does === "carries" || does === "lifts");
  }

  /** The nearest thing he has to go to now. */
  get goal(): Point {
    const { x, z } = this.hero.root.position;
    if (!this.carrying) return HEAP;
    const way = ([a, b]: Point) => Math.hypot(a - x, b - z);
    const places = this.open.map((i) => beforeDam(HOLES[i]));
    // nothing is open just now: he waits in the middle
    return places.length === 0 ? beforeDam(HEAP[1]) : places.reduce((a, b) => (way(b) < way(a) ? b : a));
  }

  private get open(): number[] {
    return ORDER.slice(0, this.opened).filter((i) => this.dam.bagsAt(i) < PER_HOLE);
  }

  /** From the beginning; call it when nobody sees it. */
  begin(): void {
    this.dam.ready(true);
    this.on = true;
    this.won = false;
    this.water = 22;
    this.opened = 0;
    this.burst();
    this.burst();
    this.carriers.forEach((one, i) => {
      Object.assign(one, { does: "comes", time: 0, hole: -1, stuck: 0, round: 0 });
      one.sack.visible = false;
      if (i === 0) return;
      const [x, z] = TAKES[i - 1];
      const { root } = one.body;
      root.position.set(x + 1.2, this.game.groundAt(x + 1.2, z), z);
      root.rotation.set(0, -Math.PI / 2, 0);
      one.body.going = 0;
    });
  }

  stop(): void {
    this.on = false;
    for (const { sack } of this.carriers) sack.visible = false;
  }

  private burst(): void {
    if (this.opened >= ORDER.length) return;
    this.dam.open(ORDER[this.opened++]);
    this.next = NEXT;
  }

  /** Every frame after everybody moved. True when the river has won. */
  update(dt: number): boolean {
    if (!this.on) return false;
    const { open } = this;
    this.next -= dt;
    if (this.next <= 0 || (open.length === 0 && this.next > 1)) {
      if (this.next > 1) this.next = 1;
      else if (this.opened < ORDER.length) {
        this.burst();
        const at = beforeDam(HOLES[ORDER[this.opened - 1]]);
        AudioManager.get().playNearby("splash.mp3", 0.7 * this.loud(at));
      }
    }
    for (const i of open) this.water += RISES * dt * (this.dam.bagsAt(i) > 0 ? 0.5 : 1);
    this.carriers.forEach((one, i) => (i === 0 ? this.shanto(one, dt) : this.helps(one, dt, TAKES[i - 1])));
    this.solid();
    for (const one of this.carriers) this.hold(one);
    this.won = this.left === 0 && this.carriers.every(({ does }) => does !== "lays");
    return this.water >= FULL;
  }

  /** While a film begins they stop where they are. */
  halt(dt: number): void {
    if (!this.on) return;
    for (const one of this.carriers) {
      if (one.body !== this.hero) walk(one.body, 0, dt, true);
      this.hold(one);
    }
  }

  private loud([x, z]: Point): number {
    const { position } = this.hero.root;
    return Math.max(0.15, 1 - Math.hypot(position.x - x, position.z - z) / 30);
  }

  // ---- Shanto ----

  private shanto(one: Carrier, dt: number): void {
    const { position } = this.hero.root;
    if (this.moves(one, dt)) return;
    if (one.does === "comes") {
      if (Math.hypot(position.x - HEAP[0], position.z - HEAP[1]) < REACH.heap && this.left > 0) this.lift(one);
      return;
    }
    for (const i of this.open) {
      const [x, z] = beforeDam(HOLES[i], 1.4);
      if (Math.hypot(position.x - x, position.z - z) < REACH.hole) return this.lay(one, i);
    }
  }

  // ---- Kalu and Raju ----

  private helps(one: Carrier, dt: number, takes: Point): void {
    const { body } = one;
    if (this.moves(one, dt)) {
      walk(body, 0, dt, true);
      const at = one.does === "lifts" ? this.heap : one.rest;
      turn(body, wayTo(body.root.position, at), dt, 7);
      return;
    }
    if (one.does === "comes") {
      if (this.goes(one, takes, PACE.back, dt)) this.lift(one);
      return;
    }
    if (one.hole < 0 || !this.open.includes(one.hole)) one.hole = this.choose(one);
    if (one.hole < 0) return walk(body, 0, dt, true);
    if (this.goes(one, beforeDam(HOLES[one.hole]), PACE.laden, dt)) this.lay(one, one.hole);
  }

  /** The hole that needs him most: the fewest others are on their way there. */
  private choose(one: Carrier): number {
    const { z } = one.body.root.position;
    const needs = (i: number) =>
      this.carriers.filter((other) => other !== one && other.hole === i).length * 20 + Math.abs(HOLES[i] - z);
    return this.open.reduce((a, b) => (a < 0 || needs(b) < needs(a) ? b : a), -1);
  }

  /** One step to a place; true when he is there. */
  private goes(one: Carrier, [x, z]: Point, pace: number, dt: number): boolean {
    const { body } = one;
    const at = body.root.position;
    const far = Math.hypot(x - at.x, z - at.z);
    if (far < 0.3) return true;
    const before = this.tmp.copy(at);
    one.round = Math.max(0, one.round - dt);
    const aside = one.round > 0 ? 1.1 : 0;
    turn(body, wayTo(at, { x, z }) + aside, dt, 7);
    walk(body, Math.min(pace, 0.5 + far * 1.8), dt);
    this.game.world.resolve(at, BODY);
    const metres = before.sub(at).setY(0).length();
    one.stuck = metres < body.going * dt * 0.35 && body.going > 0.5 ? one.stuck + dt : 0;
    if (one.stuck > 0.5) {
      one.stuck = 0;
      one.round = 0.8;
    }
    return false;
  }

  /** Nobody walks through anybody else, or through a wall. */
  private solid(): void {
    const { hero, carriers, game } = this;
    const helpers = carriers.slice(1).map(({ body }) => body);
    keepApart(helpers, APART);
    for (const { root } of helpers) {
      const at = root.position;
      const gap = Math.hypot(at.x - hero.root.position.x, at.z - hero.root.position.z);
      if (gap < APART && gap > 1e-3) {
        at.x += ((at.x - hero.root.position.x) / gap) * (APART - gap);
        at.z += ((at.z - hero.root.position.z) / gap) * (APART - gap);
      }
      game.world.resolve(at, BODY);
      at.y = game.groundAt(at.x, at.z);
    }
  }

  // ---- a bag ----

  private lift(one: Carrier): void {
    one.does = "lifts";
    one.time = 0;
    one.hole = -1;
    one.rest.copy(this.heap);
    const { x, z } = one.body.root.position;
    AudioManager.get().playNearby("tear.mp3", 0.25 * this.loud([x, z]));
  }

  private lay(one: Carrier, hole: number): void {
    one.does = "lays";
    one.time = 0;
    one.hole = hole;
    one.rest.copy(this.dam.gapAt(hole));
  }

  /** The bag is on its way into his arms or down to the ground. */
  private moves(one: Carrier, dt: number): boolean {
    if (one.does !== "lifts" && one.does !== "lays") return false;
    one.time += dt;
    if (one.time < LIFTS) return true;
    if (one.does === "lifts") {
      one.does = "carries";
      return true;
    }
    one.does = "comes";
    if (this.dam.bagsAt(one.hole) < PER_HOLE) this.dam.lay(one.hole);
    AudioManager.get().playNearby("thud.mp3", this.loud([one.rest.x, one.rest.z]));
    one.hole = -1;
    return true;
  }

  private hold(one: Carrier): void {
    const part = Math.min(1, one.time / LIFTS);
    const weight = { comes: 0, lifts: part, carries: 1, lays: 1 - part }[one.does];
    carrySack(one.body, one.sack, weight, one.does === "carries" ? null : one.rest);
  }
}
