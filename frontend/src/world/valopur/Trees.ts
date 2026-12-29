import * as THREE from "three";
import { wear } from "../pbr";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { inPatches, keepFullFarAway } from "../Foliage";
import type { Spot } from "../Scenery";
import type { Sight } from "./Sight";
import { seededRandom } from "../layout";
import { sunThrough } from "../sunThrough";
import { swaying, swayingShadow } from "../wind";

/** How wide and tall a crown is, and how high its middle. */
export interface Shape {
  wide: number;
  tall: number;
  middle: number;
}

/** Three kinds of trees. */
const KINDS: Shape[] = [
  { wide: 4.6, tall: 3.0, middle: 6.6 },
  { wide: 3.6, tall: 3.4, middle: 6.0 },
  { wide: 5.4, tall: 2.2, middle: 7.4 },
];
/** A crown is made of many small clouds of leaves, so its edge is ragged. */
const CLOUDS = 34;
/** Pictures of leaves in a cloud, near and far away; the far ones are larger. */
const CARDS = { near: 17, far: 6 };
/** Trees are drawn in squares of this size, and with all branches up to this distance. */
const PATCH = 36;
const NEAR = 26;
/** The tips of the branches give way so far in a usual gust, in metres. */
const SWAY = 0.09;
/** The bark picture shows about this much of a trunk, in metres. */
const BARK = 1.5;

/** Every so many-th tree of the widest kind is a কৃষ্ণচূড়া in full flower. */
const FLAME = { kind: 2, each: 4 };

/** The crown of one tree: its middle, how high it is and half its width. */
export interface Crown {
  x: number;
  z: number;
  high: number;
  wide: number;
  blooms: boolean;
}

export interface TreeMaps {
  leaves: THREE.Texture;
  bark: THREE.Texture;
  barkN: THREE.Texture;
  /** Its shade and roughness, see pbr.ts. */
  barkM: THREE.Texture;
}

type Random = () => number;

/** Leaves with sunlight behind them, bark, and the moving shade of the leaves. */
export function materials(maps: TreeMaps): { leaves: THREE.Material; bark: THREE.Material; shade: THREE.Material } {
  const leaves = new THREE.MeshLambertMaterial({
    map: maps.leaves,
    color: "#fff6d2",
    vertexColors: true,
    alphaTest: 0.4,
    side: THREE.DoubleSide,
  });
  leaves.alphaToCoverage = true;
  keepFullFarAway(leaves, maps.leaves);
  const full = leaves.onBeforeCompile;
  leaves.onBeforeCompile = (shader, renderer) => {
    full.call(leaves, shader, renderer);
    sunThrough(shader, 1);
  };
  leaves.customProgramCacheKey = () => "crown";
  swaying(leaves, SWAY);
  const bark = new THREE.MeshStandardMaterial({
    map: maps.bark,
    normalMap: maps.barkN,
    normalScale: new THREE.Vector2(1.3, 1.3),
    color: "#d9cbb6",
    vertexColors: true,
  });
  wear(bark, maps.barkM);
  return { leaves, bark, shade: swayingShadow(maps.leaves, 0.4, SWAY) };
}

