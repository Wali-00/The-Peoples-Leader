import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { wind } from "./Foliage";
import { noise, seededRandom } from "./layout";

/** What the ground is like at a point; every part from 0 to 1. */
export interface GroundKind {
  height: number;
  /** Bare earth where stones lie. */
  earth: number;
  /** Grass where flowers grow. */
  grass: number;
  /** Trees above, whose leaves fall here. */
  leaves: number;
}

/** null = nothing lies here: a floor, a road, water. */
export type GroundRule = (x: number, z: number) => GroundKind | null;

/** One sort of small things. They are drawn all together, with one call. */
interface Sort {
  shape: THREE.BufferGeometry;
  /** How many places every square has for them. */
  places: number;
  /** Moves in the wind. */
  sways?: boolean;
  /** Size, or 0 where none belongs. luck = 0..1, different for every place. */
  size(ground: GroundKind, x: number, z: number, luck: number): number;
  colour(to: THREE.Color, luck: number, x: number, z: number): void;
  /** Lies flat, turned in any way. */
  tumbled?: boolean;
}

/** Side of one square, in metres. */
const CELL = 6;

const PETALS = ["#fbf7ea", "#f4cf35", "#b78be0", "#f59ab4"].map((c) => new THREE.Color(c));
const DRY = ["#8a5a2a", "#b98a3c", "#6d4a26", "#8f8a3a"].map((c) => new THREE.Color(c));
const STONES = ["#8d867b", "#6f675c", "#a89c88", "#9a5540"].map((c) => new THREE.Color(c));

const SORTS: Sort[] = [
  {
    shape: stone(),
    places: 90,
    tumbled: true,
    size: ({ earth }, x, z, luck) =>
      luck < earth * (0.3 + noise(x * 0.3, z * 0.3) * 0.7) ? 0.012 + (luck * 7.3 % 1) ** 4 * 0.045 : 0,
    colour: (to, luck) => to.copy(STONES[Math.floor(luck * 97) % 4]).multiplyScalar(0.75 + (luck * 31 % 1) * 0.4),
  },
  {
    shape: leaf(),
    places: 130,
    size: ({ leaves }, x, z, luck) =>
      luck < leaves * (0.35 + noise(x * 0.5 + 9, z * 0.5) * 0.8) ? 0.08 + (luck * 13.7 % 1) * 0.07 : 0,
    colour: (to, luck) => to.copy(DRY[Math.floor(luck * 89) % 4]).multiplyScalar(0.8 + (luck * 23 % 1) * 0.5),
  },
  {
    shape: flower(),
    places: 80,
    sways: true,
    size: ({ grass }, x, z, luck) => {
      const patch = noise(x * 0.17 + 31, z * 0.17);
      return grass > 0.7 && luck < (patch - 0.5) * 2.6 ? 0.2 + (luck * 11.3 % 1) * 0.16 : 0;
    },
    // flowers of one colour stand together
    colour: (to, luck, x, z) =>
      to.copy(PETALS[Math.floor(noise(x * 0.09, z * 0.09 + 17) * 11.9 + (luck * 7 % 1) * 0.6) % 4]),
  },
];

/**
 * Stones, fallen leaves and wild flowers round the eye. Nobody placed them: a rule says
 * what the ground is like, and the same rule and the same chance always give the same
 * things at the same place. Only what is near exists; as the eye moves on, the squares
 * behind it are laid out again in front of it.
 */
export class Litter {
  readonly root = new THREE.Group();
  private readonly rule: GroundRule;
  private readonly reach = { value: 0 };
  private readonly sorts: { sort: Sort; material: THREE.Material; mesh?: THREE.InstancedMesh }[];
  /** Which square of the world each part of the lists holds now. */
  private slots: string[] = [];
  private readonly chance: number[];

  constructor(rule: GroundRule) {
    this.rule = rule;
    this.sorts = SORTS.map((sort) => ({ sort, material: smallMaterial(this.reach, sort.sways === true) }));
    const r = seededRandom(303);
    this.chance = Array.from({ length: 997 }, r);
  }

