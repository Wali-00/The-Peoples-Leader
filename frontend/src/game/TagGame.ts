import * as THREE from "three";
import type { Extra } from "../engine/AssetLoader";
import type { Game } from "../engine/Game";
import { Character } from "../entities/Character";
import { keepApart, turn, walk, wayTo } from "./steer";

/** Where they play: middle and size, beside the football pitch. */
const LAWN = { x: 10.6, z: -58, wide: 4, long: 9.5 };

const CHILDREN: [who: Extra, height: number][] = [
  ["meye1", 1.33],
  ["meye2", 1.38],
  ["meye3", 1.27],
  ["chele3", 1.3],
];

interface Child {
  body: Character;
  /** Seconds he or she still stands, out of breath. */
  rest: number;
  pace: number;
}

/** Girls and a boy playing tag: one runs after the others until somebody is caught. */
export class TagGame {
  readonly bodies: Character[] = [];
  private readonly children: Child[] = [];
  private catcher = 0;
  private readonly game: Game;
  private readonly aim = new THREE.Vector3();

  private constructor(game: Game) {
    this.game = game;
  }

  static async start(game: Game): Promise<TagGame> {
    const tag = new TagGame(game);
    await Promise.all(
      CHILDREN.map(async ([who, height], i) => {
        const body = new Character({
          model: `extras/${who}`,
          height,
          position: new THREE.Vector3(
            LAWN.x + (i % 2 ? 2 : -2),
            0,
            LAWN.z + i * 3 - 4,
          ),
        });
        await game.addCharacter(body, ["walk", "run", "cheer"]);
        body.setAnimationTime(i * 0.9);
        tag.bodies.push(body);
        tag.children.push({ body, rest: i * 0.4, pace: 3.3 + i * 0.1 });
      }),
    );
    return tag;
  }

  update(dt: number): void {
    const { children } = this;
    if (dt <= 0 || this.game.camera.position.z > 60) return;
    const catcher = children[this.catcher];
    const from = catcher.body.root.position;
    let prey = children[(this.catcher + 1) % children.length];
    let best = Infinity;
    children.forEach((child, i) => {
      if (i === this.catcher) return;
      const d = child.body.root.position.distanceTo(from);
      if (d < best) [best, prey] = [d, child];
    });
    children.forEach((child, i) => {
      const { body } = child;
      if (child.rest > 0) {
        child.rest -= dt;
        turn(body, wayTo(body.root.position, from), dt);
        if (body.animation !== "cheer" || child.rest <= 0) walk(body, 0, dt);
        return;
      }
      if (i === this.catcher) this.run(child, prey.body.root.position, 3.75, dt);
      else this.flee(child, from, i, dt);
    });
    if (catcher.rest <= 0 && best < 0.75) {
      // caught: now the other one runs
      this.catcher = children.indexOf(prey);
      catcher.body.play("cheer", 0.2);
      catcher.rest = 1.6;
      prey.rest = 2.4;
    }
    keepApart(this.bodies, 0.5);
  }

  private flee(child: Child, from: THREE.Vector3, i: number, dt: number): void {
    const { body } = child;
    const at = body.root.position;
    const far = at.distanceTo(from);
    if (far > 6.5) {
      turn(body, wayTo(at, from), dt, 5);
      walk(body, 0, dt);
      return;
    }
    // away from the catcher, but round the lawn and not out of it
    const away = this.aim.subVectors(at, from).setY(0).normalize();
    const side = i % 2 ? 1 : -1;
    const near = (v: number, half: number) =>
      Math.sign(v) * Math.max(0, Math.abs(v) / half - 0.6) * 2.6;
    const inX = near(at.x - LAWN.x, LAWN.wide);
    const inZ = near(at.z - LAWN.z, LAWN.long);
    const x = at.x + away.x + away.z * 0.45 * side - inX;
    const z = at.z + away.z - away.x * 0.45 * side - inZ;
    this.run(child, { x, z }, far > 4 ? 1.4 : child.pace, dt);
  }

  private run(
    { body }: Child,
    to: { x: number; z: number },
    pace: number,
    dt: number,
  ): void {
    const at = body.root.position;
    turn(body, wayTo(at, to), dt, 7);
    walk(body, pace, dt);
    at.x = THREE.MathUtils.clamp(at.x, LAWN.x - LAWN.wide - 0.7, LAWN.x + LAWN.wide + 0.7);
    at.z = THREE.MathUtils.clamp(at.z, LAWN.z - LAWN.long - 1, LAWN.z + LAWN.long + 1);
  }
}
