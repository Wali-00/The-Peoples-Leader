import * as THREE from "three";
import { freeMemory } from "../../engine/freeMemory";
import { Halos } from "../bazaar/Halos";
import type { Look } from "../bazaar/Kit";
import { clayStove } from "./clayStove";

/** The clay stove at the front of the class room; its floor is this high. */
export const STOVE = new THREE.Vector3(-25.05, 0.4, -50.95);
/** Water drips through the ceiling here, first in one place and then everywhere. */
const LEAKS: [x: number, z: number][] = [
  [-25.62, -52.55],
  [-25.6, -54.1],
  [-23.45, -52.75],
  [-27.95, -53.9],
  [-25.7, -55.6],
];
const CEILING = 3.42;
const FLOOR = 0.4;
/** Drops of each leak. */
const DROPS = 14;
/** The tin sheet that the wind tears off: where it lies, and how steep the roof is. */
const SHEET = { at: new THREE.Vector3(-21.75, 3.62, -54.6), slope: -0.32, wide: 0.86, long: 2.3 };

const RICE = "#d9a03a";
const TIN = "#b9bcbb";

const lathe = (points: [r: number, y: number][], parts = 30) =>
  new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), parts);

/** The class room in the night of the storm: a fire, খিচুড়ি for everybody, and a roof that does not hold. */
export class ShelterGround {
  readonly root = new THREE.Group();
  /** The plate that granny gives to Shanto. */
  readonly plate: THREE.Group;
  /** How many leaks there are: 0 = none, 1 = all; the first one comes at once. */
  leaking = 0;
  /** Seconds since the wind has got hold of the sheet; null = it still lies on the roof. */
  flying: number | null = null;
  private readonly plates: THREE.Group[];
  private readonly flames: THREE.Mesh[] = [];
  private readonly glow: THREE.Points;
  private readonly halos = new Halos();
  private readonly drops: THREE.InstancedMesh;
  private readonly rings: THREE.InstancedMesh;
  private readonly sheet: THREE.Mesh;
  private readonly hole: THREE.Mesh;
  private readonly steam: THREE.Points;
  private time = 0;
  private readonly matrix = new THREE.Matrix4();

