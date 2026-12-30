import * as THREE from "three";
import type { Obstacle } from "../../engine/Collision";
import { freeMemory } from "../../engine/freeMemory";
import { seededRandom } from "../layout";
import { type Point, landHeight, smoothLine } from "../valopur/plan";
import { HighWater } from "./HighWater";
import { picture } from "./HeldSheet";
import { WaterJet } from "./WaterJet";
import { bagShape } from "./riceBags";

/** The top of the bank of earth along the river, from south to north. */
const LINE: Point[] = smoothLine(
  [[64.9, -96], [62.9, -100], [61.9, -104], [61.1, -108], [60.7, -112], [60, -116], [59.3, -120], [58.7, -124], [58, -128], [57.1, -132], [56, -137]],
  1,
);
const [SOUTH, NORTH] = [LINE[0][1], LINE[LINE.length - 1][1]];
/** Here the river breaks through: its middle, and half of its width. */
export const GAP = { z: -111.5, half: 0.95 };
/** From the top down to both sides: metres from the middle, and a part of the height. */
const SHAPE: [away: number, high: number][] = [
  [-1.45, -0.04], [-1.1, 0.3], [-0.72, 0.72], [-0.35, 0.96], [0, 1], [0.35, 0.95], [0.75, 0.68], [1.25, 0.2], [1.8, -0.5],
];
/** Nobody comes nearer to its middle from the village. */
const FOOT = 1.28;
/** The bags lie here in a heap. */
export const HEAP: Point = [53.6, -112.6];
const HEAP_ROOM = 1.05;
/** A bag of sand is smaller than one with rice. */
const SIZE = 0.8;

const ease = (a: number, b: number, v: number) => THREE.MathUtils.smoothstep((v - a) / (b - a), 0, 1);

/** Where the middle of the bank is, so far north. */
export function damX(z: number): number {
  const i = Math.max(1, LINE.findIndex(([, at]) => at <= z));
  const [[ax, az], [bx, bz]] = [LINE[i - 1], LINE[i]];
  return ax + ((z - az) / (bz - az)) * (bx - ax);
}

/** Its height there, in metres; at both ends it runs out. */
export const damHigh = (z: number): number => 0.12 + 0.7 * ease(SOUTH, SOUTH - 7, z) * ease(NORTH, NORTH + 7, z);

/** The place on the ground before the bank where somebody stands who works at it. */
export const beforeDam = (z: number, metres = 1.8): Point => [damX(z) - metres, z];

/** So many bags close one hole. */
export const PER_HOLE = 2;

/** One hole through which water comes. */
interface Hole {
  z: number;
  jet: WaterJet;
  /** So many bags lie before it. */
  bags: number;
}

/**
 * The bank of earth between the river and the northern hamlet. When the river rises, water comes
 * through it in several places, and bags of sand close the holes.
 */
export class RiverDam implements Obstacle {
  readonly root = new THREE.Group();
  readonly place = this.root;
  readonly boxes: THREE.Box3[] = [];
  private readonly holes: Hole[];
  private readonly water = new HighWater(damX, damHigh, SOUTH, NORTH);
  private readonly plug: THREE.Mesh;
  private readonly breach: WaterJet;
  private readonly heap: THREE.InstancedMesh;
  private readonly laid: THREE.InstancedMesh;
  private readonly wall: THREE.InstancedMesh;
  private readonly shape: THREE.BufferGeometry;
  private readonly sand: THREE.MeshStandardMaterial;
  /** The heap is there only while they work. */
  private works = false;
  /** 0 = the bank is whole at the gap, 1 = that piece of it is gone. */
  private broken = 0;
  private breaks = false;