  /** reach = metres round the eye; 0 = none. */
  setReach(reach: number): void {
    this.reach.value = reach;
    const side = reach > 0 ? Math.ceil((reach * 2) / CELL) + 1 : 0;
    this.slots = new Array<string>(side * side).fill("");
    for (const one of this.sorts) {
      one.mesh?.removeFromParent();
      one.mesh?.dispose();
      one.mesh = undefined;
      if (reach === 0) continue;
      const count = this.slots.length * one.sort.places;
      const mesh = new THREE.InstancedMesh(one.sort.shape, one.material, count);
      mesh.instanceMatrix.array.fill(0);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.setColorAt(0, new THREE.Color());
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      this.root.add(mesh);
      one.mesh = mesh;
    }
  }

  /** most = squares that may be laid out now. */
  update(eye: THREE.Vector3, most = 1): void {
    const reach = this.reach.value;
    if (reach === 0) return;
    const wanted = new Map<string, [i: number, k: number, away: number]>();
    const from = (v: number) => Math.floor((v - reach) / CELL);
    const to = (v: number) => Math.floor((v + reach) / CELL);
    for (let i = from(eye.x); i <= to(eye.x); i++)
      for (let k = from(eye.z); k <= to(eye.z); k++) {
        const x = Math.max(Math.abs((i + 0.5) * CELL - eye.x) - CELL / 2, 0);
        const z = Math.max(Math.abs((k + 0.5) * CELL - eye.z) - CELL / 2, 0);
        const away = Math.hypot(x, z);
        if (away < reach) wanted.set(`${i},${k}`, [i, k, away]);
      }
    const idle: number[] = [];
    this.slots.forEach((name, slot) => {
      if (!wanted.delete(name)) idle.push(slot);
    });
    const bare = [...wanted].sort((a, b) => a[1][2] - b[1][2]).slice(0, most);
    for (const [name, [i, k]] of bare) {
      const slot = idle.pop();
      if (slot === undefined) break;
      this.slots[slot] = name;
      this.lay(slot, i, k);
    }
  }

  private lay(slot: number, i: number, k: number): void {
    // the same square always gets the same chances
    let next = Math.abs(i * 7919 + k * 104729);
    const luck = () => this.chance[next++ % this.chance.length];
    const m = new THREE.Matrix4();
    const turn = new THREE.Quaternion();
    const euler = new THREE.Euler();
    const at = new THREE.Vector3();
    const scale = new THREE.Vector3();
    const colour = new THREE.Color();
    for (const { sort, mesh } of this.sorts) {
      if (!mesh) continue;
      const { places } = sort;
      const matrices = mesh.instanceMatrix;
      const colours = mesh.instanceColor!;
      const start = slot * places;
      (matrices.array as Float32Array).fill(0, start * 16, (start + places) * 16);
      for (let n = 0; n < places; n++) {
        const x = (i + luck()) * CELL;
        const z = (k + luck()) * CELL;
        const own = luck();
        const ground = this.rule(x, z);
        const size = ground ? sort.size(ground, x, z, own) : 0;
        if (!ground || size === 0) continue;
        const tilt = sort.tumbled ? 6.28 : 0.35;
        euler.set((own * 17 % 1) * tilt, luck() * 6.28, (own * 41 % 1) * tilt);
        // a stone lies half in the earth
        at.set(x, ground.height + (sort.sways ? -0.01 : sort.tumbled ? size * 0.2 : 0.02 + own * 0.02), z);
        m.compose(at, turn.setFromEuler(euler), scale.setScalar(size));
        m.toArray(matrices.array, (start + n) * 16);
        sort.colour(colour, own, x, z);
        colour.toArray(colours.array, (start + n) * 3);
      }
      matrices.addUpdateRange(start * 16, places * 16);
      colours.addUpdateRange(start * 3, places * 3);
      matrices.needsUpdate = colours.needsUpdate = true;
    }
  }

  dispose(): void {
    for (const { mesh, material } of this.sorts) {
      mesh?.dispose();
      material.dispose();
    }
  }
}

/** A lump with uneven sides, about 2 wide. */
function stone(): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(1, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const k = 0.8 + 0.3 * Math.sin(x * 3.1 + y * 4.7 + z * 2.3);
    p.setXYZ(i, x * k * 1.15, y * k * 0.7, z * k);
  }
  g.computeVertexNormals();
  return paint(g, () => 1);
}

