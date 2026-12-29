import * as THREE from "three";
import { freeMemory } from "../../engine/freeMemory";
import { Kit, type Look } from "../bazaar/Kit";

/** The pictures of the video lie in rows in one file: how many across and down. */
const SHEET = { across: 4, down: 2 };
/** Pictures per second: Mitu's camera is old. */
const RATE = 5;
const STAND = 0.82;
const SCREEN = { wide: 0.6, high: 0.45 };

/** An old television on a small table, on the day when everybody sees Mitu's video. It looks along +Z. */
export class Television {
  readonly root = new THREE.Group();
  /** The middle of the screen above the ground. */
  static readonly SCREEN_HIGH = STAND + 0.34;
  private readonly map: THREE.Texture;
  private readonly screen: THREE.MeshStandardMaterial;
  private time = 0;
  private plays = false;

  static async build(surfaces: Record<Look, THREE.Material>): Promise<Television> {
    const map = await new THREE.TextureLoader().loadAsync("/textures/valopur/babu-video.webp");
    return new Television(surfaces, map);
  }

  private constructor(surfaces: Record<Look, THREE.Material>, map: THREE.Texture) {
    this.map = map;
    map.colorSpace = THREE.SRGBColorSpace;
    map.repeat.set(1 / SHEET.across, 1 / SHEET.down);
    const kit = new Kit();
    // the table
    kit.box("wood", [0.92, 0.035, 0.6], [0, STAND - 0.018, 0], "#7d5a36");
    for (const s of [-1, 1])
      for (const t of [-1, 1]) kit.box("wood", [0.05, STAND - 0.03, 0.05], [s * 0.4, (STAND - 0.03) / 2, t * 0.24], "#6a4a2a");
    // the set: a box of wood, a grey front, and a narrower back
    kit.box("wood", [0.84, 0.6, 0.34], [0, STAND + 0.33, -0.02], "#5a3b22");
    kit.box("paint", [0.52, 0.4, 0.16], [0, STAND + 0.32, -0.25], "#1d1c1b");
    kit.box("paint", [0.8, 0.56, 0.02], [0, STAND + 0.33, 0.155], "#23211f");
    kit.box("paint", [0.12, 0.5, 0.012], [0.34, STAND + 0.33, 0.17], "#4a4744");
    for (const y of [0.5, 0.38]) kit.bar("metal", [0.34, STAND + y, 0.17], [0.34, STAND + y, 0.2], 0.026, "#b9b4a8", 16);
    for (let i = 0; i < 6; i++) kit.box("paint", [0.085, 0.006, 0.006], [0.34, STAND + 0.12 + i * 0.024, 0.178], "#191817");
    for (const s of [-1, 1]) kit.box("paint", [0.05, 0.05, 0.2], [s * 0.32, STAND + 0.01, 0], "#1d1c1b");
    // two rods on its top
    for (const s of [-1, 1]) kit.bar("metal", [0, STAND + 0.63, -0.05], [s * 0.3, STAND + 1.06, -0.12], 0.004, "#c4c6c8", 8);
    this.root.add(kit.build(surfaces));

    const glass = new THREE.PlaneGeometry(SCREEN.wide, SCREEN.high, 12, 9);
    const { position } = glass.attributes;
    for (let i = 0; i < position.count; i++) {
      const [u, v] = [(position.getX(i) / SCREEN.wide) * 2, (position.getY(i) / SCREEN.high) * 2];
      position.setZ(i, 0.022 * (1 - u * u * 0.5 - v * v * 0.5));
    }
    glass.computeVertexNormals();
    this.screen = new THREE.MeshStandardMaterial({ color: "#0b0f10", roughness: 0.16, emissive: "#ffffff", emissiveMap: map, emissiveIntensity: 0 });
    const front = new THREE.Mesh(glass, this.screen);
    front.position.set(-0.07, STAND + 0.33, 0.166);
    this.root.add(front);
    this.root.traverse((o) => (o.castShadow = o.receiveShadow = true));
    this.root.userData.moves = true;
    this.root.visible = false;
  }

  /** The video runs. */
  set on(on: boolean) {
    this.plays = on;
    this.time = 0;
    this.screen.emissiveIntensity = on ? 1.05 : 0;
  }

  update(dt: number): void {
    if (!this.plays) return;
    this.time += dt;
    const { across, down } = SHEET;
    const all = across * down;
    // forwards, then a moment on the last picture: there one sees his face
    const i = Math.min(all - 1, Math.floor(this.time * RATE) % (all + 9));
    this.map.offset.set((i % across) / across, 1 - (Math.floor(i / across) + 1) / down);
    // the old tube flickers a little
    this.screen.emissiveIntensity = 1.05 + Math.sin(this.time * 47) * 0.03;
  }

  dispose(): void {
    freeMemory(this.root);
  }
}
