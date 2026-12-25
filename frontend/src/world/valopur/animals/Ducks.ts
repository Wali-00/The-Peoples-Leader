import * as THREE from "three";
import { Beast, type BeastModels, type Coat } from "./Beast";

/** The first duck swims this way round the pond, with some detours. */
const POND = { x: 45.5, z: 47, wide: 9.5, long: 10.5 };
const PACE = 0.32;

interface Duck {
  beast: Beast;
  /** Metres behind the first one, and to the side. */
  behind: number;
  beside: number;
  time: number;
  /** Seconds until it looks for food under water, and how long it does. */
  wait: number;
  dive: number;
  under: number;
}

/** Ducks in a loose row on the pond. Sometimes one puts its head under water. */
export class Ducks {
  readonly root = new THREE.Group();
  /** Tells the water that something moves on it. */
  ripple: (x: number, z: number, strength: number) => void = () => {};
  private readonly ducks: Duck[] = [];
  private readonly surface: number;
  private swum = Math.random() * 60;
  private ring = 0;

  constructor(models: BeastModels, surface: number, birds: [Coat, number][]) {
    this.surface = surface;
    birds.forEach(([coat, size], i) => {
      const beast = new Beast(models, "duck", coat, size);
      this.root.add(beast.root);
      this.ducks.push({
        beast,
        behind: i * 0.75 + Math.random() * 0.3,
        beside: i === 0 ? 0 : (i % 2 ? 1 : -1) * (0.25 + Math.random() * 0.4),
        time: Math.random() * 20,
        wait: 5 + Math.random() * 20,
        dive: 0,
        under: 0,
      });
    });
  }

  private static way(metres: number, to: THREE.Vector2): THREE.Vector2 {
    const a = metres / 10;
    const bay = 1 + 0.18 * Math.sin(a * 3 + 1) + 0.08 * Math.sin(a * 7);
    return to.set(POND.x + Math.cos(a) * POND.wide * bay, POND.z + Math.sin(a) * POND.long * bay);
  }

  update(dt: number, hero: THREE.Vector3): void {
    this.swum += dt * PACE;
    this.ring -= dt;
    const here = new THREE.Vector2();
    const next = new THREE.Vector2();
    this.ducks.forEach((duck, i) => {
      duck.time += dt;
      const lag = this.swum - duck.behind + Math.sin(duck.time * 0.35) * 0.2;
      Ducks.way(lag, here);
      Ducks.way(lag + 0.3, next).sub(here).normalize();
      const { position, rotation } = duck.beast.root;
      let x = here.x - next.y * duck.beside;
      let z = here.y + next.x * duck.beside;
      // whoever swims towards them is given room
      const dx = x - hero.x;
      const dz = z - hero.z;
      const close = Math.hypot(dx, dz);
      if (close < 3 && close > 0.01) {
        const push = (3 - close) / close;
        x += dx * push;
        z += dz * push;
      }
      position.x = THREE.MathUtils.damp(position.x || x, x, 2.5, dt);
      position.z = THREE.MathUtils.damp(position.z || z, z, 2.5, dt);
      position.y = this.surface - 0.035 + Math.sin(duck.time * 1.9) * 0.006;
      rotation.y = Math.atan2(next.x, next.y) + Math.sin(duck.time * 0.6) * 0.12;
      rotation.z = Math.sin(duck.time * 1.4) * 0.03;
      this.feed(duck, dt);
      if (this.ring < 0 && i === Math.floor(duck.time) % this.ducks.length) {
        this.ring = 1.4;
        this.ripple(position.x, position.z, 0.12);
      }
    });
  }

  private feed(duck: Duck, dt: number): void {
    duck.wait -= dt;
    if (duck.wait < 0) {
      duck.dive = 1.4 + Math.random() * 1.6;
      duck.wait = duck.dive + 6 + Math.random() * 20;
    }
    duck.dive -= dt;
    duck.under = THREE.MathUtils.damp(duck.under, duck.dive > 0 ? 1 : 0, 5, dt);
    const { beast, time, under } = duck;
    const look = Math.sin(time * 0.5) * Math.sin(time * 1.3) * 0.5;
    beast.bend("neck", under * 1.9 + Math.sin(time * 2.2) * 0.03, look * 0.4 * (1 - under));
    beast.bend("head", under * 0.5, look * (1 - under));
    beast.root.rotation.x = under * 0.35;
    beast.bend("left", Math.sin(time * 5) * 0.4);
    beast.bend("right", -Math.sin(time * 5) * 0.4);
  }
}
