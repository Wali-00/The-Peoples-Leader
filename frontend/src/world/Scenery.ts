import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { inPatches, keepFullFarAway } from "./Foliage";
import { sunThrough } from "./sunThrough";
import { swaying } from "./wind";
import { AssetLoader, type PropName } from "../engine/AssetLoader";
import { groundHeight, seededRandom } from "./layout";
import { markLeaf, yielding } from "./yielding";

/** Gives plain geometry the attributes needed for merging. */
function shaded(g: THREE.BufferGeometry, from: string, to: string) {
  const flat = g.index ? g.toNonIndexed() : g;
  flat.computeBoundingBox();
  const { min, max } = flat.boundingBox!;
  const p = flat.attributes.position;
  const a = new THREE.Color(from);
  const b = new THREE.Color(to);
  const c = new THREE.Color();
  const colors = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    c.lerpColors(a, b, (p.getY(i) - min.y) / Math.max(0.001, max.y - min.y));
    c.toArray(colors, i * 3);
  }
  flat.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return flat;
}

/** A leaf strip that starts at the origin, rises, then droops with its tip. */
function leaf(
  length: number,
  width: number,
  lift: number,
  droop: number,
  fold: number,
): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(1, 1, 10, 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = p.getX(i) + 0.5;
    const side = p.getY(i) * 2;
    const a = lift - droop * t * 0.5;
    p.setXYZ(
      i,
      Math.cos(a) * length * t,
      Math.sin(a) * length * t - Math.abs(side) * fold * width * 0.5,
      (side * width) / 2,
    );
  }
  // Light a whole leaf from above; flat facets would sparkle when seen from far.
  const n = g.attributes.normal;
  for (let i = 0; i < n.count; i++) {
    const t = p.getX(i) / length;
    n.setXYZ(i, 0.45 * t, 0.85, p.getZ(i) * 0.5);
  }
  return g;
}

function leafMaterial(
  map: THREE.Texture,
  glow = 0.85,
): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({
    map,
    color: new THREE.Color(glow, glow, glow * 0.9), // some sunlight shines through leaves
    alphaTest: 0.4,
    side: THREE.DoubleSide,
  });
  m.alphaToCoverage = true;
  keepFullFarAway(m, map);
  const full = m.onBeforeCompile;
  m.onBeforeCompile = (shader, renderer) => {
    full.call(m, shader, renderer);
    sunThrough(shader, 0.55);
  };
  m.customProgramCacheKey = () => "frond";
  return swaying(m, 0.17);
}

/** Where a plant stands: x, z, size, turn. */
export type Spot = [number, number, number, number];

function place(
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  spots: Spot[],
  ground = groundHeight,
): THREE.InstancedMesh[] {
  const dummy = new THREE.Object3D();
  const places = spots.map(([x, z, size, turn]) => {
    dummy.position.set(x, ground(x, z) - 0.05, z);
    dummy.rotation.y = turn;
    dummy.scale.setScalar(size);
    dummy.updateMatrix();
    return dummy.matrix.clone();
  });
  return inPatches(geometry, material, places, PATCH);
}

/** Plants in a square of this size are drawn together. */
const PATCH = 48;

const PALMS: Spot[] = [
  [-4.6, -26, 1, 0.4],
  [4.4, -37, 1.1, 2.1],
  [-4.4, 29, 1.05, 3.4],
  [4.8, 40, 0.95, 5],
  [-12, -38, 1.1, 1.2],
  [-25, -29, 0.9, 4.2],
  [-23, -42, 1.15, 0.1],
  [-4.9, -55, 1.05, 2.7],
  [27, -21, 1, 1.9],
  [26, 23, 0.9, 5.5],
  [-26, 31, 1.05, 0.9],
];

const BANANAS: Spot[] = [
  [-10.5, -31, 1, 0],
  [-11.6, -28.6, 0.85, 1.1],
  [-12.4, -26.2, 1.05, 2.2],
  [-26, -36, 1, 3.3],
  [-24.4, -26.4, 0.9, 4],
  [-4.3, -24, 0.8, 5],
  [4.5, -34.6, 0.9, 1.7],
  [-4.5, 31.5, 0.85, 2.6],
];

/** Coconut palms beside the road and around the house. */
export function createPalms(
  frond: THREE.Texture,
  spots = PALMS,
  ground = groundHeight,
): THREE.Group {
  const random = seededRandom(5);
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.25, 2.6, 0.05),
    new THREE.Vector3(0.75, 5.4, 0.1),
    new THREE.Vector3(1.5, 8.4, 0.1),
  ]);
  const trunk = new THREE.TubeGeometry(curve, 60, 0.15, 10);
  const p = trunk.attributes.position;
  const centre = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    const ring = Math.floor(i / 11);
    const t = ring / 60;
    curve.getPointAt(t, centre);
    // thick foot, thin top, and the ring scars of old leaves
    const k = (1.35 - 0.6 * Math.sqrt(t)) * (ring % 2 ? 1 : 0.93);
    p.setXYZ(
      i,
      centre.x + (p.getX(i) - centre.x) * k,
      p.getY(i),
      centre.z + (p.getZ(i) - centre.z) * k,
    );
  }
  trunk.computeVertexNormals();

  const leaves: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 26; i++) {
    const age = i / 25; // young leaves stand up, old ones hang
    const g = leaf(
      3 + random() * 0.6,
      1.35,
      1.25 - age * 1.35,
      1.1 + age * 0.7,
      0.35,
    );
    g.rotateY(i * 2.4 + random() * 0.4);
    g.translate(1.5, 8.35, 0.1);
    leaves.push(g);
  }
  const nuts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 9; i++) {
    const g = new THREE.SphereGeometry(0.13, 8, 6);
    g.translate(
      1.5 + Math.cos(i * 0.9) * 0.24,
      8.08 - (i % 3) * 0.13,
      0.1 + Math.sin(i * 0.9) * 0.24,
    );
    nuts.push(shaded(g, "#5c6a26", "#87913d"));
  }
  const wood = mergeGeometries([shaded(trunk, "#7d6f5c", "#94836b"), ...nuts]);
  const group = new THREE.Group();
  group.add(
    ...place(
      wood,
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }),
      spots,
      ground,
    ),
    ...place(mergeGeometries(leaves), leafMaterial(frond), spots, ground),
  );
  return group;
}

