import * as THREE from "three";
import { AssetLoader } from "../engine/AssetLoader";
import {
  BOTTOMS,
  SHOES,
  TOPS,
  type Bottom,
  type Outfit,
  type ShoeCut,
  type Shoes,
  type Top,
  type TopCut,
} from "../game/styles";
import type { Character } from "./Character";

const PARTS = `${import.meta.env.BASE_URL}models/characters/parts/`;
/** The parts of a panjabi, and the picture each of them needs. */
const PANJABI: Record<string, "_cut" | "" | "_plain"> = {
  Shirt: "_cut", // sewn: the picture follows the pieces of cloth
  PanjabiHem: "",
  CuffLeft: "",
  CuffRight: "",
  Collar: "_plain",
};
/** Every other top is one mesh, and the skin that a panjabi would have covered. */
const TOP_PARTS: Record<TopCut, string[]> = {
  panjabi: [...Object.keys(PANJABI), "CollarTrim", "Embroidery"],
  shirt: ["ShirtLong"],
  half: ["ShirtHalf", "ShirtHalfSkin"],
  tee: ["Tee", "TeeSkin"],
  sando: ["Sando", "SandoSkin"],
};
/** Two straps on each foot; the loader numbers the second ones. */
const STRAPS = ["StrapLeft", "StrapLeft_1", "StrapRight", "StrapRight_1"];
const SHOE_PARTS: Record<ShoeCut, string[]> = {
  sandal: ["SoleLeft", "SoleRight", ...STRAPS],
  slipper: ["Slipper"],
  leather: ["Oxford"],
  formal: ["Formal"],
  sneaker: ["Sneaker"],
};
/** Under a panjabi, or from the waist on. */
const BOTTOM_PARTS = {
  trousers: { long: "Pants", short: "Trousers" },
  lungi: { long: "Lungi", short: "LungiWaist" },
};
/** In closed shoes nobody sees his feet. */
const CLOSED: ShoeCut[] = ["leather", "formal", "sneaker"];

/** The picture of a mesh. */
interface Wearing {
  part: string;
  picture: string;
}

const topOf = (id: string): Top => TOPS.find((t) => t.id === id) ?? TOPS[0];
const bottomOf = (id: string): Bottom => BOTTOMS.find((b) => b.id === id) ?? BOTTOMS[0];
const shoesOf = (id: string): Shoes => SHOES.find((s) => s.id === id) ?? SHOES[0];

function topPictures({ id, cut }: Top): Wearing[] {
  if (cut !== "panjabi") return [{ part: TOP_PARTS[cut][0], picture: id }];
  return Object.entries(PANJABI).map(([part, kind]) => ({
    part,
    picture: `panjabi_${id}${kind}`,
  }));
}

function bottomPicture({ id, cut }: Bottom, top: TopCut): Wearing {
  const part = BOTTOM_PARTS[cut][top === "panjabi" ? "long" : "short"];
  return { part, picture: `${cut}_${id}` };
}

function shoePictures({ id, cut }: Shoes): Wearing[] {
  return cut === "sandal" ? [] : [{ part: SHOE_PARTS[cut][0], picture: `shoes_${id}` }];
}

/**
 * What Shanto wears. Clothes of the same cut are the same mesh with other pictures;
 * all meshes hang on his bones, and only those that he wears are visible.
 */
export class HeroClothes {
  private readonly hero: Character;
  private readonly parts = new Map<string, THREE.Mesh>();
  private readonly pictures = new Map<string, Promise<THREE.Texture>>();
  /** The triangles of his body, and those without his feet. */
  private readonly skin: { whole: THREE.BufferAttribute; shod: THREE.BufferAttribute };
  private latest = "";
  /** The shoes that he has taken off, e.g. for the bed. */
  private off: THREE.SkinnedMesh[] = [];
  private worn: THREE.BufferAttribute;

  /** Call after the character has been loaded, before anything copies its materials. */
  static async dress(hero: Character): Promise<HeroClothes> {
    const loader = AssetLoader.get();
    const [stitches, ...pieces] = await Promise.all([
      HeroClothes.load("embroidery"),
      loader.loadPieces("shanto_lungi"),
      loader.loadPieces("shanto_wardrobe"),
      loader.loadPieces("shanto_shoes"),
    ]);
    return new HeroClothes(hero, pieces, stitches);
  }

