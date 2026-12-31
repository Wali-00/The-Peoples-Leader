import * as THREE from "three";
import { freeMemory } from "../../engine/freeMemory";

const SIZE = { long: 1.25, wide: 0.42 };

/** The red gamcha of Kalu, alone on the river. */
export class DriftingGamcha {
  readonly root: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>;
  private readonly flat: THREE.BufferAttribute;
  private time = 0;

  constructor() {
    const shape = new THREE.PlaneGeometry(SIZE.long, SIZE.wide, 30, 10).rotateX(-Math.PI / 2);
    this.flat = shape.attributes.position.clone() as THREE.BufferAttribute;
    this.root = new THREE.Mesh(
      shape,
      new THREE.MeshStandardMaterial({ map: checks(), side: THREE.DoubleSide, roughness: 0.55 }),
    );
    this.root.visible = false;
    this.root.frustumCulled = false;
  }

  /** It moves with the water; the ends hang a little deeper. high = the water at this place. */
  float(dt: number, at: THREE.Vector3): void {
    this.time += dt;
    const { flat, root, time } = this;
    const p = root.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const [x, z] = [flat.getX(i), flat.getZ(i)];
      const bend = Math.sin(x * 3.1 + 0.6) * 0.13;
      const wave = Math.sin(x * 6 - time * 1.7) * 0.022 + Math.sin(z * 9 + x * 4 + time * 1.2) * 0.012;
      p.setXYZ(i, x, 0.075 + wave - Math.abs(x) * 0.03, z + bend + Math.sin(time * 0.6 + x * 2) * 0.05);
    }
    p.needsUpdate = true;
    root.geometry.computeVertexNormals();
    root.position.copy(at);
    root.rotation.y = 0.5 + Math.sin(time * 0.21) * 0.25;
  }

  dispose(): void {
    freeMemory(this.root);
  }
}

/** Red and white checks, as they are woven. */
export function checks(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 172;
  const c = canvas.getContext("2d")!;
  c.fillStyle = "#e8ddd0";
  c.fillRect(0, 0, 512, 172);
  c.fillStyle = "rgba(176,24,20,0.72)";
  for (let x = 0; x < 512; x += 16) c.fillRect(x, 0, 9, 172);
  for (let y = 0; y < 172; y += 16) c.fillRect(0, y, 512, 9);
  c.fillStyle = "#9c1a16";
  for (const x of [22, 474]) c.fillRect(x, 0, 14, 172);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}
