import * as THREE from "three";
import { Beast, type BeastModels, type Coat } from "./Beast";

const WALK = 0.42;
const RUN = 2.1;
/** Closer than this Shanto may not come, in metres; the people of the yard they know. */
const SHY = 1.7;
const KNOWN = 0.7;

interface Hen {
  beast: Beast;
  size: number;
  goal: THREE.Vector2;
  doing: "walk" | "peck" | "look" | "flee";
  wait: number;
  time: number;
  metres: number;
  low: number;
}

/** Hens (and chicks) in a yard: they scratch and peck, and run off when Shanto comes. */
export class Flock {
  readonly root = new THREE.Group();
  private readonly hens: Hen[] = [];
  private readonly at: THREE.Vector2;
  private readonly radius: number;

  /** radius = how far they walk from the middle; nothing may stand in this circle. */
  constructor(models: BeastModels, at: [number, number], radius: number, birds: [Coat, number][]) {
    this.at = new THREE.Vector2(...at);
    this.radius = radius;
    for (const [coat, size] of birds) {
      const beast = new Beast(models, "hen", coat, size);
      const goal = this.somewhere();
      beast.root.position.set(goal.x, 0, goal.y);
      beast.root.rotation.y = Math.random() * 6.28;
      this.root.add(beast.root);
      const time = Math.random() * 9;
      this.hens.push({ beast, size, goal, doing: "peck", wait: time / 4, time, metres: 0, low: 0 });
    }
  }

  private somewhere(): THREE.Vector2 {
    const a = Math.random() * Math.PI * 2;
    const d = Math.sqrt(Math.random()) * this.radius;
    return new THREE.Vector2(this.at.x + Math.cos(a) * d, this.at.y + Math.sin(a) * d);
  }

  /** people = everybody else who may walk through the yard. */
  update(dt: number, hero: THREE.Vector3, people: THREE.Object3D[], eye: THREE.Vector3): void {
    const { at, radius } = this;
    const here = people.filter(
      ({ position }) => Math.hypot(position.x - at.x, position.z - at.y) < radius + 1,
    );
    for (const hen of this.hens) {
      const known = here.find(({ position }) => position.distanceTo(hen.beast.root.position) < KNOWN);
      this.move(hen, dt, known?.position ?? hero, eye);
    }
  }

  /** foe = who comes too close. */
  private move(hen: Hen, dt: number, foe: THREE.Vector3, eye: THREE.Vector3): void {
    const { position, rotation } = hen.beast.root;
    hen.beast.shadow = position.distanceToSquared(eye) < 200;
    hen.time += dt;
    hen.wait -= dt;
    const dx = position.x - foe.x;
    const dz = position.z - foe.z;
    if (hen.doing !== "flee" && Math.hypot(dx, dz) < SHY) {
      hen.doing = "flee";
      hen.wait = 0.9 + Math.random() * 0.8;
      hen.goal = this.away(dx, dz);
    } else if (hen.wait < 0) this.decide(hen);

    const way = Math.atan2(hen.goal.x - position.x, hen.goal.y - position.z);
    const left = Math.hypot(hen.goal.x - position.x, hen.goal.y - position.z);
    let speed = 0;
    if (hen.doing === "walk" || hen.doing === "flee") {
      if (left < 0.08) hen.wait = Math.min(hen.wait, 0);
      else {
        const off = Math.atan2(Math.sin(way - rotation.y), Math.cos(way - rotation.y));
        rotation.y += off * (1 - Math.exp(-(hen.doing === "flee" ? 14 : 5) * dt));
        speed = Math.max(0, Math.cos(off)) * (hen.doing === "flee" ? RUN : WALK) * hen.size ** 0.4;
        speed = Math.min(speed, left / Math.max(dt, 1e-3));
        position.x += Math.sin(rotation.y) * speed * dt;
        position.z += Math.cos(rotation.y) * speed * dt;
      }
    }
    hen.metres += speed * dt;
    this.pose(hen, dt, speed);
  }

  private decide(hen: Hen): void {
    const dice = Math.random();
    if (dice < 0.5) {
      hen.doing = "peck";
      hen.wait = 1.5 + Math.random() * 4;
    } else if (dice < 0.65) {
      hen.doing = "look";
      hen.wait = 0.8 + Math.random() * 1.8;
    } else {
      hen.doing = "walk";
      hen.wait = 6;
      hen.goal = this.somewhere();
    }
  }

  /** Away from Shanto, but not out of the yard: at its edge they slip past him. */
  private away(dx: number, dz: number): THREE.Vector2 {
    const a = Math.atan2(dz, dx) + (Math.random() - 0.5) * 1.2;
    const goal = new THREE.Vector2(this.at.x + Math.cos(a) * this.radius, this.at.y + Math.sin(a) * this.radius);
    return goal;
  }

  private pose(hen: Hen, dt: number, speed: number): void {
    const { beast, size, time } = hen;
    const pecks = hen.doing === "peck";
    hen.low = THREE.MathUtils.damp(hen.low, pecks ? 1 : 0, 9, dt);
    const stride = (hen.metres / (0.16 * size)) * Math.PI;
    const swing = Math.sin(stride) * Math.min(1, speed * 3) * 0.62;
    beast.bend("left", swing);
    beast.bend("right", -swing);
    // the head stays behind and then jumps ahead with every step
    const nod = speed > 0.05 ? Math.sin(stride * 2) * 0.16 : 0;
    const tap = Math.max(0, Math.sin(time * 9)) ** 2 * (Math.sin(time * 1.7) > -0.3 ? 1 : 0);
    const alert = hen.doing === "look" ? Math.sign(Math.sin(time * 2.3)) * 0.5 : 0;
    beast.bend("neck", hen.low * (1.3 + tap * 0.35) + nod, alert * 0.4, 0);
    beast.bend("head", hen.low * 0.25 - nod, alert, 0);
    beast.root.rotation.x = hen.low * 0.22;
    beast.root.position.y = Math.abs(Math.cos(stride)) * 0.012 * size * Math.min(1, speed * 3);
  }
}
