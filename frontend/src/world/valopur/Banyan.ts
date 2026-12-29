import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { seededRandom } from "../layout";
import { type Shape, type TreeMaps, crown, foliage, limb, materials } from "./Trees";
import { type Point, landHeight } from "./plan";

/** বট গাছ: the old banyan at the path to the river. Two people can hide behind its trunk. */
export const BANYAN: Point = [51.66, -72.5];
/** The trunk with all the roots that have grown together round it, as a radius. */
export const BANYAN_THICK = 1.5;
/** No other tree stands in its shade. */
export const BANYAN_ROOM = 6;

const SHAPE: Shape = { wide: 8.6, tall: 3.2, middle: 8.4 };
const CLOUDS = 92;
/** Here the trunk divides into branches. */
const FORK = 3.3;
/** Roots round the trunk, and on the ground. */
const COLUMNS = 13;
const FEET = 11;
const BRANCHES = 8;
/** Roots that have come down from the branches to the ground: which way, and how far from the trunk. In the flood the boat passes on the other side. */
const PILLARS: [angle: number, far: number, radius: number][] = [
  [0.1, 4.1, 0.13],
  [0.32, 4.7, 0.09],
  [2.75, 4.4, 0.15],
  [3.25, 4.2, 0.1],
  [1.2, 4.3, 0.12],
];
/** The same on the ground, for whoever walks there. */
export const BANYAN_PILLARS = PILLARS.map(([a, far, radius]): [x: number, z: number, radius: number] => [
  BANYAN[0] + Math.cos(a) * far,
  BANYAN[1] + Math.sin(a) * far,
  radius,
]);
/** Thin ones that still hang in the air. */
const STRINGS = 46;

type Random = () => number;
const round = (a: number, far: number, y: number) => new THREE.Vector3(Math.cos(a) * far, y, Math.sin(a) * far);

export function createBanyan(maps: TreeMaps): THREE.Group {
  const { leaves, bark, shade } = materials(maps);
  const random = seededRandom(71);
  const clouds = crown(SHAPE, random, CLOUDS);
  const tree = new THREE.Group();
  for (const [shape, material] of [
    [timber(clouds, random), bark],
    [foliage(SHAPE, clouds, random, true), leaves],
  ] as const) {
    const mesh = new THREE.Mesh(shape, material);
    mesh.castShadow = mesh.receiveShadow = true;
    if (material === leaves) mesh.customDepthMaterial = shade;
    tree.add(mesh);
  }
  const [x, z] = BANYAN;
  tree.position.set(x, landHeight(x, z) - 0.05, z);
  return tree;
}

function timber(clouds: THREE.Vector3[], r: Random): THREE.BufferGeometry {
  const parts = [
    limb([round(0, 0, -0.3), round(1, 0.08, 1.6), round(2, 0.05, FORK + 0.3)], (t) => 0.92 + 0.35 * Math.exp(-t * 7), 14, 18),
  ];
  // the roots have grown down round the trunk and wind a little
  for (let i = 0; i < COLUMNS; i++) {
    const a = (i / COLUMNS) * Math.PI * 2 + r() * 0.25;
    const winds = (r() - 0.5) * 0.7;
    const thick = 0.2 + r() * 0.16;
    const foot = BANYAN_THICK - 0.22 + r() * 0.2;
    parts.push(
      limb(
        [round(a, foot, -0.2), round(a + winds * 0.4, 1.02, 1.1), round(a + winds, 0.82, 2.3), round(a + winds * 1.3, 0.62, FORK + 0.2)],
        (t) => thick * (1 + 0.55 * Math.exp(-t * 8) - 0.25 * t),
        12,
        9,
      ),
    );
  }
  for (let i = 0; i < FEET; i++) {
    const a = (i / FEET) * Math.PI * 2 + r() * 0.4;
    // there two people can kneel between the roots
    const free = a > 1.7 && a < 2.7;
    const far = free ? 1.75 : 2.3 + r() * 1.2;
    const bends = (r() - 0.5) * 0.7;
    parts.push(
      limb(
        [round(a, 0.95, 0.75), round(a, far * 0.55, 0.32), round(a + bends * 0.5, far * 0.8, 0.05), round(a + bends, far, -0.12)],
        (t) => 0.23 - 0.16 * t,
        9,
        7,
      ),
    );
  }
  const top = round(0, 0, FORK);
  for (let i = 0; i < BRANCHES; i++) {
    const a = (i / BRANCHES) * Math.PI * 2 + r() * 0.35;
    const aim = round(a, 4.6 + r() * 1.2, 6 + r() * 0.9);
    const knee = round(a + (r() - 0.5) * 0.4, 1.9, FORK + 1.1 + r() * 0.4);
    parts.push(limb([round(a, 0.25, FORK - 0.5), knee, aim], (t) => 0.42 - 0.27 * t, 10, 9));
    const near = [...clouds].sort((p, q) => p.distanceTo(aim) - q.distanceTo(aim));
    for (const tip of near.slice(0, 8)) {
      const bow = aim.clone().lerp(tip, 0.5);
      bow.y += (r() - 0.6) * 0.5;
      parts.push(limb([knee.clone().lerp(aim, 0.75 + r() * 0.25), bow, tip], (t) => 0.13 - 0.1 * t, 4, 5));
    }
  }
  // the middle of the crown
  for (const tip of clouds.slice(0, 9))
    parts.push(limb([top, top.clone().lerp(tip, 0.5), tip], (t) => 0.24 - 0.19 * t, 5, 6));
  const high = (far: number) => FORK + 1.0 + far * 0.45;
  for (const [a, far, radius] of PILLARS) {
    const lean = (r() - 0.5) * 0.12;
    parts.push(limb([round(a, far, -0.2), round(a + lean, far, 2.4), round(a, far * 0.97, high(far) + 0.4)], (t) => radius * (1 + 0.7 * Math.exp(-t * 14)), 8, 8));
  }
  for (let i = 0; i < STRINGS; i++) {
    // they hang in small groups
    const a = Math.floor(r() * 14) * 0.45 + (r() - 0.5) * 0.12;
    const far = 1.9 + r() * 3.6;
    const low = 1.95 + r() * 2.2;
    const thin = 0.012 + r() * 0.016;
    parts.push(limb([round(a, far, high(far) + 0.5), round(a + 0.02, far + 0.05, (high(far) + low) / 2), round(a + (r() - 0.5) * 0.05, far, low)], (t) => thin * (1.2 - 0.7 * t), 5, 4));
  }
  return mergeGeometries(parts);
}
