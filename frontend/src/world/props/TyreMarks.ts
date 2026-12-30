import * as THREE from "three";
import { freeMemory } from "../../engine/freeMemory";
import { type Point, smoothLine } from "../valopur/plan";

/** The three wheels of a van: so far beside the middle, and so wide is a tyre. */
const WHEELS = [-0.46, 0, 0.46];
const WIDE = 0.045;

/** What the wheels of a van have pressed into the soft earth. */
export class TyreMarks {
  readonly root: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;

  constructor(way: Point[], ground: (x: number, z: number) => number) {
    const line = smoothLine(way, 0.15);
    const at: number[] = [];
    const uv: number[] = [];
    const index: number[] = [];
    for (const wheel of WHEELS)
      line.forEach(([x, z], i) => {
        const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]];
        const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        const [rx, rz] = [(b[1] - a[1]) / long, -(b[0] - a[0]) / long];
        const n = at.length / 3;
        for (const s of [-1, 1]) {
          const off = wheel + (s * WIDE) / 2;
          const [px, pz] = [x + rx * off, z + rz * off];
          at.push(px, ground(px, pz) + 0.013, pz);
          uv.push((s + 1) / 2, i * 0.15 * 8);
        }
        if (i + 1 < line.length) index.push(n, n + 2, n + 1, n + 1, n + 2, n + 3);
      });
    const shape = new THREE.BufferGeometry();
    shape.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
    shape.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    shape.setAttribute("normal", new THREE.Float32BufferAttribute(at.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    shape.setIndex(index);
    this.root = new THREE.Mesh(
      shape,
      new THREE.MeshStandardMaterial({
        map: tread(),
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        roughness: 0.9,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -4,
      }),
    );
    this.root.receiveShadow = true;
    this.root.renderOrder = 2;
    this.root.visible = false;
  }

  dispose(): void {
    freeMemory(this.root);
  }
}

/** The pattern of a tyre. */
function tread(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 32;
  const c = canvas.getContext("2d")!;
  c.fillStyle = "rgba(34,22,12,0.6)";
  c.fillRect(2, 0, 28, 32);
  c.fillStyle = "rgba(24,14,8,0.85)";
  for (const y of [2, 18]) for (const x of [4, 18]) c.fillRect(x, y + (x > 9 ? 6 : 0), 10, 8);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  return map;
}
