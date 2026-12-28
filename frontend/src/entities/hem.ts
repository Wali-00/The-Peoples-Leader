import * as THREE from "three";
import { BONE } from "./pose";

/** Panjabi and kameez below the hips. In some villagers they are one piece with the cuffs. */
const HEM = /^(PanjabiHem|Cuff)/;
/** The cloth passes from one leg to the other within this many hip widths of the middle. */
const WIDE = 1.35;
/** Points that follow the legs less than this belong to the waist or the sleeves. */
const LEGS = 0.3;

const done = new WeakSet<object>();

/**
 * Each half of a panjabi was tied to its own leg, with a hard step in the middle, so every
 * stride tore the front open and a knee looked out. Here the cloth hangs from one leg to
 * the other in a wide, soft fold.
 */
export function softenHem(mesh: THREE.SkinnedMesh): void {
  if (!HEM.test(mesh.name)) return;
  const { position, skinIndex, skinWeight } = mesh.geometry.attributes;
  // everybody with the same model shares these numbers
  if (done.has(skinWeight)) return;
  done.add(skinWeight);
  const { bones, boneInverses } = mesh.skeleton;
  const bone = (name: string) => bones.findIndex((b) => b.name === BONE + name);
  const place = (index: number) =>
    new THREE.Vector3().setFromMatrixPosition(boneInverses[index].clone().invert());
  const [left, right] = [bone("LeftUpLeg"), bone("RightUpLeg")];
  const [middle, across] = [place(right), place(left)];
  across.sub(middle).multiplyScalar(0.5);
  middle.add(across);
  const half = across.length();
  across.normalize();
  const p = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    const slots = [0, 1, 2, 3].map((k) => ({
      k,
      which: skinIndex.getComponent(i, k),
      weight: skinWeight.getComponent(i, k),
    }));
    const legs = slots.filter(({ which, weight }) => weight > 0 && (which === left || which === right));
    const both = legs.reduce((sum, { weight }) => sum + weight, 0);
    if (both < LEGS) continue;
    p.fromBufferAttribute(position, i).applyMatrix4(mesh.bindMatrix).sub(middle);
    const share = THREE.MathUtils.smoothstep(p.dot(across) / half, -WIDE, WIDE);
    // a point that knew only one leg needs a place for the other one
    const free = slots
      .filter((slot) => !legs.includes(slot))
      .sort((a, b) => a.weight - b.weight)[0];
    const [one, two] = [legs[0].k, legs[1]?.k ?? free.k];
    const lost = legs[1] ? 0 : free.weight;
    skinIndex.setComponent(i, one, left);
    skinIndex.setComponent(i, two, right);
    skinWeight.setComponent(i, one, (both + lost) * share);
    skinWeight.setComponent(i, two, (both + lost) * (1 - share));
  }
}