/** A dry leaf that has curled up a little; 1 long. */
function leaf(): THREE.BufferGeometry {
  const outline: [number, number][] = [[0, 0], [0.2, 0.17], [0.5, 0.24], [0.8, 0.13], [1, 0]];
  const position: number[] = [];
  const point = ([l, w]: [number, number], side: number) =>
    position.push(l - 0.5, 0.22 * w + 0.3 * (l - 0.5) ** 2, w * side);
  for (const side of [-1, 1])
    for (let i = 0; i < outline.length - 1; i++) {
      const [a, b] = [outline[i], outline[i + 1]];
      point([a[0], 0], 1);
      point(a, side);
      point(b, side);
      point([a[0], 0], 1);
      point(b, side);
      point([b[0], 0], 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  g.computeVertexNormals();
  return paint(g, () => 1);
}

/** A stem with one flower of five petals; 1 high. Only the petals take the colour. */
function flower(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const stem = new THREE.CylinderGeometry(0.012, 0.018, 0.94, 3, 1, true).toNonIndexed();
  stem.translate(0, 0.47, 0);
  parts.push(paint(stem, () => -1));
  for (const [height, turn] of [[0.25, 0.4], [0.4, 3.3]]) {
    const blade = new THREE.CircleGeometry(0.13, 5).toNonIndexed();
    blade.scale(1, 0.32, 1).translate(0.13, 0, 0).rotateX(-1.2).rotateZ(0.5).rotateY(turn).translate(0, height, 0);
    parts.push(paint(blade, () => -1));
  }
  for (let i = 0; i < 5; i++) {
    const petal = new THREE.CircleGeometry(0.15, 6).toNonIndexed();
    petal.scale(1, 0.7, 1).translate(0.15, 0, 0).rotateX(-Math.PI / 2).rotateZ(0.35).rotateY((i / 5) * Math.PI * 2).translate(0, 0.94, 0);
    parts.push(paint(petal, () => 1));
  }
  const heart = new THREE.IcosahedronGeometry(0.05, 0);
  heart.translate(0, 0.96, 0);
  parts.push(paint(heart, () => 0));
  for (const g of parts) g.deleteAttribute("uv");
  const g = mergeGeometries(parts);
  // lit like the grass round it
  const n = g.attributes.normal;
  for (let i = 0; i < n.count; i++) n.setXYZ(i, n.getX(i) * 0.4, 1, n.getZ(i) * 0.4);
  return g;
}

/** own: 1 = has the colour of the single thing, 0 = yellow heart of a flower, -1 = green. */
function paint(g: THREE.BufferGeometry, own: () => number): THREE.BufferGeometry {
  g.deleteAttribute("uv");
  const list = new Float32Array(g.attributes.position.count).fill(own());
  return g.setAttribute("own", new THREE.BufferAttribute(list, 1));
}

function smallMaterial(reach: { value: number }, sways: boolean): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  material.customProgramCacheKey = () => `litter|${sways}`;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = wind.uTime;
    shader.uniforms.uReach = reach;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float own;\nuniform float uTime, uReach;")
      .replace(
        "#include <color_vertex>",
        /* glsl */ `#include <color_vertex>
        if (own < -0.5) vColor.rgb = vec3(0.16, 0.30, 0.07);
        else if (own < 0.5) vColor.rgb = vec3(0.85, 0.55, 0.06);`,
      )
      .replace(
        "#include <project_vertex>",
        /* glsl */ `
        vec3 root = instanceMatrix[3].xyz;
        transformed *= 1.0 - smoothstep(0.7, 1.0, distance(root.xz, cameraPosition.xz) / uReach);
        vec4 mvPosition = instanceMatrix * vec4(transformed, 1.0);
        ${sways ? "mvPosition.xz += vec2(0.03, 0.012) * (sin(root.x * 0.5 + root.z * 0.3 - uTime * 1.7) + 0.4) * position.y * position.y;" : ""}
        mvPosition = modelViewMatrix * mvPosition;
        gl_Position = projectionMatrix * mvPosition;`,
      );
  };
  return material;
}