  /** holes = where the water comes through, so far north. */
  constructor(holes: readonly number[]) {
    const earth = soil();
    this.plug = new THREE.Mesh(ridge(GAP.z + GAP.half, GAP.z - GAP.half), earth);
    this.root.add(
      new THREE.Mesh(ridge(SOUTH, GAP.z + GAP.half), earth),
      new THREE.Mesh(ridge(GAP.z - GAP.half, NORTH), earth),
      this.plug,
      this.water.mesh,
    );
    this.shape = bagShape().scale(SIZE, SIZE, SIZE * 1.1);
    this.sand = sacking();
    this.heap = this.bags(heapPlaces());
    this.laid = this.bags(holes.flatMap((z) => Array.from({ length: PER_HOLE }, (_, n) => this.bagAt(z, n))));
    this.wall = this.bags(wallPlaces());
    this.holes = holes.map((z) => {
      const jet = new WaterJet(1);
      const x = damX(z) - 0.74;
      jet.root.position.set(x, landHeight(x, z), z);
      jet.root.rotation.y = -Math.PI / 2;
      this.root.add(jet.root);
      return { z, jet, bags: 0 };
    });
    this.breach = new WaterJet(5, damHigh(GAP.z) - 0.27, GAP.half + 0.3);
    this.breach.root.position.set(damX(GAP.z) - 0.1, 0, GAP.z);
    this.breach.root.rotation.y = -Math.PI / 2;
    this.root.add(this.breach.root);
    this.root.traverse((o) => {
      if (!o.userData.wet) o.castShadow = o.receiveShadow = true;
    });
    this.root.userData.moves = true;
    this.root.visible = false;
  }

  // ---- what the mission says ----

  /** At the beginning of the work: no hole is open, and none is closed. rises = the river is high. */
  ready(rises: boolean): void {
    this.works = rises;
    this.heap.visible = rises;
    this.water.mesh.visible = rises;
    for (const hole of this.holes) {
      hole.jet.dry();
      hole.bags = 0;
    }
    this.breach.dry();
    this.showLaid();
    this.burst(false);
    this.plug.visible = true;
    this.wall.visible = false;
  }

  /** After that day: the bags have stayed where they are. */
  held(): void {
    this.ready(false);
    for (const hole of this.holes) hole.bags = PER_HOLE;
    this.patched();
  }

  /** Water comes through this hole. */
  open(i: number): void {
    this.holes[i].jet.on = true;
  }

  /** One more bag lies before this hole; the last one closes it. */
  lay(i: number): void {
    const hole = this.holes[i];
    hole.bags = Math.min(PER_HOLE, hole.bags + 1);
    hole.jet.strong = 0.6;
    if (hole.bags === PER_HOLE) hole.jet.on = false;
    this.showLaid();
  }

  /** So many bags are there already. */
  bagsAt(i: number): number {
    return this.holes[i].bags;
  }

  /** The place of the next bag before this hole. */
  gapAt(i: number): THREE.Vector3 {
    const { z, bags } = this.holes[i];
    return new THREE.Vector3().setFromMatrixPosition(this.bagAt(z, Math.min(bags, PER_HOLE - 1)));
  }

  private showLaid(): void {
    const places = this.holes.flatMap(({ z, bags }) => Array.from({ length: bags }, (_, n) => this.bagAt(z, n)));
    places.forEach((m, k) => this.laid.setMatrixAt(k, m));
    this.laid.count = places.length;
    this.laid.instanceMatrix.needsUpdate = true;
  }

  /** The river breaks through the bank. */
  burst(on: boolean): void {
    this.breaks = this.breach.on = on;
    this.broken = 0;
    this.sink();
  }

  /** Somebody stands in the gap and holds the water back with his body. */
  braced(): void {
    this.breach.strong = 0.72;
  }

  /** The gap is closed with a wall of bags. */
  patched(): void {
    this.breaks = false;
    this.breach.dry();
    this.plug.visible = false;
    this.wall.visible = true;
    this.showLaid();
  }

  /** The river goes down: 1 = as high as the bank, 0 = as always. */
  set level(part: number) {
    this.water.level = part;
  }

  update(dt: number): void {
    if (!this.root.visible) return;
    this.water.update(dt);
    for (const { jet } of this.holes) jet.update(dt);
    this.breach.update(dt);
    if (this.breaks && this.broken < 1) {
      this.broken = Math.min(1, this.broken + dt / 0.5);
      this.sink();
    }
  }

