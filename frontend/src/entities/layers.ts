import * as THREE from "three";
import { BONE } from "./pose";

const TOPS = /^(Shirt(Long|Half)?|Cuff\w*|PanjabiHem|Hem\w*|Tee)$/;
const BOTTOMS = /^(Lungi|LungiWaist|Pants|Trousers)$/;
/**
 * What lies underneath, what may be over it, and how far (metres) a covered point is drawn
 * further away from the eye than it is. A wide lungi may lag far behind a leg; an arm stays
 * in its sleeve, and further back it would vanish behind his own belly.
 */
const LAYERS: { under: RegExp; over: RegExp; behind: number }[] = [
  { under: /^(Body|Legs)$/, over: BOTTOMS, behind: 0.11 },
  { under: /^Body$/, over: TOPS, behind: 0.015 },
  { under: /^(Pants|PantsTop|Trousers|Lungi|LungiWaist)$/, over: TOPS, behind: 0.11 },
];
/** The furthest of them. */
const MOST = 0.11;
/** Metres: a cloth this far outside of a point covers it. */
const NEAR = 0.1;
/** Metres up and down in which the points of the outer cloth are looked for. */
const BESIDE = 0.045;
/** Of points that lie closer together than this (metres) one is enough. */
const FINE = 0.018;

const known = new Map<string, THREE.BufferAttribute>();
const numbers = new WeakMap<object, number>();
let last = 0;

function numberOf(thing: object): number {
  if (!numbers.has(thing)) numbers.set(thing, ++last);
  return numbers.get(thing)!;
}

/**
 * Clothes in layers follow the bones, each in its own way, so while he walks a knee comes
 * through his panjabi for a moment. The outer cloth has to win: what lies under it is
 * drawn a little further away. Call it whenever other clothes have become visible.
 */
export function sortLayers(model: THREE.Object3D): void {
  const worn: THREE.SkinnedMesh[] = [];
  model.traverse((o) => {
    if ((o as THREE.SkinnedMesh).isSkinnedMesh && o.visible) worn.push(o as THREE.SkinnedMesh);
  });
  for (const mesh of worn) {
    const layers = LAYERS.filter(({ under }) => under.test(mesh.name)).map((layer) => ({
      over: worn.filter((other) => layer.over.test(other.name)),
      share: layer.behind / MOST,
    }));
    if (layers.length === 0) continue;
    const over = layers.flatMap((layer) => layer.over);
    if (over.length === 0) {
      mesh.geometry.deleteAttribute("covered");
      continue;
    }
    const key = [mesh, ...over].map((m) => numberOf(m.geometry.attributes.position)).join();
    let covered = known.get(key);
    if (!covered) known.set(key, (covered = findCovered(mesh, layers)));
    mesh.geometry.setAttribute("covered", covered);
    drawBehind(mesh.material as THREE.Material);
  }
}

/**
 * From the points of a mesh to metres, seen from the hips. The files are packed in different
 * ways, so only the bones know how the pieces lie on each other.
 */
function toHips({ skeleton, bindMatrix }: THREE.SkinnedMesh): THREE.Matrix4 {
  const hips = skeleton.bones.findIndex(({ name }) => name === `${BONE}Hips`);
  const metres = skeleton.bones[hips].getWorldScale(new THREE.Vector3());
  return new THREE.Matrix4()
    .makeScale(metres.x, metres.y, metres.z)
    .multiply(skeleton.boneInverses[hips])
    .multiply(bindMatrix);
}

/** The clothes over a mesh, and how much of the furthest way back they are worth. */
interface Cover {
  over: THREE.SkinnedMesh[];
  share: number;
}

/** From 0 to 1: how far back each point is drawn. 0 = there is no cloth outside of it. */
function findCovered(mesh: THREE.SkinnedMesh, layers: Cover[]): THREE.BufferAttribute {
  const covered = new Uint8Array(mesh.geometry.attributes.position.count);
  for (const { over, share } of layers) mark(covered, mesh, over, Math.round(share * 255));
  return new THREE.BufferAttribute(covered, 1, true);
}

/** Notes `value` for the points that lie under one of these clothes, if they have less. */
function mark(covered: Uint8Array, mesh: THREE.SkinnedMesh, over: THREE.SkinnedMesh[], value: number): void {
  const into = toHips(mesh);
  const boxes = new Map<number, THREE.Vector3[]>();
  const taken = new Set<number>();
  const cell = (n: number, size: number) => Math.floor(n / size) + 512;
  const box = (x: number, y: number, z: number) => (x * 1024 + y) * 1024 + z;
  const add = (p: THREE.Vector3) => {
    const spot = box(cell(p.x, FINE), cell(p.y, FINE), cell(p.z, FINE));
    if (taken.has(spot)) return;
    taken.add(spot);
    const name = box(cell(p.x, NEAR), cell(p.y, NEAR), cell(p.z, NEAR));
    const list = boxes.get(name);
    if (list) list.push(p);
    else boxes.set(name, [p]);
  };
  for (const cloth of over) {
    const { position } = cloth.geometry.attributes;
    const place = toHips(cloth);
    const points = Array.from({ length: position.count }, (_, i) =>
      new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(place),
    );
    points.forEach(add);
    // the villagers are made of big triangles: their corners alone lie too far apart
    const { array } = cloth.geometry.index!;
    for (let i = 0; i < array.length; i += 3) {
      const [a, b, c] = [points[array[i]], points[array[i + 1]], points[array[i + 2]]];
      if (a.distanceTo(b) < BESIDE && b.distanceTo(c) < BESIDE) continue;
      for (const [p, q] of [[a, b], [b, c], [c, a]]) add(p.clone().lerp(q, 0.5));
      add(a.clone().add(b).add(c).divideScalar(3));
    }
  }

  const { position, normal } = mesh.geometry.attributes;
  const [p, n, d] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const outside = (q: THREE.Vector3): boolean => {
    d.subVectors(q, p);
    if (Math.abs(d.y) > BESIDE) return false;
    const far = d.length();
    return far < NEAR && d.dot(n) > 0.45 * far && far > 1e-5;
  };
  for (let i = 0; i < position.count; i++) {
    if (covered[i] >= value) continue;
    p.fromBufferAttribute(position, i).applyMatrix4(into);
    n.fromBufferAttribute(normal, i).transformDirection(into);
    const at = [cell(p.x, NEAR), cell(p.y, NEAR), cell(p.z, NEAR)];
    search: for (let x = -1; x < 2; x++)
      for (let y = -1; y < 2; y++)
        for (let z = -1; z < 2; z++)
          if (boxes.get(box(at[0] + x, at[1] + y, at[2] + z))?.some(outside)) {
            covered[i] = value;
            break search;
          }
  }
}

const ready = new WeakSet<THREE.Material>();

/** Teaches a material what "covered" means. Meshes without that attribute stay as they are. */
function drawBehind(material: THREE.Material): void {
  if (ready.has(material)) return;
  ready.add(material);
  const before = material.onBeforeCompile;
  const key = material.customProgramCacheKey.call(material);
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    // a copy of a taught material brings the lesson with it
    if (shader.vertexShader.includes("attribute float covered")) return;
    shader.vertexShader = `attribute float covered;\n${shader.vertexShader}`.replace(
      "#include <project_vertex>",
      /* glsl */ `#include <project_vertex>
      vec4 behind = projectionMatrix * ( mvPosition - vec4( 0.0, 0.0, ${MOST} * covered, 0.0 ) );
      gl_Position.z = behind.z / behind.w * gl_Position.w;`,
    );
  };
  material.customProgramCacheKey = () => `behind|${key}`;
  material.needsUpdate = true;
}
