import * as THREE from "three";

/** Drops of each leak. */
const DROPS = 14;

/** Where it drips; floor = there it falls on something higher than the floor of the room. */
type Leak = readonly [x: number, z: number, floor?: number];

/** Water drips through a roof in several places, and makes rings on the floor. */
export class Drips {
  readonly parts: THREE.InstancedMesh[];
  /** How many leaks there are: 0 = none, 1 = all; the first one comes at once. */
  strong = 0;
  private readonly drops: THREE.InstancedMesh;
  private readonly rings: THREE.InstancedMesh;
  private readonly leaks: readonly Leak[];
  private readonly high: (x: number, z: number) => number;
  private readonly floor: number;
  private readonly matrix = new THREE.Matrix4();
  private time = 0;

  /** high = where the drops come from. */
  constructor(leaks: readonly Leak[], high: (x: number, z: number) => number, floor: number) {
    this.leaks = leaks;
    this.high = high;
    this.floor = floor;
    const water = new THREE.MeshStandardMaterial({ color: "#b9cbd8", roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.75 });
    this.drops = new THREE.InstancedMesh(new THREE.SphereGeometry(0.008, 8, 6).scale(1, 2.6, 1), water, leaks.length * DROPS);
    this.rings = new THREE.InstancedMesh(new THREE.TorusGeometry(0.06, 0.0035, 5, 22).rotateX(Math.PI / 2), water, leaks.length);
    this.parts = [this.drops, this.rings];
    for (const mesh of this.parts) mesh.frustumCulled = false;
    this.update(0);
  }

  update(dt: number): void {
    this.time += dt;
    const { time, matrix, leaks, strong: all } = this;
    leaks.forEach(([x, z, floor = this.floor], i) => {
      const strong = THREE.MathUtils.clamp(all * leaks.length - i + (i === 0 && all > 0 ? 1 : 0), 0, 1);
      const top = this.high(x, z);
      for (let k = 0; k < DROPS; k++) {
        // each drop falls quicker and quicker, then the next one follows
        const t = (time * (0.55 + 0.03 * i) + ((k * 5) % DROPS) / DROPS + i * 0.37) % 1;
        const fall = Math.min(1, t * t * 2.4);
        const on = strong > 0 && fall < 1 && k < 2 + strong * DROPS * all;
        matrix.makeScale(on ? 1 : 0, on ? 1 + fall * 1.4 : 0, on ? 1 : 0);
        matrix.setPosition(x + Math.sin(k * 5.1) * 0.03 * all, top - fall * (top - floor), z + Math.cos(k * 3.7) * 0.03 * all);
        this.drops.setMatrixAt(i * DROPS + k, matrix);
      }
      const spread = (time * 1.7 + i * 0.4) % 1;
      const wide = strong > 0 ? 0.3 + spread * 1.7 : 0;
      matrix.makeScale(wide, strong > 0 ? 1 - spread : 0, wide).setPosition(x, floor + 0.012, z);
      this.rings.setMatrixAt(i, matrix);
    });
    this.drops.instanceMatrix.needsUpdate = this.rings.instanceMatrix.needsUpdate = true;
  }
}
