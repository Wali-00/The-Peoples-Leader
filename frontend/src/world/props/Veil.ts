import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Character } from "../../entities/Character";

/** The skull is so far above and before the joint of the head, in metres for a woman of 1.5 m. */
const MIDDLE = { up: 0.088, ahead: 0.008 };
/** Half the width, the height and the depth of the cloth over the hair. */
const SIZE = { wide: 0.107, high: 0.125, deep: 0.128 };
/** The front edge lies so far before the middle. */
const EDGE = 0.06;
/** From the top down to both sides, in radians; below the ears the cloth falls straight. */
const ROUND = 1.62;
const FALLS = 0.17;
const [ACROSS, BACK] = [48, 18];

/** ঘোমটা: the end of a white shari over the hair of an old woman. It goes with her head. */
export function wearVeil(who: Character, color: string): void {
  const { up, ahead } = MIDDLE;
  const { wide, high, deep } = SIZE;
  const shape = new THREE.PlaneGeometry(1, 1, ACROSS, BACK);
  const at = shape.attributes.position;
  for (let i = 0; i < at.count; i++) {
    // v: from the left side over the head to the right one; u: from the front edge to the back
    const v = at.getX(i) * 2;
    const u = 0.5 - at.getY(i);
    const down = Math.max(0, Math.abs(v) - 0.62) / 0.38;
    const a = Math.sign(v) * Math.min(Math.abs(v) / 0.62, 1) * ROUND;
    const closes = Math.cos(u * Math.PI * 0.5 * (1 - 0.35 * down));
    const fold = Math.sin(v * 31 + u * 5) * 0.0022 * (1 + down * 2) + Math.sin(u * 23 + v * 3) * 0.0014;
    const x = Math.sin(a) * (wide + down * 0.012) * closes + Math.sign(v) * fold;
    const y = Math.cos(a) * high * closes - down * FALLS + fold;
    // the front edge is drawn back a little beside the cheeks
    const z = EDGE - Math.abs(Math.sin(a)) * 0.022 - Math.sin(u * Math.PI * 0.5) * (deep + EDGE) - down * 0.012;
    at.setXYZ(i, x, y, z);
  }
  shape.computeVertexNormals();
  const cloth = new THREE.Mesh(
    mergeGeometries([shape, curtain()]),
    new THREE.MeshStandardMaterial({ color, roughness: 0.95, side: THREE.DoubleSide }),
  );
  cloth.castShadow = cloth.receiveShadow = true;
  const { root, pose } = who;
  root.rotation.set(0, 0, 0);
  root.updateMatrixWorld(true);
  cloth.position.copy(pose.worldPosition("Head", new THREE.Vector3()));
  hideHair(root, cloth.position.y - 0.02);
  cloth.position.y += up;
  cloth.position.z += ahead;
  cloth.updateMatrixWorld(true);
  pose.bone("Head").attach(cloth);
}

/** The part that hangs down behind the head, from ear to ear. */
function curtain(): THREE.BufferGeometry {
  const shape = new THREE.PlaneGeometry(1, 1, 40, 10);
  const at = shape.attributes.position;
  for (let i = 0; i < at.count; i++) {
    const a = at.getX(i) * Math.PI * 1.04;
    const t = 0.5 - at.getY(i);
    const fold = Math.sin(a * 11) * 0.004 * t;
    const out = 1 + t * 0.1 - (1 - t) * 0.03 + fold * 6;
    at.setXYZ(
      i,
      Math.sin(a) * SIZE.wide * out,
      0.045 - t * (FALLS + 0.05 + Math.cos(a) * 0.03),
      -Math.cos(a) * SIZE.deep * out,
    );
  }
  shape.computeVertexNormals();
  return shape;
}

/** Long hair would hang out under the cloth: everything below this height is left away. */
function hideHair(root: THREE.Object3D, height: number): void {
  const p = new THREE.Vector3();
  root.traverse((part) => {
    if (!(part instanceof THREE.SkinnedMesh) || !/hair/i.test((part.material as THREE.Material).name)) return;
    const { index } = part.geometry as THREE.BufferGeometry;
    if (!index) return;
    const high = (i: number) => part.localToWorld(part.getVertexPosition(i, p)).y > height;
    const kept: number[] = [];
    for (let i = 0; i < index.count; i += 3) {
      const corners = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
      if (corners.every(high)) kept.push(...corners);
    }
    part.geometry = part.geometry.clone().setIndex(kept);
  });
}