  /** guests = where plates stand on the desks. */
  constructor(surfaces: Record<Look, THREE.Material>, guests: THREE.Vector3[]) {
    const stove = clayStove();
    stove.position.copy(STOVE);
    stove.rotation.y = Math.PI + 0.5;
    const rice = new THREE.MeshStandardMaterial({ color: RICE, roughness: 0.75 });
    // the pot is full: a heap of yellow rice up to the rim
    const heap = new THREE.Mesh(lathe([[0, 0.405], [0.07, 0.4], [0.13, 0.385], [0.151, 0.37]]), rice);
    heap.scale.setScalar(1);
    stove.add(heap);
    const fire = new THREE.MeshStandardMaterial({ color: "#200a02", emissive: "#ff8a30", emissiveIntensity: 5 });
    for (let i = 0; i < 5; i++) {
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.13, 7), fire);
      flame.position.set((i - 2) * 0.045, 0.09, 0.05 + (i % 2) * 0.05);
      this.flames.push(flame);
      stove.add(flame);
    }
    const point = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0.14, 0.12)]);
    const shine = this.halos.material(1.5, 0.45);
    shine.color.set("#ff9a48");
    this.glow = new THREE.Points(point, shine);
    this.glow.frustumCulled = false;
    stove.add(this.glow);

    const tin = new THREE.MeshStandardMaterial({ color: TIN, roughness: 0.38, metalness: 0.7, side: THREE.DoubleSide });
    this.plate = plateOf(tin, rice);
    this.plates = guests.map((at, i) => {
      const plate = plateOf(tin, rice);
      plate.position.copy(at);
      plate.rotation.y = i * 1.7;
      return plate;
    });

    const water = new THREE.MeshStandardMaterial({ color: "#b9cbd8", roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.75 });
    this.drops = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0065, 8, 6).scale(1, 2.6, 1), water, LEAKS.length * DROPS);
    this.rings = new THREE.InstancedMesh(new THREE.TorusGeometry(0.06, 0.0035, 5, 22).rotateX(Math.PI / 2), water, LEAKS.length);
    for (const mesh of [this.drops, this.rings]) mesh.frustumCulled = false;

    this.steam = steam(this.halos);
    this.steam.position.copy(STOVE).y += 0.42;

    this.sheet = new THREE.Mesh(corrugated(SHEET.wide, SHEET.long), surfaces.tin);
    this.sheet.castShadow = true;
    this.hole = new THREE.Mesh(new THREE.PlaneGeometry(SHEET.wide * 0.96, SHEET.long * 0.92).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#06070a" }));
    this.hole.position.copy(SHEET.at).y -= 0.03;
    this.hole.rotation.set(0, Math.PI / 2, 0);
    this.hole.rotateX(-SHEET.slope);
    this.root.add(stove, this.plate, ...this.plates, this.drops, this.rings, this.steam, this.sheet, this.hole);
    this.root.visible = false;
    this.root.userData.moves = true;
    this.update(0);
  }

  set here(on: boolean) {
    this.root.visible = on;
    this.leaking = 0;
    this.flying = null;
    this.update(0);
  }

  /** Somewhere below the first leak, where one looks up from. */
  get leak(): THREE.Vector3 {
    return new THREE.Vector3(LEAKS[0][0], CEILING, LEAKS[0][1]);
  }

  update(dt: number): void {
    this.time += dt;
    const { time, matrix } = this;
    this.flames.forEach((flame, i) => {
      flame.scale.y = 0.75 + 0.45 * Math.abs(Math.sin(time * (7 + i) + i * 2));
      flame.rotation.z = Math.sin(time * 5 + i * 1.7) * 0.16;
    });
    LEAKS.forEach(([x, z], i) => {
      const strong = THREE.MathUtils.clamp(this.leaking * LEAKS.length - i + (i === 0 && this.leaking > 0 ? 1 : 0), 0, 1);
      for (let k = 0; k < DROPS; k++) {
        // each drop falls quicker and quicker, then the next one follows
        const t = (time * (0.55 + 0.03 * i) + k / DROPS + i * 0.37) % 1;
        const fall = Math.min(1, t * t * 2.4);
        const on = strong > 0 && fall < 1 && k < 2 + strong * DROPS * this.leaking;
        const y = CEILING - fall * (CEILING - FLOOR);
        matrix.makeScale(on ? 1 : 0, on ? 1 + fall * 1.4 : 0, on ? 1 : 0);
        matrix.setPosition(x + Math.sin(k * 5.1) * 0.03 * this.leaking, y, z + Math.cos(k * 3.7) * 0.03 * this.leaking);
        this.drops.setMatrixAt(i * DROPS + k, matrix);
      }
      const spread = (time * 1.7 + i * 0.4) % 1;
      const wide = strong > 0 ? 0.3 + spread * 1.7 : 0;
      matrix.makeScale(wide, strong > 0 ? 1 - spread : 0, wide).setPosition(x, FLOOR + 0.012, z);
      this.rings.setMatrixAt(i, matrix);
    });
    this.drops.instanceMatrix.needsUpdate = this.rings.instanceMatrix.needsUpdate = true;
    const { position } = this.steam.geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      const t = (time * 0.35 + i / position.count) % 1;
      position.setXYZ(i, Math.sin(time * 0.9 + i * 2.1) * 0.06 * (0.4 + t), t * 0.55, Math.cos(time * 0.8 + i) * 0.05);
    }
    position.needsUpdate = true;
    this.fly(dt);
  }

  /** First one edge flaps, then the storm carries the sheet away over the roof. */
  private fly(dt: number): void {
    const { sheet, hole } = this;
    if (this.flying !== null) this.flying += dt;
    const t = this.flying ?? 0;
    hole.visible = this.flying !== null;
    sheet.position.copy(SHEET.at);
    sheet.rotation.set(0, Math.PI / 2, 0);
    sheet.rotateX(-SHEET.slope);
    const flaps = Math.min(1, t / 0.8);
    const gone = Math.max(0, t - 0.85) * 0.75;
    sheet.rotateX(-flaps * 0.32 * (0.6 + 0.4 * Math.sin(t * 26)) * Number(t > 0) - gone * 3.1);
    sheet.rotateZ(gone * 1.4);
    sheet.position.y += flaps * 0.22 + gone * 3.4 - gone * gone * 0.7;
    sheet.position.x -= gone * gone * 2.6;
    sheet.position.z += gone * 5.2;
    sheet.visible = t < 5;
  }

  dispose(): void {
    freeMemory(this.root);
    this.halos.dispose();
  }
}

/** A tin plate full of yellow rice; the origin is below its middle. */
function plateOf(tin: THREE.Material, rice: THREE.Material): THREE.Group {
  const group = new THREE.Group();
  const plate = new THREE.Mesh(lathe([[0, 0.002], [0.085, 0.002], [0.105, 0.016], [0.128, 0.021], [0.127, 0.0225], [0.103, 0.018], [0.084, 0.004], [0, 0.004]]), tin);
  const heap = new THREE.Mesh(lathe([[0, 0.043], [0.028, 0.039], [0.058, 0.025], [0.083, 0.006]], 22), rice);
  const { position } = heap.geometry.attributes;
  for (let i = 0; i < position.count; i++) position.setY(i, position.getY(i) + Math.sin(i * 12.9) * 0.0025);
  heap.geometry.computeVertexNormals();
  group.add(plate, heap);
  return group;
}

/** A sheet of corrugated iron, flat on the ground, its waves along z. */
function corrugated(wide: number, long: number): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(wide, long, 60, 6).rotateX(-Math.PI / 2);
  const { position } = g.attributes;
  for (let i = 0; i < position.count; i++) position.setY(i, Math.sin((position.getX(i) / 0.076) * Math.PI * 2) * 0.011);
  g.computeVertexNormals();
  // the material of the bazaar takes a tint from every corner
  g.setAttribute("color", new THREE.Float32BufferAttribute(new Float32Array(position.count * 3).fill(0.85), 3));
  return g;
}

/** Warm steam over the pot. */
function steam(halos: Halos): THREE.Points {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(9 * 3), 3));
  const look = halos.material(0.34, 0.07);
  look.color.set("#ffe6c8");
  const points = new THREE.Points(g, look);
  points.frustumCulled = false;
  return points;
}
