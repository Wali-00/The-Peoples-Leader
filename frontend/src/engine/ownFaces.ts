import * as THREE from "three";
import type { CharacterId } from "./AssetLoader";

/** What makes a face different from the one that all young men were made with. */
interface OwnFace {
  /** How much broader (or narrower, below 0) the jaw and the cheeks are. */
  jaw: number;
  cheeks: number;
  /** The nose is broader and flatter, 0 = as it was. */
  nose: number;
  /** The brows are lower and thicker. */
  brow: number;
  /** Metres that the chin is shorter, below 0 = longer. */
  chin: number;
  /** Hair or beard that he does not have. */
  without: string[];
  /** The skin of another man, e.g. without the shade of a beard, and its tint. */
  skin: { of: CharacterId; tint: string };
}

/** Raju is heavy, with short hair and a moustache; Jasim is thin and has shaved. Nobody takes them for Shanto. */
export const OWN_FACES: Partial<Record<CharacterId, OwnFace>> = {
  goon6: {
    jaw: 0.22,
    cheeks: 0.12,
    nose: 1,
    brow: 1,
    chin: 0.011,
    without: ["Hair", "Beard"],
    skin: { of: "goon5", tint: "#e6cfbd" },
  },
  goon4: {
    jaw: -0.15,
    cheeks: -0.1,
    nose: -0.35,
    brow: -0.4,
    chin: -0.014,
    without: ["Moustache", "Beard"],
    skin: { of: "goon5", tint: "#f6e6da" },
  },
};

/** Everything that lies on the head or hangs together with it. */
const HEAD = /^(Head|Body|Eyes|Teeth|Tongue|Lashes|Brows|Hair|Moustache|Beard)/;

const { smoothstep } = THREE.MathUtils;
/** 1 at the middle, and nearly nothing farther away than twice the width. */
const near = (v: number, middle: number, width: number) =>
  Math.exp(-(((v - middle) / width) ** 2));

/**
 * Moves one point of a head, in metres of the model: the chin is at y = 0.91, the nose
 * at 1.04, the brows at 1.1, and he looks along z. Skin, eyes, teeth and hair all go
 * through this, so they still fit together.
 */
function reshape(p: THREE.Vector3, face: OwnFace): void {
  const { x, y, z } = p;
  // the neck goes along a little, the shoulders do not
  const on = smoothstep(y, 0.87, 0.94) * (1 - smoothstep(Math.abs(x), 0.1, 0.15));
  if (on === 0) return;
  const wide = face.jaw * near(y, 0.962, 0.05) + face.cheeks * near(y, 1.03, 0.04);
  p.x *= 1 + on * wide;
  p.y += on * face.chin * near(y, 0.915, 0.035) * smoothstep(z, 0.02, 0.12);
  const nose = face.nose * near(y, 1.037, 0.017) * near(x, 0, 0.026) * smoothstep(z, 0.15, 0.18);
  p.x *= 1 + 0.5 * nose;
  p.z -= 0.007 * nose;
  const brow = face.brow * near(y, 1.103, 0.013) * smoothstep(z, 0.1, 0.14);
  p.y -= 0.006 * brow;
  p.z += 0.004 * brow;
}

/** Gives a loaded man the face that is only his. skin = the man whose skin he gets. */
export function giveOwnFace(model: THREE.Object3D, face: OwnFace, skin: THREE.Object3D): void {
  for (const name of face.without) model.getObjectByName(name)?.removeFromParent();
  const p = new THREE.Vector3();
  const { map, normalMap, roughnessMap } = (
    skin.getObjectByName("Head") as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>
  ).material;
  model.traverse((o) => {
    const mesh = o as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
    if (!mesh.isMesh || !HEAD.test(mesh.name)) return;
    const { position } = mesh.geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      reshape(p.fromBufferAttribute(position, i), face);
      position.setXYZ(i, p.x, p.y, p.z);
    }
    const { material } = mesh;
    if (material.name !== "skin") return;
    Object.assign(material, { map, normalMap, roughnessMap });
    material.color.set(face.skin.tint);
  });
}
