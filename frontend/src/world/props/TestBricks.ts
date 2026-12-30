import * as THREE from "three";
import { freeMemory } from "../../engine/freeMemory";
import { picture } from "./HeldSheet";

/** Metres: long, high, wide. */
export const BRICK = { long: 0.235, high: 0.068, wide: 0.112 };
const CRUMBS = 26;
/** Seconds until the crumbs of a blow lie on the ground. */
const FALLS = 0.9;

/** Two bricks that are knocked against each other. Good ones are dark and hard, bad ones pale, and they crumble. */
export class TestBricks {
  readonly root = new THREE.Group();
  readonly lower: THREE.Mesh;
  readonly upper: THREE.Mesh;
  private readonly looks: { good: THREE.Material; bad: THREE.Material };
  private readonly crumbs: THREE.InstancedMesh;
  private readonly speeds: THREE.Vector3[] = [];
  private readonly at = new THREE.Vector3();
  private readonly tmp = new THREE.Matrix4();
  private falling = FALLS;
  private bad = false;

  constructor() {
    this.looks = { good: burnt("#7c3b29", 5), bad: burnt("#b9774f", 60) };
    const shape = new THREE.BoxGeometry(BRICK.long, BRICK.high, BRICK.wide);
    this.lower = new THREE.Mesh(shape, this.looks.good);
    this.upper = new THREE.Mesh(shape, this.looks.good);
    this.crumbs = new THREE.InstancedMesh(
      new THREE.DodecahedronGeometry(0.005),
      new THREE.MeshStandardMaterial({ color: "#b9774f", roughness: 1 }),
      CRUMBS,
    );
    this.crumbs.frustumCulled = false;
    this.crumbs.visible = false;
    for (let i = 0; i < CRUMBS; i++) this.speeds.push(new THREE.Vector3());
    this.root.add(this.lower, this.upper, this.crumbs);
    for (const part of [this.lower, this.upper]) part.castShadow = part.receiveShadow = true;
    this.root.userData.moves = true;
    this.root.visible = false;
  }

  /** Others lie in his hands now. */
  take(good: boolean): void {
    this.bad = !good;
    this.lower.material = this.upper.material = good ? this.looks.good : this.looks.bad;
    this.crumbs.visible = false;
    this.falling = FALLS;
  }

  /** They have met: something falls off the bad ones. */
  knock(): void {
    if (!this.bad) return;
    this.falling = 0;
    this.at.copy(this.lower.position);
    this.at.y += BRICK.high / 2;
    for (const speed of this.speeds)
      speed.set((Math.random() - 0.5) * 0.9, Math.random() * 0.7, (Math.random() - 0.5) * 0.9);
  }

  update(dt: number): void {
    this.falling += dt;
    const t = this.falling;
    this.crumbs.visible = t < FALLS;
    if (!this.crumbs.visible) return;
    this.speeds.forEach((speed, i) => {
      const size = 0.5 + ((i * 7) % 10) / 8;
      this.tmp.makeScale(size, size, size);
      this.tmp.setPosition(this.at.x + speed.x * t, this.at.y + speed.y * t - 4.9 * t * t, this.at.z + speed.z * t);
      this.crumbs.setMatrixAt(i, this.tmp);
    });
    this.crumbs.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    freeMemory(this.root);
  }
}

/** Burnt clay with grains; holes = how many places are broken out of it. */
function burnt(color: string, holes: number): THREE.MeshStandardMaterial {
  const map = picture(256, 128, color, (c) => {
    for (let i = 0; i < 420; i++) {
      c.fillStyle = i % 2 ? "rgba(30,14,8,0.16)" : "rgba(240,205,170,0.14)";
      c.fillRect(Math.random() * 256, Math.random() * 128, 1 + Math.random() * 3, 1 + Math.random() * 2);
    }
    for (let i = 0; i < holes; i++) {
      c.fillStyle = `rgba(${70 + Math.random() * 40},35,20,0.45)`;
      c.beginPath();
      c.ellipse(Math.random() * 256, Math.random() * 128, 1 + Math.random() * 4, 1 + Math.random() * 3, Math.random() * 3, 0, 7);
      c.fill();
    }
  });
  return new THREE.MeshStandardMaterial({ map, roughness: 0.95 });
}
