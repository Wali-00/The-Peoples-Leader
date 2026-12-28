import * as THREE from "three";
import { freeMemory } from "../../engine/freeMemory";
import { Kit, type Look } from "../bazaar/Kit";
import { type Obstacle, away } from "../../engine/Collision";
import { seededRandom } from "../layout";

/** Half the size of the crate, in metres. */
const HALF = { x: 0.27, y: 0.13, z: 0.2 };
/** It stands on another one, so that people need not stoop. */
const LOWER = 0.26;
const FRUITS = 30;
const RADIUS = 0.043;
const COLORS = ["#e0761a", "#e89a24", "#8f9e2c", "#c8401f"];
/** Seconds until the crate lies on its side. */
const FALL = 0.5;
const GRAVITY = 9.8;

interface Fruit {
  at: THREE.Vector3;
  speed: THREE.Vector3;
  /** Where it lies while the crate stands. */
  home: THREE.Vector3;
  size: number;
}

/**
 * Two wooden crates in front of the fruit shop, the upper one full of oranges and mangoes.
 * Somebody kicks it over, and the fruits roll onto the road. The origin is on the ground.
 */
export class FruitCrate implements Obstacle {
  readonly root = new THREE.Group();
  readonly place = this.root;
  readonly boxes: THREE.Box3[] = [];
  private readonly upper = new THREE.Group();
  private readonly fruits: Fruit[] = [];
  private readonly mesh: THREE.InstancedMesh;
  private readonly ground: (x: number, z: number) => number;
  /** Seconds since it was kicked; null = it stands. */
  private fallen: number | null = null;
  private readonly matrix = new THREE.Matrix4();
  private readonly turn = new THREE.Quaternion();
  private readonly size = new THREE.Vector3();

  constructor(surfaces: Record<Look, THREE.Material>, at: THREE.Vector3, ground: (x: number, z: number) => number) {
    this.ground = ground;
    this.root.position.copy(at);
    const lower = crate(surfaces);
    lower.position.y = HALF.y;
    lower.rotation.y = 0.06;
    this.upper.add(crate(surfaces));
    const random = seededRandom(23);
    this.mesh = new THREE.InstancedMesh(
      new THREE.SphereGeometry(RADIUS, 14, 10),
      new THREE.MeshStandardMaterial({ roughness: 0.55 }),
      FRUITS,
    );
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    for (let i = 0; i < FRUITS; i++) {
      // two layers, five by three each
      const [col, row, layer] = [i % 5, Math.floor(i / 5) % 3, Math.floor(i / 15)];
      const home = new THREE.Vector3(
        (col - 2) * 0.093 + (layer ? 0.02 : 0) + (random() - 0.5) * 0.012,
        LOWER + 0.1 + layer * 0.075 + random() * 0.012,
        (row - 1) * 0.108 + (layer ? 0.015 : 0) + (random() - 0.5) * 0.012,
      );
      this.fruits.push({ at: new THREE.Vector3(), speed: new THREE.Vector3(), home, size: 0.88 + random() * 0.26 });
      const color = new THREE.Color(COLORS[Math.floor(random() * COLORS.length)]);
      this.mesh.setColorAt(i, color.multiplyScalar(0.8 + random() * 0.3));
    }
    this.root.add(lower, this.upper, this.mesh);
    this.root.userData.moves = true;
    this.root.visible = false;
    this.stand();
  }

  set here(on: boolean) {
    this.root.visible = on;
  }

  /** Full, on top of the other one. */
  stand(): void {
    this.fallen = null;
    this.upper.position.set(0, LOWER + HALF.y, 0);
    this.upper.rotation.set(0, 0, 0);
    for (const fruit of this.fruits) {
      fruit.at.copy(fruit.home);
      fruit.speed.set(0, 0, 0);
    }
    this.draw();
  }

  /** Somebody kicks it from the east: it falls to the west. */
  kick(): void {
    if (this.fallen !== null) return;
    this.fallen = 0;
    for (const { speed, home } of this.fruits) {
      const wild = () => Math.random() - 0.5;
      speed.set(-1.5 - Math.random() * 1.7 + home.x, 0.7 + Math.random() * 1.1, -0.75 + wild() * 1.9);
    }
  }

  update(dt: number): void {
    if (this.fallen === null || !this.root.visible) return;
    this.fallen += dt;
    // round its lower western edge, then down from the crate below
    const k = Math.min(1, this.fallen / FALL);
    const tipped = (k * k * Math.PI) / 2;
    const down = THREE.MathUtils.smoothstep(this.fallen, FALL * 0.7, FALL * 1.25);
    this.upper.rotation.z = tipped;
    this.upper.position.set(
      -HALF.x + HALF.x * Math.cos(tipped) - HALF.y * Math.sin(tipped) - 0.2 * k,
      LOWER * (1 - down) + HALF.x * Math.sin(tipped) + HALF.y * Math.cos(tipped),
      0,
    );
    if (this.fallen > 9) return;
    const { x, y, z } = this.root.position;
    for (const { at, speed, size } of this.fruits) {
      speed.y -= GRAVITY * dt;
      at.addScaledVector(speed, dt);
      const floor = this.ground(x + at.x, z + at.z) - y + RADIUS * size;
      if (at.y > floor) continue;
      at.y = floor;
      speed.y = speed.y < -0.6 ? -speed.y * 0.32 : 0;
      const slower = Math.exp(-0.75 * dt);
      speed.x *= slower;
      speed.z *= slower;
      if (Math.hypot(speed.x, speed.z) < 0.05) speed.set(0, speed.y, 0);
    }
    this.draw();
  }

  private draw(): void {
    this.fruits.forEach(({ at, size }, i) => {
      this.matrix.compose(at, this.turn, this.size.setScalar(size));
      this.mesh.setMatrixAt(i, this.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  pushOut(position: THREE.Vector3, radius: number): void {
    if (!this.root.visible) return;
    const { x, z } = this.root.position;
    away(position, x, z, 0.33 + radius);
  }

  dispose(): void {
    freeMemory(this.root);
  }
}

/** Four posts and slats between them; its middle is the origin. */
function crate(surfaces: Record<Look, THREE.Material>): THREE.Group {
  const kit = new Kit();
  const { x, y, z } = HALF;
  const [light, dark] = ["#a98457", "#8f6c44"];
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) kit.box("wood", [0.03, y * 2, 0.03], [s * (x - 0.02), 0, t * (z - 0.02)], dark);
    for (const h of [-0.085, 0, 0.085]) {
      kit.box("wood", [x * 2, 0.06, 0.012], [0, h, s * z], light);
      kit.box("wood", [0.012, 0.06, z * 2], [s * x, h, 0], light);
    }
  }
  for (const s of [-1, 0, 1]) kit.box("wood", [x * 2, 0.012, 0.115], [0, -y + 0.006, s * 0.13], dark);
  const group = kit.build(surfaces);
  group.traverse((o) => {
    o.castShadow = true;
  });
  return group;
}