/** Rain trees and mango trees: a trunk that divides into branches, and clouds of leaves. stays = no other thing is there. */
export function createTrees(maps: TreeMaps, places: Spot[], sight: Sight, stays: (x: number, z: number) => boolean): { trees: THREE.Group; crowns: Crown[] } {
  const { leaves, bark, shade } = materials(maps);
  const random = seededRandom(12);
  const group = new THREE.Group();
  const crowns: Crown[] = [];
  const blossoms = blossomMaterial();
  KINDS.forEach((shape, kind) => {
    const own = places
      .filter((_, i) => i % KINDS.length === kind)
      .filter(([x, z]) => stays(x, z));
    const blooms = (i: number) => kind === FLAME.kind && i % FLAME.each === 0;
    own.forEach(([x, z, size], i) =>
      crowns.push({ x, z, high: (shape.middle + shape.tall * 0.4) * size, wide: shape.wide * size, blooms: blooms(i) }),
    );
    const spots = own.map(([x, z, size, turn]) =>
        new THREE.Matrix4().compose(
          new THREE.Vector3(x, -0.05, z),
          new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), turn),
          new THREE.Vector3().setScalar(size),
        ),
      );
    const clouds = crown(shape, random);
    const seed = 100 + kind;
    for (const [make, material] of [
      [foliage, leaves],
      [timber, bark],
    ] as const) {
      const near = inPatches(make(shape, clouds, seededRandom(seed), true), material, spots, PATCH);
      const far = inPatches(make(shape, clouds, seededRandom(seed), false), material, spots, PATCH);
      if (material === leaves) for (const patch of near) patch.customDepthMaterial = shade;
      near.forEach((patch, i) => sight.add(patch, NEAR, far[i]));
      group.add(...near, ...far);
    }
    const flaming = spots.filter((_, i) => blooms(i));
    if (flaming.length === 0) return;
    for (const patch of inPatches(flowers(shape, clouds, seededRandom(61)), blossoms, flaming, PATCH)) {
      patch.castShadow = false;
      group.add(patch);
    }
  });
  return { trees: group, crowns };
}

/** What stays the same for every tree that the storm has thrown down. */
export type Timber = { wood: THREE.BufferGeometry; crown: THREE.BufferGeometry; leaves: THREE.Material; bark: THREE.Material; shade: THREE.Material };

export function createTimber(maps: TreeMaps): Timber {
  const clouds = crown(KINDS[1], seededRandom(31));
  return {
    ...materials(maps),
    wood: timber(KINDS[1], clouds, seededRandom(44), true),
    crown: foliage(KINDS[1], clouds, seededRandom(45), true),
  };
}

/** A tree that lies on the ground along its z, its foot at the origin. size: 1 = a full-grown tree. */
export function fallenTree({ wood, crown: leafy, leaves, bark }: Timber, size: number): THREE.Group {
  const tree = new THREE.Group();
  for (const [shape, material] of [[wood, bark], [leafy, leaves]] as const) {
    const mesh = new THREE.Mesh(shape, material);
    mesh.castShadow = mesh.receiveShadow = true;
    tree.add(mesh);
  }
  tree.rotation.x = Math.PI / 2 - 0.09;
  // its crown is pressed flat where it lies on the ground
  tree.scale.set(size, size, size * 0.72);
  const lying = new THREE.Group();
  lying.add(tree);
  return lying;
}

/** Middle points of the clouds, spread evenly over the crown. */
export function crown({ wide, tall, middle }: Shape, r: Random, count = CLOUDS): THREE.Vector3[] {
  return Array.from({ length: count }, (_, i) => {
    const a = i * 2.4;
    const d = Math.sqrt(i / count) * wide * 0.78;
    const y = middle + (1 - (d / wide) ** 2) * tall * 0.55 + (r() - 0.5) * 3.2;
    return new THREE.Vector3(Math.cos(a) * d, y, Math.sin(a) * d);
  });
}

