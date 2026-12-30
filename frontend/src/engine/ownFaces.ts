import * as THREE from "three";
import type { CharacterId } from "./AssetLoader";

/** What makes a face different from the one that all young men were made with. */
interface OwnFace {
  /** He was made from the figure of this man; missing = he has a file of his own. */
  base?: CharacterId;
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
  /** A tint for his skin; of = he gets the skin of another man, e.g. without the shade of a beard. */
  skin: { of?: CharacterId; tint: string };
  /** The colour of hair, brows and beard, if it is another one: 1 = as in the picture. */
  hair?: readonly [r: number, g: number, b: number];
}

/**
 * Raju is heavy, with short hair and a moustache; Jasim is thin and has shaved. Nobody takes them
 * for Shanto. The people of the last bazaar mission are made from the figures of others.
 */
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
  // the shopkeepers of the bazaar
  druggist: {
    base: "master_moshai",
    jaw: -0.16,
    cheeks: -0.06,
    nose: -0.5,
    brow: -0.5,
    chin: -0.012,
    without: ["Moustache"],
    skin: { tint: "#f3dccb" },
  },
  fruiterer: {
    base: "imam_chacha",
    jaw: -0.2,
    cheeks: -0.16,
    nose: 0.9,
    brow: 0.5,
    chin: -0.01,
    without: [],
    skin: { tint: "#ead0bc" },
  },
  ironman: {
    base: "sohel",
    jaw: 0.25,
    cheeks: 0.12,
    nose: 1.1,
    brow: 1,
    chin: 0.006,
    without: ["Beard"],
    skin: { of: "goon5", tint: "#f0d9c8" },
  },
  // two who come to the first meeting
  granny: {
    base: "mitu",
    jaw: -0.1,
    cheeks: -0.2,
    nose: 0.9,
    brow: 0.7,
    chin: 0.01,
    without: [],
    skin: { tint: "#f2d8c6" },
    hair: [25, 32, 36],
  },
  villager: {
    base: "rickshawala",
    jaw: 0.2,
    cheeks: 0.16,
    nose: 0.7,
    brow: 0.3,
    chin: 0.006,
    without: ["Beard"],
    skin: { tint: "#ffe8d6" },
  },
  // he builds with bad bricks
  contractor: {
    base: "sohel",
    jaw: 0.22,
    cheeks: 0.28,
    nose: 0.9,
    brow: 0.5,
    chin: 0.01,
    without: ["Beard"],
    skin: { of: "goon5", tint: "#e6c6b0" },
  },
  // those who have to do with the rice of the relief
  secretary: {
    base: "joynal",
    jaw: -0.2,
    cheeks: -0.16,
    nose: 0.4,
    brow: -0.4,
    chin: -0.012,
    without: [],
    skin: { tint: "#ecd3c2" },
  },
  chairman: {
    base: "neta",
    jaw: 0.18,
    cheeks: 0.2,
    nose: 0.8,
    brow: 0.6,
    chin: 0.008,
    without: [],
    skin: { tint: "#e8cbb8" },
  },
  dealer: {
    base: "dokandar",
    jaw: 0.24,
    cheeks: 0.26,
    nose: 1.1,
    brow: 0.9,
    chin: 0.01,
    without: ["Beard"],
    skin: { tint: "#d9b49e" },
  },
  vanman: {
    base: "rickshawala",
    jaw: -0.18,
    cheeks: -0.2,
    nose: 0.3,
    brow: 0.2,
    chin: -0.01,
    without: [],
    skin: { tint: "#c79f89" },
  },
  // the old printer of the bazaar
  printer: {
    base: "henna_dada",
    jaw: -0.14,
    cheeks: -0.18,
    nose: 0.8,
    brow: 0.4,
    chin: -0.008,
    without: [],
    skin: { of: "farmer", tint: "#e2c4ae" },
    // no henna: he dyes his hair dark brown
    hair: [0.24, 1.35, 12],
  },
  // the men who come with Kalu
  goon7: {
    base: "rakib",
    jaw: 0.16,
    cheeks: -0.08,
    nose: 0.8,
    brow: 1.2,
    chin: -0.012,
    without: [],
    skin: { tint: "#b9927a" },
  },
  goon8: {
    base: "joynal",
    jaw: -0.12,
    cheeks: 0.14,
    nose: 1.2,
    brow: 0.4,
    chin: 0.012,
    without: [],
    skin: { tint: "#d8b7a2" },
  },
  goon9: {
    base: "goon4",
    jaw: 0.26,
    cheeks: 0.05,
    nose: 0.3,
    brow: 0.8,
    chin: 0.004,
    without: ["Beard"],
    skin: { tint: "#c9a791" },
  },
};

/** Everything that lies on the head or hangs together with it. */
const HEAD = /^(Head|Body|Eyes|Teeth|Tongue|Lashes|Brows|Hair|Moustache|Beard)/;

/** Materials that are made of hair. */
const HAIR = /^(hair|beardm|browh)$/;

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

/** Gives a loaded man the face that is only his. skin = the man whose skin he gets, or himself. */
export function giveOwnFace(model: THREE.Object3D, face: OwnFace, skin: THREE.Object3D): void {
  const { map, normalMap, roughnessMap } = (
    skin.getObjectByName("Head") as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>
  ).material;
  for (const name of face.without) model.getObjectByName(name)?.removeFromParent();
  const p = new THREE.Vector3();
  model.traverse((o) => {
    const mesh = o as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
    if (!mesh.isMesh || !HEAD.test(mesh.name)) return;
    const { position } = mesh.geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      reshape(p.fromBufferAttribute(position, i), face);
      position.setXYZ(i, p.x, p.y, p.z);
    }
    const { material } = mesh;
    if (face.hair && HAIR.test(material.name)) material.color.setRGB(...face.hair);
    if (material.name !== "skin") return;
    Object.assign(material, { map, normalMap, roughnessMap });
    material.color.set(face.skin.tint);
  });
}
