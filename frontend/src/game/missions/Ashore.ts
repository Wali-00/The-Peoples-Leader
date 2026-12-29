import type { Character } from "../../entities/Character";
import { turn, walk, wayTo } from "../steer";
import { ASHORE } from "./rescues";

/** They go past the teacher, two and two, along the wall to the gate of the school. */
const ROWS = { beside: 0.55, apart: 0.95 };
const GATE = { x: 18.7, z: -56 };
/** Metres per second of a grown person, and how far one sees them go. */
const PACE = 1.2;
const FAR = 11;

/** Those who have got out of the boat walk away to the school, until the night hides them. */
export class Ashore {
  private readonly walkers: { body: Character; gone: number }[] = [];
  private readonly ground: (x: number, z: number) => number;
  private readonly gone: (body: Character) => void;

  /** gone = one does not see him any more. */
  constructor(ground: (x: number, z: number) => number, gone: (body: Character) => void) {
    this.ground = ground;
    this.gone = gone;
  }

  get busy(): boolean {
    return this.walkers.length > 0;
  }

  /** Behind a black picture they stand on the land. */
  step(bodies: Character[]): void {
    this.clear();
    const [x, z] = ASHORE;
    bodies.forEach((body, i) => {
      const at = x - Math.floor(i / 2) * ROWS.apart;
      const beside = z + (i % 2 === 0 ? 1 : -1) * ROWS.beside;
      body.lying = false;
      body.root.rotation.set(0, -Math.PI / 2, 0, "XYZ");
      body.root.position.set(at, this.ground(at, beside), beside);
      body.going = 0;
      body.setAnimationSpeed(1);
      body.play("idle", 0);
      this.walkers.push({ body, gone: 0 });
    });
  }

  update(dt: number): void {
    for (const walker of [...this.walkers]) {
      const { body } = walker;
      const { position } = body.root;
      turn(body, wayTo(position, GATE), dt, 1.5);
      walk(body, (PACE * body.height) / 1.7, dt);
      walker.gone += body.going * dt;
      position.y = this.ground(position.x, position.z);
      if (walker.gone < FAR) continue;
      this.walkers.splice(this.walkers.indexOf(walker), 1);
      this.leaves(body);
    }
  }

  clear(): void {
    for (const { body } of this.walkers.splice(0)) this.leaves(body);
  }

  private leaves(body: Character): void {
    body.going = 0;
    this.gone(body);
  }
}
