import * as THREE from "three";
import { freeMemory } from "../../engine/freeMemory";
import { Halos } from "../bazaar/Halos";
import { Kit, type Look } from "../bazaar/Kit";

const SHINE = "#ffe9bd";
/** The light falls on the ground between these distances, and so wide at its end. */
const POOL = { from: 1.1, to: 9.5, wide: 2.9 };
const SIDES = 18;
const ROWS = 14;

/**
 * টর্চ, an electric torch. Its light on the ground lies on the real land, so that one sees
 * where somebody looks at night. The origin is where a hand holds it; it shines along +z.
 */
export class Torch {
  readonly root = new THREE.Group();
  /** The light on the ground, in the coordinates of the village. */
  readonly pool: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly halos = new Halos();
  private readonly picture = softLight();

  constructor(surfaces: Record<Look, THREE.Material>) {
    const kit = new Kit();
    kit.bar("metal", [0, 0, -0.08], [0, 0, 0.07], 0.017, "#3c4348", 12);
    kit.bar("metal", [0, 0, 0.07], [0, 0, 0.115], 0.029, "#4b5358", 14);
    const lamp = new THREE.Mesh(new THREE.CircleGeometry(0.025, 16), new THREE.MeshBasicMaterial({ color: "#fff4d8" }));
    lamp.position.z = 0.1155;
    const point = new THREE.BufferGeometry();
    point.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0.13], 3));
    const material = this.halos.material(0.9, 0.55);
    material.color.set(SHINE);
    const halo = new THREE.Points(point, material);
    halo.frustumCulled = false;
    this.root.add(kit.build(surfaces), lamp, halo);

    const g = new THREE.PlaneGeometry(1, 1, SIDES, ROWS);
    this.pool = new THREE.Mesh(
      g,
      new THREE.MeshBasicMaterial({
        map: this.picture,
        color: SHINE,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
    );
    this.pool.frustumCulled = false;
    this.shown = false;
  }

  set shown(on: boolean) {
    this.root.visible = this.pool.visible = on;
  }

  get shown(): boolean {
    return this.root.visible;
  }

  /** It shines from this place on the ground in the direction `turned`. */
  light({ x, z }: THREE.Vector3, turned: number, ground: (x: number, z: number) => number): void {
    const at = this.pool.geometry.attributes.position;
    const [ax, az] = [Math.sin(turned), Math.cos(turned)];
    for (let k = 0; k <= ROWS; k++)
      for (let i = 0; i <= SIDES; i++) {
        const v = 1 - k / ROWS;
        const far = THREE.MathUtils.lerp(POOL.from, POOL.to, v);
        const aside = (0.5 - i / SIDES) * 2 * POOL.wide * (0.22 + 0.78 * v);
        const [px, pz] = [x + ax * far + az * aside, z + az * far - ax * aside];
        at.setXYZ(k * (SIDES + 1) + i, px, ground(px, pz) + 0.025, pz);
      }
    at.needsUpdate = true;
  }

  dispose(): void {
    freeMemory(this.root);
    freeMemory(this.pool);
    this.halos.dispose();
    this.picture.dispose();
  }
}

/** Bright near the torch, soft at the sides and at the far end. */
function softLight(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const pen = canvas.getContext("2d")!;
  const data = pen.createImageData(size, size);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const [u, v] = [(x / size) * 2 - 1, 1 - y / size];
      const aside = Math.max(0, 1 - u * u) ** 1.6;
      const along = Math.min(1, v * 5) * (1 - v) ** 0.8;
      const i = (y * size + x) * 4;
      data.data.set([255, 255, 255, 255 * aside * along], i);
    }
  pen.putImageData(data, 0, 0);
  return new THREE.CanvasTexture(canvas);
}