export function foliage(
  { wide, tall, middle }: Shape,
  clouds: THREE.Vector3[],
  r: Random,
  fine: boolean,
): THREE.BufferGeometry {
  const heart = new THREE.Vector3(0, middle, 0);
  const cards: THREE.BufferGeometry[] = [];
  const tilt = new THREE.Vector3();
  const tint = new THREE.Color();
  for (const cloud of clouds) {
    // no two branches have leaves of quite the same age
    const age = r();
    const large = fine ? 0.62 : 0.62 * 1.55;
    for (let i = 0; i < (fine ? CARDS.near : CARDS.far); i++) {
      const n = new THREE.Vector3(r() - 0.5, r() * 0.95 - 0.35, r() - 0.5).normalize();
      const g = new THREE.PlaneGeometry((1.9 + r()) * large, (1.9 + r()) * large);
      g.rotateZ(r() * 6);
      g.lookAt(tilt.set(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(0.9).add(n));
      const at = cloud.clone().addScaledVector(n, (1.15 + r() * 0.9) * (fine ? 0.62 : 0.5));
      g.translate(at.x, at.y, at.z);
      // little sky reaches the inside and the underside of the crown
      const out = Math.hypot(at.x / wide, (at.y - middle) / (tall * 0.9), at.z / wide);
      const under = THREE.MathUtils.smoothstep(at.y - middle, -2.4, 1.6);
      const open = THREE.MathUtils.clamp(0.35 + out * 0.6, 0, 1) * (0.62 + 0.5 * under);
      // the crown as a whole is round, not only each cloud
      n.lerp(at.clone().sub(heart).normalize(), 0.6).normalize();
      n.y += 0.25;
      n.normalize();
      tint.setRGB(1.55 + age * 0.5, 1.75, 1.05 - age * 0.25).multiplyScalar(open * (0.85 + r() * 0.3));
      const { normal, position } = g.attributes;
      const colors = new Float32Array(position.count * 3);
      for (let k = 0; k < position.count; k++) {
        normal.setXYZ(k, n.x, n.y, n.z);
        tint.toArray(colors, k * 3);
      }
      g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
      cards.push(g);
    }
  }
  return mergeGeometries(cards);
}

/** Clusters of red flowers on the upper side of a crown. */
function flowers({ wide, middle }: Shape, clouds: THREE.Vector3[], r: Random): THREE.BufferGeometry {
  const heart = new THREE.Vector3(0, middle - 1.5, 0);
  const cards: THREE.BufferGeometry[] = [];
  for (const cloud of clouds)
    for (let i = 0; i < 7; i++) {
      const out = new THREE.Vector3(r() - 0.5, r() * 0.9 + 0.05, r() - 0.5).normalize();
      const at = cloud.clone().addScaledVector(out, 1.15 + r() * 0.35);
      const g = new THREE.PlaneGeometry(1, 1);
      const size = 0.75 + r() * 0.75;
      g.scale(size, size, 1).rotateZ(r() * 6).lookAt(out.clone().addScaledVector(new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5), 0.8));
      g.translate(at.x, at.y, at.z);
      const n = at.clone().sub(heart).normalize();
      // deeper inside the crown less light reaches them
      const lit = 0.62 + 0.45 * Math.min(1, Math.hypot(at.x, at.z) / wide) * (0.75 + r() * 0.35);
      const { normal, position } = g.attributes;
      for (let k = 0; k < position.count; k++) normal.setXYZ(k, n.x, n.y, n.z);
      g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(position.count * 3).fill(lit), 3));
      cards.push(g);
    }
  return mergeGeometries(cards);
}

function blossomMaterial(): THREE.Material {
  const map = blossomPicture();
  const material = new THREE.MeshLambertMaterial({ map, vertexColors: true, alphaTest: 0.4, side: THREE.DoubleSide });
  material.alphaToCoverage = true;
  keepFullFarAway(material, map);
  const full = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    full.call(material, shader, renderer);
    sunThrough(shader, 0.8, [1.15, 0.95, 0.8]);
  };
  material.customProgramCacheKey = () => "blossoms";
  return swaying(material, SWAY);
}

