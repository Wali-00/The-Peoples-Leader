import * as THREE from "three";
import { Kit, type Look } from "../bazaar/Kit";

/** Height of the lower edge of the board. */
const LOW = 3.35;
const BOARD = { width: 6.4, height: 1.25 };
/** Half the distance between the posts. */
export const POSTS = 4.55;

/**
 * The welcome board "ভালোপুর বাজার" over the road, on two posts of iron pipe.
 * The road runs along x; the board can be read from both sides.
 */
export function createGate(
  surfaces: Record<Look, THREE.Material>,
  picture: THREE.Texture,
): THREE.Group {
  const kit = new Kit();
  const iron = "#4d5a55";
  const top = LOW + BOARD.height + 0.3;
  for (const s of [-1, 1]) {
    const z = s * POSTS;
    kit.box("concrete", [0.5, 0.42, 0.5], [0, 0.2, z], "#b9b3a6");
    for (const x of [-0.11, 0.11])
      kit.bar("metal", [x, 0.3, z], [x, top, z], 0.038, iron, 10);
    // steps of the ladder between both pipes
    for (let y = 0.8; y < top; y += 0.42)
      kit.bar("metal", [-0.11, y, z], [0.11, y + 0.21, z], 0.013, iron, 6);
    kit.bar(
      "metal",
      [0, LOW - 0.75, z],
      [0, LOW, z - s * 0.85],
      0.024,
      iron,
      8,
    );
  }
  for (const y of [LOW, top - 0.05])
    kit.bar("metal", [0, y, -POSTS], [0, y, POSTS], 0.034, iron, 10);
  for (let i = 0; i <= 8; i++) {
    const z = -POSTS + (i * POSTS) / 4;
    kit.bar("metal", [0, LOW, z], [0, top - 0.05, z], 0.016, iron, 6);
  }
  kit.box(
    "paint",
    [0.05, BOARD.height + 0.08, BOARD.width + 0.08],
    [0, LOW + 0.14 + BOARD.height / 2, 0],
    "#5b4a3a",
  );
  const gate = kit.build(surfaces);
  const board = new THREE.MeshStandardMaterial({
    map: picture,
    roughness: 0.6,
  });
  for (const s of [-1, 1]) {
    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(BOARD.width, BOARD.height),
      board,
    );
    face.position.set(s * 0.045, LOW + 0.14 + BOARD.height / 2, 0);
    face.rotation.y = (s * Math.PI) / 2;
    gate.add(face);
  }
  for (const mesh of gate.children as THREE.Mesh[])
    mesh.castShadow = mesh.receiveShadow = true;
  return gate;
}
