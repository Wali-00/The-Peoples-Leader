import * as THREE from "three";
import { freeMemory } from "../../engine/freeMemory";
import { LANDSCAPE, REFLECTED } from "../layers";

/** The small lamp beside the lens: it shines on what is filmed. */
const LAMP = { color: "#dfe8ff", strong: 16, far: 16, wide: 0.55 };

/**
 * Mitu's small video camera on a strap round her neck. It looks along +Z, its screen stands
 * open on its left side (+X). The origin is the middle of the body.
 */
export class VideoCamera {
  readonly root = new THREE.Group();
  /** Both halves of the strap; they hang in the scene like the light. */
  readonly strap = new THREE.Group();
  readonly light = new THREE.SpotLight(LAMP.color, 0, LAMP.far, LAMP.wide, 0.8, 1.3);
  private readonly lamp = new THREE.MeshStandardMaterial({ color: "#d9dde4", emissive: "#e6eeff" });
  private readonly record = new THREE.MeshStandardMaterial({ color: "#3a0806", emissive: "#ff2418" });
  private readonly picture = new THREE.MeshStandardMaterial({ color: "#05070a", emissive: "#7f95b8" });
  private time = 0;
  private films = false;

  constructor() {
    const black = new THREE.MeshStandardMaterial({ color: "#17181b", roughness: 0.55 });
    const grey = new THREE.MeshStandardMaterial({ color: "#5b6068", roughness: 0.4, metalness: 0.5 });
    const glass = new THREE.MeshStandardMaterial({ color: "#0a0d16", roughness: 0.08, metalness: 0.2 });
    const add = (
      shape: THREE.BufferGeometry,
      material: THREE.Material,
      at: [number, number, number],
      to: THREE.Object3D = this.root,
    ) => {
      const mesh = new THREE.Mesh(shape, material);
      mesh.position.set(...at);
      mesh.castShadow = true;
      to.add(mesh);
      return mesh;
    };
    const round = (r: number, long: number) => new THREE.CylinderGeometry(r, r, long, 20).rotateX(Math.PI / 2);
    add(new THREE.BoxGeometry(0.052, 0.062, 0.115), black, [0, 0, -0.005]);
    add(new THREE.BoxGeometry(0.054, 0.012, 0.1), grey, [0, 0.026, -0.002]);
    add(round(0.029, 0.05), black, [0, -0.002, 0.07]);
    add(round(0.031, 0.012), grey, [0, -0.002, 0.092]);
    add(round(0.024, 0.004), glass, [0, -0.002, 0.0985]);
    add(new THREE.BoxGeometry(0.03, 0.014, 0.006), this.lamp, [0, 0.041, 0.05]);
    add(new THREE.BoxGeometry(0.036, 0.018, 0.03), black, [0, 0.04, 0.034]);
    add(new THREE.SphereGeometry(0.0032, 8, 8), this.record, [0.018, 0.02, 0.0535]);
    // the screen stands open to the side
    const flap = new THREE.Group();
    flap.position.set(0.028, 0, -0.03);
    flap.rotation.y = 0.25;
    add(new THREE.BoxGeometry(0.078, 0.052, 0.007), black, [0.042, 0, 0], flap);
    add(new THREE.PlaneGeometry(0.068, 0.042).rotateY(Math.PI), this.picture, [0.042, 0, -0.0042], flap);
    this.root.add(flap);
    const band = new THREE.BoxGeometry(0.011, 0.0022, 1).translate(0, 0, 0.5);
    for (let i = 0; i < 2; i++) add(band, black, [0, 0, 0], this.strap);
    this.strap.userData.moves = true;
    this.root.userData.moves = true;
    this.visible = false;
    for (const layer of [REFLECTED, LANDSCAPE]) this.light.layers.enable(layer);
    this.filming = false;
  }

  set visible(on: boolean) {
    this.root.visible = this.strap.visible = on;
  }

  get visible(): boolean {
    return this.root.visible;
  }

  set filming(on: boolean) {
    this.films = on;
    this.lamp.emissiveIntensity = on ? 5 : 0;
    this.picture.emissiveIntensity = on ? 0.9 : 0;
    if (!on) this.light.intensity = this.record.emissiveIntensity = 0;
  }

  get filming(): boolean {
    return this.films;
  }

  /** The strap goes to both sides of a neck. */
  wear(neck: THREE.Vector3[]): void {
    neck.forEach((end, i) => {
      const half = this.strap.children[i];
      this.root.localToWorld(half.position.set(i === 0 ? 0.027 : -0.027, 0.024, -0.04));
      half.lookAt(end);
      half.scale.z = half.position.distanceTo(end);
    });
  }

  /** After it was put where it belongs. */
  update(dt: number): void {
    if (!this.films) return;
    this.time += dt;
    this.record.emissiveIntensity = this.time % 1 < 0.6 ? 6 : 0;
    this.light.intensity = LAMP.strong;
    const { root, light } = this;
    root.updateMatrixWorld(true);
    root.localToWorld(light.position.set(0, 0.06, 0.1));
    root.localToWorld(light.target.position.set(0, 0.06, 3));
    light.target.updateMatrixWorld();
  }

  dispose(): void {
    freeMemory(this.root);
    freeMemory(this.strap);
  }
}