/** Some thirty small flowers with round petals, painted when the game starts. */
function blossomPicture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const pen = canvas.getContext("2d")!;
  const r = seededRandom(94);
  for (let i = 0; i < 40; i++) {
    const [a, far] = [r() * Math.PI * 2, Math.sqrt(r()) * size * 0.37];
    const [x, y] = [size / 2 + Math.cos(a) * far, size / 2 + Math.sin(a) * far];
    const wide = 11 + r() * 9;
    const turn = r() * 6;
    for (let k = 0; k < 5; k++) {
      const way = turn + (k / 5) * Math.PI * 2;
      pen.fillStyle = `hsl(${4 + r() * 13} ${82 + r() * 12}% ${36 + r() * 17}%)`;
      pen.beginPath();
      pen.ellipse(x + Math.cos(way) * wide * 0.62, y + Math.sin(way) * wide * 0.62, wide * 0.56, wide * 0.4, way, 0, Math.PI * 2);
      pen.fill();
    }
    pen.fillStyle = "#f2b24a";
    pen.beginPath();
    pen.arc(x, y, wide * 0.17, 0, Math.PI * 2);
    pen.fill();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

/** The trunk divides low into a few strong branches, and these into thin ones. */
function timber(
  { middle }: Shape,
  clouds: THREE.Vector3[],
  r: Random,
  fine: boolean,
): THREE.BufferGeometry {
  const fork = new THREE.Vector3((r() - 0.5) * 0.3, middle * 0.4, (r() - 0.5) * 0.3);
  const parts = [
    limb(
      [
        new THREE.Vector3(0, -0.2, 0),
        new THREE.Vector3((r() - 0.5) * 0.25, middle * 0.2, (r() - 0.5) * 0.25),
        fork,
        fork.clone().add(new THREE.Vector3(0, 0.35, 0)),
      ],
      // wide at the roots
      (t) => 0.27 + 0.2 * Math.exp(-t * 9) - 0.03 * t,
      fine ? 12 : 4,
      fine ? 10 : 6,
    ),
  ];
  const strong = 5;
  for (let i = 0; i < strong; i++) {
    // every branch bears the clouds of its own side
    const own = clouds.filter((_, k) => k % strong === i).slice(0, 5);
    const aim = own.reduce((sum, c) => sum.add(c), new THREE.Vector3()).divideScalar(own.length);
    const a = (i / strong) * Math.PI * 2 + r() * 0.5;
    aim.x = aim.x * 0.4 + Math.cos(a) * 1.5;
    aim.z = aim.z * 0.4 + Math.sin(a) * 1.5;
    aim.y = middle * 0.76 + r() * 0.6;
    const knee = fork.clone().lerp(aim, 0.5);
    knee.y -= 0.25 + r() * 0.2;
    parts.push(limb([fork.clone().setY(fork.y - 0.1), knee, aim], (t) => 0.19 - 0.09 * t, fine ? 7 : 3, fine ? 7 : 4));
    const near = [...clouds].sort((p, q) => p.distanceTo(aim) - q.distanceTo(aim));
    for (const tip of near.slice(0, fine ? 5 : 0)) {
      const bow = aim.clone().lerp(tip, 0.5);
      bow.y += (r() - 0.6) * 0.5;
      parts.push(limb([aim, bow, tip], (t) => 0.085 - 0.06 * t, 3, 5));
    }
  }
  return mergeGeometries(parts);
}

/** A round piece of wood along some points; thick(t) = its radius from foot (0) to tip (1). */
export function limb(
  points: THREE.Vector3[],
  thick: (t: number) => number,
  steps: number,
  sides: number,
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points);
  const g = new THREE.TubeGeometry(curve, steps, 1, sides);
  const { position, normal, uv } = g.attributes;
  const long = curve.getLength();
  const colors = new Float32Array(position.count * 3);
  const round = Math.max(1, Math.round((thick(0.2) * 2 * Math.PI) / BARK));
  const centre = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    const t = Math.floor(i / (sides + 1)) / steps;
    curve.getPointAt(t, centre);
    const side = (i % (sides + 1)) / sides;
    // a trunk is not a pipe
    const uneven = 1 + 0.1 * Math.sin(side * Math.PI * 6 + t * 3) * (1 - t);
    const radius = thick(t) * uneven;
    position.setXYZ(
      i,
      centre.x + normal.getX(i) * radius,
      centre.y + normal.getY(i) * radius,
      centre.z + normal.getZ(i) * radius,
    );
    uv.setXY(i, side * round, (t * long) / BARK);
    // dark where it stands in the grass, and high up between the leaves
    const y = position.getY(i);
    const lit = Math.min(0.55 + Math.max(0, y) * 0.9, 1) * (y > 4 ? Math.max(0.5, 1 - (y - 4) * 0.2) : 1);
    colors.fill(lit, i * 3, i * 3 + 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return g;
}
