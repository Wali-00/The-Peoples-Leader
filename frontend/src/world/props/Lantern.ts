import * as THREE from "three";
import { freeMemory } from "../../engine/freeMemory";
import { Kit, type Look, turned } from "../bazaar/Kit";
import { Halos } from "../bazaar/Halos";

const TIN = "#5d6a70";
const FLAME = "#ffb45c";
/** From the place where a hand holds it down to the ground under it. */
export const LANTERN_HIGH = 0.39;

/** হারিকেন, a storm lantern. The origin is the top of its wire handle: there a hand holds it. */
export class Lantern {
  readonly root = new THREE.Group();
  private readonly glass: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  private readonly flame: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  private readonly halo: THREE.Points;
  private readonly halos = new Halos();

  constructor(surfaces: Record<Look, THREE.Material>) {
    const kit = new Kit();
    kit.origin(0, -LANTERN_HIGH, 0);
    // the tank for the oil, the burner, and the cap with its chimney
    kit.add("metal", turned([[0, 0], [0.072, 0], [0.078, 0.012], [0.076, 0.04], [0.05, 0.055], [0.022, 0.06], [0.026, 0.078], [0, 0.08]], 20), { color: TIN });
    kit.add("metal", turned([[0.046, 0.208], [0.05, 0.215], [0.034, 0.232], [0.036, 0.25], [0.02, 0.262], [0, 0.264]], 18), { color: TIN });
    for (const s of [-1, 1]) {
      kit.tube("metal", [[s * 0.058, 0.04, 0], [s * 0.078, 0.09, 0], [s * 0.076, 0.18, 0], [s * 0.03, 0.245, 0]], 0.0065, TIN, 8, 16);
      kit.tube("metal", [[s * 0.072, 0.2, 0], [s * 0.066, 0.3, 0], [s * 0.04, 0.37, 0], [0, LANTERN_HIGH, 0]], 0.0022, "#8a8f92", 6, 16);
    }
    // two wires round the glass
    for (const y of [0.115, 0.17]) kit.add("metal", new THREE.TorusGeometry(0.058, 0.0016, 5, 28), { at: [0, y, 0], turn: [Math.PI / 2, 0, 0], color: "#8a8f92" });
    this.root.add(kit.build(surfaces));

    const glass = new THREE.MeshStandardMaterial({
      color: "#dfe8e6",
      transparent: true,
      opacity: 0.22,
      roughness: 0.08,
      emissive: FLAME,
      emissiveIntensity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const globe = (this.glass = new THREE.Mesh(
      turned([[0.03, 0.078], [0.052, 0.11], [0.056, 0.14], [0.05, 0.172], [0.036, 0.208]], 20, 16),
      glass,
    ));
    const flame = new THREE.MeshStandardMaterial({ color: "#2a1a10", emissive: FLAME, emissiveIntensity: 0 });
    const wick = (this.flame = new THREE.Mesh(turned([[0, 0.08], [0.009, 0.09], [0.012, 0.102], [0.006, 0.125], [0, 0.145]], 10, 10), flame));
    for (const mesh of [globe, wick]) mesh.position.y = -LANTERN_HIGH;
    const point = new THREE.BufferGeometry();
    point.setAttribute("position", new THREE.Float32BufferAttribute([0, 0.12 - LANTERN_HIGH, 0], 3));
    const shine = this.halos.material(1.25, 0.5);
    shine.color.set(FLAME);
    this.halo = new THREE.Points(point, shine);
    this.halo.frustumCulled = false;
    this.halo.visible = false;
    // after the water of a flood, which does not know of them
    this.halo.renderOrder = globe.renderOrder = 1;
    this.root.add(globe, wick, this.halo);
    this.root.traverse((o) => {
      o.castShadow = false;
    });
    this.root.visible = false;
  }

  set burning(on: boolean) {
    this.halo.visible = on;
    // the air of the village gives them materials of their own: always ask the mesh
    this.flame.material.emissiveIntensity = on ? 5 : 0;
    this.glass.material.emissiveIntensity = on ? 0.9 : 0;
  }

  /** It hangs straight down from this point; turned = the way its frame stands. */
  hang(at: THREE.Vector3, turned = 0): void {
    this.root.position.copy(at);
    this.root.rotation.set(0, turned, 0);
  }

  dispose(): void {
    freeMemory(this.root);
    this.halos.dispose();
  }
}
