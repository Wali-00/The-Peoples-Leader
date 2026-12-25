import * as THREE from "three";
import { Beast, type BeastModels, type Coat } from "./Beast";

/** How far the neck and the head bend until the mouth is in the grass. */
const DOWN = {
  cow: { neck: 1.42, head: -0.3 },
  goat: { neck: 1.75, head: -0.45 },
};

/** A cow or a goat on a rope: it eats, looks up now and then, and drives off the flies. */
export class Grazer {
  readonly beast: Beast;
  readonly kind: "cow" | "goat";
  private time = Math.random() * 50;
  /** 0 = looks ahead, 1 = mouth on the ground. */
  private low = 1;
  private eats = true;
  private wait = 2 + Math.random() * 8;
  private look = 0;
  private turn = 0;

  constructor(models: BeastModels, kind: "cow" | "goat", coat: Coat, size = 1) {
    this.kind = kind;
    this.beast = new Beast(models, kind, coat, size);
    this.beast.shadow = true;
    this.update(0, null);
  }

  /** hero = where Shanto is, if he is near: then it raises its head and looks at him. */
  update(dt: number, hero: THREE.Vector3 | null): void {
    this.time += dt;
    this.wait -= dt;
    if (this.wait < 0) {
      this.eats = !this.eats;
      this.wait = this.eats ? 7 + Math.random() * 14 : 3 + Math.random() * 5;
      this.look = (Math.random() - 0.5) * 0.9;
    }
    let aim = this.look;
    if (hero && !this.eats) {
      const { position, rotation } = this.beast.root;
      const to = Math.atan2(hero.x - position.x, hero.z - position.z) - rotation.y;
      const side = Math.atan2(Math.sin(to), Math.cos(to));
      if (Math.abs(side) < 1.9) aim = THREE.MathUtils.clamp(side, -0.95, 0.95);
    }
    const { damp } = THREE.MathUtils;
    this.low = damp(this.low, this.eats ? 1 : 0, 1.6, dt);
    this.turn = damp(this.turn, this.eats ? Math.sin(this.time * 0.23) * 0.35 : aim, 2, dt);
    const { neck, head } = DOWN[this.kind];
    // it tears off the grass with small pulls
    const pull = Math.max(0, Math.sin(this.time * 2.6)) ** 3 * this.low;
    const chew = Math.sin(this.time * 5.2) * 0.02 * (1 - this.low);
    this.beast.bend("neck", neck * this.low - pull * 0.05, this.turn * 0.6, 0);
    this.beast.bend("head", head * this.low + pull * 0.14 + chew, this.turn * 0.4, chew);
    // the tail hangs still for a while, then it swings
    const fly = Math.max(0, Math.sin(this.time * 0.6) - 0.1);
    const swing = Math.sin(this.time * 4.4) * fly;
    if (this.kind === "cow") {
      this.beast.bend("tail", 0.06 * fly, 0, swing * 0.4);
      this.beast.bend("tip", 0, 0, Math.sin(this.time * 4.4 - 0.9) * fly * 0.7);
    } else this.beast.bend("tail", 0, 0, Math.sin(this.time * 22) * (fly > 0.75 ? 0.5 : 0));
  }
}