export function createBananas(
  leafMap: THREE.Texture,
  spots = BANANAS,
  ground = groundHeight,
): THREE.Group {
  const random = seededRandom(6);
  const stem = new THREE.CylinderGeometry(0.09, 0.15, 1.9, 10);
  stem.translate(0, 0.95, 0);
  const leaves: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 9; i++) {
    const long = 1.9 + random() * 0.5;
    const g = leaf(long, 0.62, 1.25 - i * 0.09, 1.7, 0.3);
    const turn = i * 2.4 + random() * 0.5;
    g.rotateY(turn);
    g.translate(0, 1.8, 0);
    markLeaf(g, turn, long);
    leaves.push(g);
  }
  const group = new THREE.Group();
  group.add(
    ...place(
      shaded(stem, "#6d6a3a", "#9aa55a"),
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }),
      spots,
      ground,
    ),
    ...place(
      mergeGeometries(leaves),
      yielding(leafMaterial(leafMap, 0.68)),
      spots,
      ground,
    ),
  );
  return group;
}

/** Where a Tripo model stands: place, size, turn, and a colour that fits our light. */
interface PropPlace {
  name: PropName;
  x: number;
  z: number;
  size: number;
  turn: number;
  tint: string;
}

/** The models are 1 unit long, and the doors look along -X before the turn. */
const PROPS: PropPlace[] = [
  // the farmer's home, in grey delta clay instead of red clay
  { name: "mud-house", x: -19, z: -34, size: 7.5, turn: 5.41, tint: "#cfe0ea" },
  {
    name: "bullock-cart",
    x: -8.4,
    z: -34.6,
    size: 4.6,
    turn: -0.5,
    tint: "#ffffff",
  },
  // the neighbours
  {
    name: "tin-house-big",
    x: -15,
    z: -55,
    size: 9.5,
    turn: 5.3,
    tint: "#d6d6d0",
  },
  { name: "tin-house", x: 14, z: -48, size: 7.5, turn: 4.2, tint: "#ffffff" },
];

/** The houses of the village and the things around them. */
export async function loadHouses(): Promise<THREE.Group> {
  const group = new THREE.Group();
  await Promise.all(
    PROPS.map(async ({ name, x, z, size, turn, tint }) => {
      const prop = await AssetLoader.get().loadProp(name);
      prop.position.set(x, 0, z);
      prop.scale.setScalar(size);
      prop.rotation.y = turn;
      prop.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        mesh.castShadow = mesh.receiveShadow = true;
        (mesh.material as THREE.MeshStandardMaterial).color.set(tint);
      });
      group.add(prop);
    }),
  );
  return group;
}

/** The straw stack (khorer gada) in the farmer's yard. */
export function createStrawStack(straw: THREE.Texture): THREE.Mesh {
  const random = seededRandom(8);
  const profile = [0, 1.1, 1.5, 1.62, 1.5, 1.1, 0.5, 0.05].map(
    (r, i) => new THREE.Vector2(r, [0, 0, 0.5, 1.2, 1.9, 2.6, 3.2, 3.6][i]),
  );
  const stack = new THREE.LatheGeometry(
    new THREE.SplineCurve(profile).getPoints(40),
    48,
  );
  const sp = stack.attributes.position;
  for (let i = 0; i < sp.count; i++) {
    const k = 1 + Math.sin(sp.getY(i) * 26) * 0.012 + (random() - 0.5) * 0.03;
    sp.setX(i, sp.getX(i) * k);
    sp.setZ(i, sp.getZ(i) * k);
  }
  stack.computeVertexNormals();
  const hay = new THREE.MeshStandardMaterial({
    map: straw,
    color: "#ffd98a",
    roughness: 1,
  });
  const mesh = new THREE.Mesh(stack, hay);
  mesh.position.set(-13.04, 0, -35.62);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

/**
 * The village trees around the horizon: one closed ring with one repeating picture.
 * Near and far trees are painted together in that picture, and the ring is blended
 * instead of cut out. So nothing overlaps, and no edge flickers when the camera moves.
 */
export function createTreeLine(
  map: THREE.Texture,
  radius = 88,
  repeats = 6, // whole number: the picture joins with itself
): THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> {
  const { width, height } = map.image as { width: number; height: number };
  const tall = ((Math.PI * 2 * radius) / repeats) * (height / width);
  map.wrapS = THREE.RepeatWrapping;
  map.repeat.x = repeats;
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, tall, 128, 1, true),
    new THREE.MeshBasicMaterial({
      map,
      color: "#cbccba",
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      fog: false,
    }),
  );
  mesh.position.y = tall / 2 - 1;
  mesh.renderOrder = -1; // behind dust and hair, which are also see-through
  return mesh;
}