  private sink(): void {
    this.plug.position.y = -0.9 * this.broken ** 2;
  }

  /** A bag that somebody can carry. */
  sack(): THREE.Mesh {
    const middle = this.shape.clone().translate(0, (-0.7 * SIZE) / 2, 0);
    const mesh = new THREE.Mesh(middle, this.sand);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.userData.moves = true;
    mesh.visible = false;
    return mesh;
  }

  // ---- walls ----

  pushOut(position: THREE.Vector3, radius: number): void {
    if (!this.root.visible || position.x < 50 || position.x > 72) return;
    if (this.works) {
      const [dx, dz] = [position.x - HEAP[0], position.z - HEAP[1]];
      const far = Math.hypot(dx, dz);
      const room = HEAP_ROOM + radius;
      if (far < room && far > 1e-4) {
        position.x += (dx / far) * (room - far);
        position.z += (dz / far) * (room - far);
      }
    }
    if (this.water.mesh.visible && (position.z > SOUTH || position.z < NORTH)) {
      if (position.z < SOUTH + 28 && position.z > NORTH - 28) position.x = Math.min(position.x, this.water.shore(position.z) - radius);
      return;
    }
    if (position.z > SOUTH - 2 || position.z < NORTH + 2) return;
    const off = position.x - damX(position.z);
    const room = FOOT + radius;
    if (Math.abs(off) < room) position.x += (off < 0 ? -room : room) - off;
  }

  // ---- how it is made ----

  /** The bags before a hole lie along the bank, one upon the other. */
  private bagAt(z: number, n: number): THREE.Matrix4 {
    const x = damX(z) - 1.3 + n * 0.3;
    const at = new THREE.Vector3(x, landHeight(x, z) + 0.03 + n * 0.25, z + n * 0.08);
    return lying(at, Math.sin(z * 2.7 + n) * 0.14 + 0.12);
  }

  private bags(places: THREE.Matrix4[]): THREE.InstancedMesh {
    const mesh = new THREE.InstancedMesh(this.shape, this.sand, places.length);
    places.forEach((m, i) => mesh.setMatrixAt(i, m));
    mesh.frustumCulled = false;
    this.root.add(mesh);
    return mesh;
  }

  dispose(): void {
    freeMemory(this.root);
  }
}

/** The matrix of a bag that lies with its middle there; turned = 0: it lies from north to south. */
function lying(at: THREE.Vector3, turned: number): THREE.Matrix4 {
  const turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), turned);
  const along = new THREE.Vector3(0, 0, (0.7 * SIZE) / 2).applyQuaternion(turn);
  const place = at.clone().add(along);
  place.y += 0.085;
  const back = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
  return new THREE.Matrix4().compose(place, turn.multiply(back), new THREE.Vector3(1.04, 1, 0.84));
}

/** Three layers in a heap, crosswise. */
function heapPlaces(): THREE.Matrix4[] {
  const out: THREE.Matrix4[] = [];
  const r = seededRandom(5);
  const rows = [[4, 2], [3, 2], [3, 1], [2, 1]];
  rows.forEach(([wide, deep], layer) => {
    for (let i = 0; i < wide; i++)
      for (let k = 0; k < deep; k++) {
        const x = HEAP[0] + (i - (wide - 1) / 2) * 0.4 + (r() - 0.5) * 0.05;
        const z = HEAP[1] + (k - (deep - 1) / 2) * 0.58 + (r() - 0.5) * 0.06;
        out.push(lying(new THREE.Vector3(x, layer * 0.165, z), (r() - 0.5) * 0.3));
      }
  });
  return out;
}

