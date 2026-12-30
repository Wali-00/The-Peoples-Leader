import * as THREE from "three";
import type { Obstacle } from "../../engine/Collision";
import { freeMemory } from "../../engine/freeMemory";
import { Kit, type Look } from "../bazaar/Kit";
import { HeldThing } from "./HeldSheet";

/** The ribbon hangs so high, in its middle a little lower. */
const HIGH = 1.02;
const SAGS = 0.05;
const BROAD = 0.075;

/** A red ribbon between two posts, before something new is opened. Its front is +Z. */
export class Ribbon implements Obstacle {
  readonly root = new THREE.Group();
  readonly place = this.root;
  readonly boxes: THREE.Box3[] = [];
  private readonly posts: THREE.Object3D[];
  private readonly halves: THREE.Mesh[];
  private readonly tmp = new THREE.Vector3();
  private half = 1;
  /** 0 = it is whole, 1 = both halves hang down. */
  private fallen = 0;
  private isCut = false;

  constructor(surfaces: Record<Look, THREE.Material>) {
    const cloth = new THREE.MeshStandardMaterial({ color: "#c21f2b", roughness: 0.5, side: THREE.DoubleSide });
    this.posts = [0, 1].map(() => {
      const kit = new Kit();
      kit.bar("shiny", [0, -0.3, 0], [0, 1.25, 0], 0.03, "#c8b070");
      // marigolds round its top
      for (let i = 0; i < 9; i++) {
        const a = i * 2.4;
        kit.add("paint", new THREE.IcosahedronGeometry(0.045, 1), {
          at: [Math.cos(a) * 0.05, 1.12 + i * 0.016, Math.sin(a) * 0.05],
          color: i % 2 ? "#e8941a" : "#f0b92a",
        });
      }
      return kit.build(surfaces);
    });
    this.halves = [0, 1].map(() => new THREE.Mesh(new THREE.PlaneGeometry(1, BROAD, 14, 1), cloth));
    this.root.add(...this.posts, ...this.halves);
    this.root.traverse((o) => {
      o.castShadow = o.receiveShadow = true;
    });
    this.root.userData.moves = true;
    this.root.visible = false;
  }

  /** It is stretched here, so wide. */
  stand([x, z, turned]: readonly [number, number, number], y: number, wide: number): void {
    this.half = wide / 2;
    this.isCut = false;
    this.fallen = 0;
    this.root.position.set(x, y, z);
    this.root.rotation.y = turned;
    this.posts.forEach((post, i) => post.position.set((i ? 1 : -1) * this.half, 0, 0));
    this.root.visible = true;
    this.hang();
    this.root.updateMatrixWorld(true);
  }

  hide(): void {
    this.root.visible = false;
  }

  /** The middle of the ribbon, where one cuts it. */
  get middle(): THREE.Vector3 {
    return this.root.localToWorld(new THREE.Vector3(0, HIGH - SAGS, 0));
  }

  cut(): void {
    this.isCut = true;
  }

  update(dt: number): void {
    if (!this.isCut || this.fallen >= 1) return;
    this.fallen = Math.min(1, this.fallen + dt / 0.55);
    this.hang();
  }

  pushOut(position: THREE.Vector3, radius: number): void {
    const { root, tmp, half } = this;
    if (!root.visible || this.isCut || position.distanceToSquared(root.position) > 40) return;
    const p = root.worldToLocal(tmp.copy(position));
    if (Math.abs(p.x) > half + 0.05 || Math.abs(p.z) >= radius) return;
    p.z = p.z < 0 ? -radius : radius;
    root.localToWorld(p);
    position.x = p.x;
    position.z = p.z;
  }

  /** Each half is a chain that swings from its post. */
  private hang(): void {
    const { half } = this;
    const down = 1 - (1 - this.fallen) ** 2;
    this.halves.forEach((mesh, i) => {
      const side = i ? 1 : -1;
      const at = mesh.geometry.attributes.position;
      const across = 15;
      let [x, y] = [side * (half - 0.03), HIGH];
      const step = (half - 0.03) / (across - 1);
      for (let k = 0; k < across; k++) {
        const part = k / (across - 1);
        const sag = SAGS * (1 - (1 - part) ** 2);
        // a cut half falls from its free end on, and lies against the post
        const [fx, fy] = [side * (half - 0.03 - 0.05 * Math.sin(part * 5)), HIGH - part * Math.min(HIGH - 0.06, half)];
        const px = x + (fx - x) * down;
        const py = y - sag + (fy - (y - sag)) * down;
        for (const row of [0, 1]) {
          const n = row * across + k;
          const turned = down * part * 1.2;
          at.setXYZ(n, px + (row ? -1 : 1) * Math.sin(turned) * (BROAD / 2), py + (row ? -1 : 1) * Math.cos(turned) * (BROAD / 2), down * 0.03 * Math.sin(part * 9));
        }
        x -= side * step;
      }
      at.needsUpdate = true;
      mesh.geometry.computeVertexNormals();
      mesh.geometry.computeBoundingSphere();
    });
  }

  dispose(): void {
    freeMemory(this.root);
  }
}

/** A pair of scissors, held at its rings; +X are the blades. */
export class Scissors extends HeldThing {
  constructor() {
    super(0.18);
    const steel = new THREE.MeshStandardMaterial({ color: "#c9ced2", metalness: 0.85, roughness: 0.28 });
    const red = new THREE.MeshStandardMaterial({ color: "#a3202a", roughness: 0.5 });
    for (const s of [-1, 1]) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.0025, 0.012), steel);
      blade.position.set(0.125, 0.004 + s * 0.0014, s * 0.008);
      blade.rotation.y = s * 0.14;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.0045, 8, 20), red);
      ring.position.set(0.045, 0.004, s * -0.02);
      ring.rotation.x = Math.PI / 2;
      this.root.add(blade, ring);
    }
    this.hide();
  }

  show(): void {
    this.root.visible = true;
  }

  get thick(): number {
    return 0.009;
  }
}
