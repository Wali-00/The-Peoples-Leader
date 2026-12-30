import * as THREE from "three";
import { landHeight } from "../valopur/plan";

const STEP = 1.5;
/** From the bank over the river to the other side. */
const OVER = 33;
/** Beyond both ends of the bank it runs down to the usual water within so many metres. */
const RUNS = 30;
/** The usual height of the river, and where it stands at the other side when it is high. */
const [LOW, FAR] = [-1.27, -0.16];
/** So far below the top of the bank it stands. */
const BELOW = 0.27;

const ease = (a: number, b: number, v: number) => THREE.MathUtils.smoothstep((v - a) / (b - a), 0, 1);

/** The brown river after days of rain: at the bank of earth it stands higher than the land behind that. */
export class HighWater {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  private readonly high: Float32Array;
  private readonly ripples: THREE.CanvasTexture;
  private part = 1;
  private readonly middle: (z: number) => number;
  private readonly ends: [south: number, north: number];

  /** middle = where the bank is, tall = its height; it lies between south and north. */
  constructor(middle: (z: number) => number, tall: (z: number) => number, south: number, north: number) {
    this.middle = middle;
    this.ends = [south, north];
    const position: number[] = [];
    const uv: number[] = [];
    const index: number[] = [];
    const [first, last] = [south + RUNS, north - RUNS];
    const rows = Math.round((first - last) / STEP) + 1;
    const columns = Math.round(OVER / STEP) + 1;
    for (let k = 0; k < rows; k++) {
      const z = first - k * STEP;
      const x = this.shore(z);
      const inside = z <= south && z >= north;
      const beyond = inside ? 0 : z > south ? z - south : north - z;
      const top = inside ? tall(z) - BELOW : THREE.MathUtils.lerp(0.12 - BELOW, LOW, ease(0, RUNS * 0.9, beyond));
      for (let i = 0; i < columns; i++) {
        const away = i * STEP;
        const y = THREE.MathUtils.lerp(top, Math.min(top, FAR), ease(6, 22, away));
        position.push(x + away, y, z);
        uv.push((x + away) / 3.4, z / 3.4);
        if (k === 0 || i === 0) continue;
        const [a, b] = [(k - 1) * columns + i - 1, k * columns + i - 1];
        index.push(a, a + 1, b, b, a + 1, b + 1);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(index);
    g.computeVertexNormals();
    this.high = Float32Array.from(position);
    this.ripples = ripples();
    const material = new THREE.MeshStandardMaterial({
      color: "#8a7350",
      roughness: 0.2,
      normalMap: this.ripples,
      normalScale: new THREE.Vector2(0.26, 0.26),
    });
    this.mesh = new THREE.Mesh(g, material);
    this.mesh.renderOrder = 2;
    this.mesh.userData.wet = true;
    this.mesh.receiveShadow = true;
    this.mesh.visible = false;
  }

  /** Here the high water begins; beside the bank of earth the river has its own shore. */
  shore(z: number): number {
    const [south, north] = this.ends;
    if (z <= south && z >= north) return this.middle(z);
    const end = z > south ? south : north;
    let bank = 40;
    while (landHeight(bank, z) > -0.02 && bank < 110) bank += 0.25;
    return THREE.MathUtils.lerp(this.middle(end), bank, ease(0, 6, Math.abs(z - end)));
  }

  /** 1 = as high as the bank, 0 = as low as always. */
  set level(part: number) {
    if (Math.abs(part - this.part) < 0.002) return;
    this.part = part;
    const at = this.mesh.geometry.attributes.position;
    for (let i = 0; i < at.count; i++) at.setY(i, THREE.MathUtils.lerp(LOW, this.high[i * 3 + 1], part));
    at.needsUpdate = true;
  }

  update(dt: number): void {
    if (!this.mesh.visible) return;
    this.ripples.offset.y += dt * 0.16;
    this.ripples.offset.x += dt * 0.03;
  }
}

/** Small waves as a picture of their slopes; it fits together at its edges. */
function ripples(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const c = canvas.getContext("2d")!;
  const image = c.createImageData(size, size);
  const waves: [number, number, number, number][] = [
    [1, 3, 1, 0.4], [-2, 4, 0.8, 1.9], [3, 5, 0.6, 3.1], [-4, 7, 0.45, 0.8], [6, 9, 0.32, 5.2], [-7, 13, 0.24, 2.6], [11, 17, 0.17, 4.4], [-15, 21, 0.13, 1.1],
  ];
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      let [sx, sy] = [0, 0];
      for (const [kx, ky, strong, start] of waves) {
        const slope = Math.cos(((x * kx + y * ky) / size) * Math.PI * 2 + start + Math.sin((y / size) * Math.PI * 4 + kx) * 0.9) * strong;
        const long = Math.hypot(kx, ky);
        sx += (slope * kx) / long;
        sy += (slope * ky) / long;
      }
      const n = new THREE.Vector3(-sx * 0.3, -sy * 0.3, 1).normalize();
      const at = (y * size + x) * 4;
      image.data[at] = (n.x * 0.5 + 0.5) * 255;
      image.data[at + 1] = (n.y * 0.5 + 0.5) * 255;
      image.data[at + 2] = (n.z * 0.5 + 0.5) * 255;
      image.data[at + 3] = 255;
    }
  c.putImageData(image, 0, 0);
  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 4;
  return map;
}
