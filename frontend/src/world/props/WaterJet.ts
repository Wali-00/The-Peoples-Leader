import * as THREE from "three";
import { seededRandom } from "../layout";

const [ALONG, ACROSS] = [14, 6];
const DROPS = 22;
/** From closed to open, in seconds; and until its puddle is as large as it gets. */
const OPENS = 0.5;
const SPREADS = 9;

/** Through a gap the water runs from so far behind it to so far before it. */
const [BEHIND, BEFORE] = [1.15, 1.9];

/** Brown water that shoots out of a bank of earth towards +Z, falls to the ground and makes a puddle there. */
export class WaterJet {
  readonly root = new THREE.Group();
  on = false;
  /** 1 = all of it, less = something is already in its way. */
  strong = 1;
  private readonly wide: number;
  private readonly half: number;
  private readonly stream: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  private readonly puddle: THREE.Mesh;
  private readonly drops: THREE.InstancedMesh;
  private readonly reach: number;
  private readonly high: number;
  private readonly tmp = new THREE.Matrix4();
  private open = 0;
  private force = 1;
  private wet = 0;
  private time = 0;

  /** wide = 1: a hole as large as a fist. More: a gap, so high the water stands behind it, and half its width. */
  constructor(wide: number, high = 0.4, half = 0) {
    this.wide = wide;
    this.half = half;
    this.reach = wide > 2 ? BEFORE : 0.85;
    this.high = high;
    const map = foam(half > 0);
    this.stream = new THREE.Mesh(
      half > 0 ? this.rush() : this.arc(),
      new THREE.MeshStandardMaterial({ color: "#ffffff", map, roughness: 0.1, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }),
    );
    this.stream.renderOrder = 4;
    this.puddle = new THREE.Mesh(
      blot(),
      new THREE.MeshStandardMaterial({
        color: "#8d7a5a", roughness: 0.07, transparent: true, opacity: 0.72, depthWrite: false,
        polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
      }),
    );
    this.puddle.renderOrder = 3;
    this.puddle.position.set(0, 0.02, this.reach + 0.15 * wide);
    this.puddle.receiveShadow = true;
    this.drops = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.009, 6, 5),
      new THREE.MeshStandardMaterial({ color: "#eef0ea", roughness: 0.05, transparent: true, opacity: 0.75 }),
      DROPS * (wide > 2 ? 3 : 1),
    );
    this.drops.frustumCulled = false;
    this.root.add(this.stream, this.puddle, this.drops);
    for (const part of [this.root, ...this.root.children]) part.userData.wet = true;
    this.root.visible = false;
  }

  /** From the hole in a bow down to the ground, round at its top. */
  private arc(): THREE.BufferGeometry {
    const position: number[] = [];
    const uv: number[] = [];
    const index: number[] = [];
    for (let i = 0; i <= ALONG; i++) {
      const t = i / ALONG;
      const half = (0.05 + 0.075 * t) * this.wide ** 1.15;
      for (let k = 0; k <= ACROSS; k++) {
        const s = (k / ACROSS) * 2 - 1;
        const round = Math.sqrt(1 - s * s * 0.96) * (this.wide > 2 ? 0.1 : 0.05);
        position.push(s * half, this.high * (1 - t * t) + round + 0.01, t * this.reach);
        uv.push(((s + 1) / 2) * Math.max(1, this.wide * 0.7), t * 1.6);
        if (i === 0 || k === 0) continue;
        const [a, b] = [(i - 1) * (ACROSS + 1) + k - 1, i * (ACROSS + 1) + k - 1];
        index.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(index);
    g.computeVertexNormals();
    return g;
  }

  /** Down through the gap and out over the meadow, broader and broader. */
  private rush(): THREE.BufferGeometry {
    const position: number[] = [];
    const uv: number[] = [];
    const index: number[] = [];
    const [along, across] = [26, 12];
    for (let i = 0; i <= along; i++) {
      const t = i / along;
      const z = -BEHIND + (BEHIND + BEFORE) * t;
      const open = this.half * (1 + 0.55 * THREE.MathUtils.smoothstep(z, 0.6, BEFORE));
      for (let k = 0; k <= across; k++) {
        const s = (k / across) * 2 - 1;
        const wave = 0.035 * Math.sin(s * 9 + t * 7) * Math.sin(t * Math.PI);
        const y = this.high * (1 - THREE.MathUtils.smoothstep(z, -0.75, BEFORE - 0.35 + 0.3 * s * s));
        position.push(s * open, y + wave * 1.4 + 0.015, z + 0.12 * Math.sin(s * 5) * t);
        uv.push(((s + 1) / 2) * 3, t * 2.6);
        if (i === 0 || k === 0) continue;
        const [a, b] = [(i - 1) * (across + 1) + k - 1, i * (across + 1) + k - 1];
        index.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(index);
    g.computeVertexNormals();
    return g;
  }

  /** Behind a black picture: nothing of it is left. */
  dry(): void {
    this.on = false;
    this.open = this.wet = 0;
    this.strong = this.force = 1;
    this.root.visible = false;
  }

  update(dt: number): void {
    this.time += dt;
    const { time, stream, puddle, drops, tmp, reach, wide } = this;
    this.open = THREE.MathUtils.clamp(this.open + (this.on ? dt : -dt) / OPENS, 0, 1);
    this.wet = THREE.MathUtils.clamp(this.wet + (this.on ? dt / SPREADS : -dt / 25), 0, 1);
    this.root.visible = this.open > 0 || this.wet > 0;
    if (!this.root.visible) return;
    stream.visible = drops.visible = this.open > 0;
    this.force = THREE.MathUtils.damp(this.force, this.strong, 5, dt);
    const far = this.open * this.force;
    if (this.half > 0) stream.scale.set(1, far, 1);
    else stream.scale.set(far, far, 0.25 + 0.75 * far);
    stream.material.map!.offset.y -= dt * 2.3;
    const size = (0.25 + 0.75 * Math.sqrt(this.wet)) * (wide > 2 ? 2.6 : 0.95);
    puddle.scale.set(size, 1, size * 1.15);
    for (let i = 0; i < drops.count; i++) {
      const t = (time * 1.9 + i * 0.618) % 1;
      const way = i * 2.399;
      const flies = (0.1 + 0.42 * ((i * 7) % 10) * 0.1) * t * (wide > 2 ? 2 : 1);
      const up = (0.5 + ((i * 3) % 5) * 0.14) * t * (1 - t) * (wide > 2 ? 2.2 : 1);
      const grow = 0.6 + ((i * 11) % 7) * 0.16;
      tmp.makeScale(grow, grow, grow);
      const x = Math.sin(way) * flies + (wide > 2 ? Math.sin(i * 5.1) * 0.6 : 0);
      tmp.setPosition(x, 0.02 + up, reach * (0.25 + 0.75 * far) + Math.cos(way) * flies);
      drops.setMatrixAt(i, tmp);
    }
    drops.instanceMatrix.needsUpdate = true;
  }
}

/** Streaks of water and foam that run along the picture; it repeats. */
function foam(thick: boolean): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 256;
  const c = canvas.getContext("2d")!;
  c.fillStyle = thick ? "rgba(122,102,72,0.97)" : "rgba(168,160,138,0.55)";
  c.fillRect(0, 0, 128, 256);
  const r = seededRandom(3);
  for (let i = 0; i < 90; i++) {
    const [x, y, long] = [r() * 128, r() * 256, 26 + r() * 90];
    c.strokeStyle = r() < 0.75 ? `rgba(255,254,248,${(0.2 + r() * 0.55) * (thick ? 0.6 : 1)})` : `rgba(96,84,62,${0.1 + r() * 0.2})`;
    c.lineWidth = 1 + r() * 4;
    for (const again of [0, -256]) {
      c.beginPath();
      c.moveTo(x, y + again);
      c.lineTo(x + (r() - 0.5) * 6, y + again + long);
      c.stroke();
    }
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  return map;
}

/** A flat patch with an uneven edge, one metre in radius. */
function blot(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  for (let i = 0; i <= 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    const far = 1 + 0.13 * Math.sin(a * 3 + 1) + 0.08 * Math.sin(a * 5 + 2.2) + 0.04 * Math.sin(a * 9);
    if (i === 0) shape.moveTo(Math.cos(a) * far, Math.sin(a) * far);
    else shape.lineTo(Math.cos(a) * far, Math.sin(a) * far);
  }
  return new THREE.ShapeGeometry(shape, 1).rotateX(-Math.PI / 2);
}