  private constructor(hero: Character, pieces: THREE.Object3D[], stitches: THREE.Texture) {
    this.hero = hero;
    for (const piece of pieces)
      for (const [name, mesh] of hero.putOn(piece)) this.parts.set(name, mesh);
    for (const name of [...TOP_PARTS.panjabi, "Pants", ...SHOE_PARTS.sandal])
      this.parts.set(name, hero.part(name)!);
    // the same material may be shared; every part gets its own
    for (const part of this.parts.values())
      part.material = (part.material as THREE.Material).clone();
    this.material("Embroidery").map = stitches; // white thread that takes any colour
    const body = hero.part("Body")!;
    for (const [name, part] of this.parts)
      if (name.endsWith("Skin")) part.material = body.material;
    // the loader keeps the form of his body for the next visit: that one never loses its feet
    body.geometry = body.geometry.clone();
    const whole = body.geometry.index!;
    this.skin = { whole, shod: withoutFeet(body as THREE.SkinnedMesh) };
    this.worn = whole;
  }

  private static async load(name: string): Promise<THREE.Texture> {
    const t = await new THREE.TextureLoader().loadAsync(`${PARTS}${name}.webp`);
    t.colorSpace = THREE.SRGBColorSpace;
    t.flipY = false;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
    return t;
  }

  private picture(name: string): Promise<THREE.Texture> {
    let p = this.pictures.get(name);
    if (!p) {
      p = HeroClothes.load(name);
      this.pictures.set(name, p);
    }
    return p;
  }

  /** Downloads everything the shops sell, so that trying it on does not wait. */
  async prepare(): Promise<void> {
    const all = [
      ...TOPS.flatMap(topPictures),
      ...BOTTOMS.map((b) => bottomPicture(b, "panjabi")),
      ...SHOES.flatMap(shoePictures),
    ];
    await Promise.all(all.map(({ picture }) => this.picture(picture)));
  }

  async show(outfit: Outfit): Promise<void> {
    const wanted = JSON.stringify(outfit);
    this.latest = wanted;
    const top = topOf(outfit.top);
    const shoes = shoesOf(outfit.shoes);
    const things = [
      ...topPictures(top),
      bottomPicture(bottomOf(outfit.bottom), top.cut),
      ...shoePictures(shoes),
    ];
    const pictures = await Promise.all(things.map(({ picture }) => this.picture(picture)));
    if (this.latest !== wanted) return; // he has chosen something else meanwhile
    const worn = new Set([...TOP_PARTS[top.cut], ...SHOE_PARTS[shoes.cut]]);
    things.forEach(({ part }, i) => {
      worn.add(part);
      const material = this.material(part);
      if (!material.map) material.needsUpdate = true;
      material.map = pictures[i];
    });
    for (const [name, part] of this.parts) part.visible = worn.has(name);
    this.hero.dressed();
    if (top.thread)
      for (const name of ["Embroidery", "CollarTrim"])
        this.material(name).color.set(top.thread);
    if (shoes.color)
      for (const name of STRAPS) this.material(name).color.set(shoes.color);
    const { whole, shod } = this.skin;
    this.hero.part("Body")!.geometry.setIndex(CLOSED.includes(shoes.cut) ? shod : whole);
  }

  /** He takes his shoes off or puts them on again; returns the shoes. */
  barefoot(on: boolean): THREE.SkinnedMesh[] {
    const body = this.hero.part("Body")!.geometry;
    if (on) {
      this.off = Object.values(SHOE_PARTS)
        .flat()
        .map((name) => this.parts.get(name) as THREE.SkinnedMesh)
        .filter((shoe) => shoe.visible);
      const closed = CLOSED.some((cut) => this.parts.get(SHOE_PARTS[cut][0])!.visible);
      this.worn = closed ? this.skin.shod : this.skin.whole;
    }
    for (const shoe of this.off) shoe.visible = !on;
    body.setIndex(on ? this.skin.whole : this.worn);
    return this.off;
  }

  private material(part: string): THREE.MeshStandardMaterial {
    return this.parts.get(part)!.material as THREE.MeshStandardMaterial;
  }

  dispose(): void {
    for (const p of this.pictures.values()) void p.then((t) => t.dispose());
  }
}

/** The triangles of a body, but not those that hang on the bones of its feet. */
function withoutFeet({ geometry, skeleton }: THREE.SkinnedMesh): THREE.BufferAttribute {
  const { skinIndex, skinWeight, position } = geometry.attributes;
  const feet = skeleton.bones.map(({ name }) => /Foot|Toe/.test(name));
  const isFoot = Array.from({ length: position.count }, (_, i) => {
    let share = 0;
    for (let k = 0; k < 4; k++)
      if (feet[skinIndex.getComponent(i, k)]) share += skinWeight.getComponent(i, k);
    return share > 0.5;
  });
  const { array } = geometry.index!;
  const kept: number[] = [];
  for (let i = 0; i < array.length; i += 3) {
    const corners = [array[i], array[i + 1], array[i + 2]];
    if (!corners.every((c) => isFoot[c])) kept.push(...corners);
  }
  const Numbers = position.count > 65535 ? Uint32Array : Uint16Array;
  return new THREE.BufferAttribute(new Numbers(kept), 1);
}