/** The wall that closes the gap: layers of three, each a little shorter to the river. */
function wallPlaces(): THREE.Matrix4[] {
  const out: THREE.Matrix4[] = [];
  const r = seededRandom(11);
  for (let layer = 0; layer < 5; layer++)
    for (let row = 0; row < (layer < 3 ? 2 : 1); row++)
      for (let k = 0; k < 5; k++) {
        const z = GAP.z + (k - 2) * 0.48 + (layer % 2 ? 0.14 : -0.06);
        const x = damX(GAP.z) - 0.5 + row * 0.42 + layer * 0.07 + (r() - 0.5) * 0.05;
        out.push(lying(new THREE.Vector3(x, layer * 0.165 - 0.02, z), (r() - 0.5) * 0.18));
      }
  return out;
}

/** A piece of the bank from here to there. */
function ridge(from: number, to: number): THREE.BufferGeometry {
  const position: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  const count = Math.max(2, Math.ceil((from - to) / 0.5));
  const n = SHAPE.length;
  for (let i = 0; i <= count; i++) {
    const z = from + ((to - from) * i) / count;
    const middle = damX(z);
    const high = damHigh(z);
    SHAPE.forEach(([away, part], k) => {
      const rough = Math.sin(z * 2.1 + k * 1.7) * 0.035 + Math.sin(z * 5.3 - k * 2.3) * 0.02;
      const x = middle + away * (1 + rough);
      const land = away < 0 ? landHeight(x, z) : Math.min(0, landHeight(middle, z));
      position.push(x, land + part * high + (part > 0.1 ? rough : 0), z);
      uv.push(k / 3.2, z / 1.9);
    });
    if (i === 0) continue;
    for (let k = 0; k < n - 1; k++) {
      const [a, b] = [(i - 1) * n + k, i * n + k];
      index.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** Wet earth with clods, small stones and a little grass. */
function soil(): THREE.MeshStandardMaterial {
  const r = seededRandom(23);
  const map = picture(512, 512, "#7b5c3c", (c) => {
    for (let i = 0; i < 2600; i++) {
      const size = 2 + r() ** 3 * 22;
      const dark = r() < 0.55;
      c.fillStyle = dark ? `rgba(58,40,24,${0.08 + r() * 0.16})` : `rgba(168,134,94,${0.06 + r() * 0.14})`;
      c.beginPath();
      c.ellipse(r() * 512, r() * 512, size, size * (0.4 + r() * 0.5), r() * 3, 0, 7);
      c.fill();
    }
    for (let i = 0; i < 260; i++) {
      c.strokeStyle = `rgba(${70 + r() * 40},${96 + r() * 40},44,0.55)`;
      c.lineWidth = 1.4;
      const [x, y] = [r() * 512, r() * 512];
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + (r() - 0.5) * 16, y - 6 - r() * 12);
      c.stroke();
    }
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  return new THREE.MeshStandardMaterial({ map, bumpMap: map, bumpScale: 3, roughness: 0.9 });
}

/** Coarse jute, darker where it is wet. */
function sacking(): THREE.MeshStandardMaterial {
  const map = picture(256, 384, "#b39a6d", (c) => {
    for (let x = 0; x < 256; x += 4) {
      c.fillStyle = x % 8 ? "rgba(70,50,25,0.16)" : "rgba(255,240,205,0.12)";
      c.fillRect(x, 0, 2, 384);
    }
    for (let y = 0; y < 384; y += 4) {
      c.fillStyle = y % 8 ? "rgba(70,50,25,0.18)" : "rgba(255,240,205,0.1)";
      c.fillRect(0, y, 256, 2);
    }
    const wet = c.createLinearGradient(0, 0, 0, 384);
    wet.addColorStop(0, "rgba(60,42,24,0)");
    wet.addColorStop(1, "rgba(60,42,24,0.45)");
    c.fillStyle = wet;
    c.fillRect(0, 0, 256, 384);
    c.strokeStyle = "#6d5836";
    c.lineWidth = 3;
    c.setLineDash([9, 6]);
    c.strokeRect(-10, 14, 276, 356);
  });
  return new THREE.MeshStandardMaterial({ map, roughness: 0.92 });
}
