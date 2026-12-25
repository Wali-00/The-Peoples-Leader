import * as THREE from "three";
import { AssetLoader } from "../engine/AssetLoader";
import { BEARDS, HAIRS, type Look } from "../game/styles";
import type { Character } from "./Character";

const PARTS = `${import.meta.env.BASE_URL}models/characters/parts/shanto_`;
/** Where the head lies in the picture of the skin (2048 pixels wide). */
const HEAD = { x: 1304, y: 376 };

/**
 * Shanto's hair and beard. The hair itself is a set of meshes, one per style;
 * the shade of the roots is painted on his skin.
 */
export class HeroLook {
  private readonly parts: Map<string, THREE.Mesh>;
  private readonly pictures = new Map<string, Promise<HTMLImageElement>>();
  private readonly canvas: HTMLCanvasElement;
  private readonly texture: THREE.CanvasTexture;
  private latest = "";

  /** Call after the character has been loaded. */
  static async dress(hero: Character): Promise<HeroLook> {
    const pieces = await AssetLoader.get().loadPieces("shanto_hair");
    return new HeroLook(hero, pieces);
  }

  private constructor(hero: Character, pieces: THREE.Object3D) {
    this.parts = hero.putOn(pieces);
    const own = hero.part("Hair");
    if (own) own.visible = false;

    const head = hero.part("Head")!;
    const body = hero.part("Body")!;
    const skin = (head.material as THREE.MeshStandardMaterial).clone();
    const old = skin.map!;
    const picture = old.image as ImageBitmap;
    this.canvas = document.createElement("canvas");
    this.canvas.width = picture.width;
    this.canvas.height = picture.height;
    this.canvas.getContext("2d")!.drawImage(picture, 0, 0);
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.flipY = old.flipY;
    this.texture.colorSpace = old.colorSpace;
    this.texture.wrapS = old.wrapS;
    this.texture.wrapT = old.wrapT;
    this.texture.anisotropy = 4;
    skin.map = this.texture;
    head.material = body.material = skin;
  }

  private picture(name: string): Promise<HTMLImageElement> {
    let p = this.pictures.get(name);
    if (!p) {
      p = new THREE.ImageLoader().loadAsync(`${PARTS}${name}.webp`);
      this.pictures.set(name, p);
    }
    return p;
  }

  /** Downloads all styles, so that trying them on does not wait. */
  async prepare(): Promise<void> {
    await Promise.all([
      ...HAIRS.map((h) => this.picture(`hair_${h.id}`)),
      ...BEARDS.map((b) => this.picture(`beard_${b.id}`)),
    ]);
  }

  async show({ hair, beard }: Look): Promise<void> {
    const wanted = `${hair} ${beard}`;
    this.latest = wanted;
    const layers = await Promise.all(
      ["face", `hair_${hair}`, `beard_${beard}`].map((n) => this.picture(n)),
    );
    if (this.latest !== wanted) return; // he has chosen something else meanwhile
    const pen = this.canvas.getContext("2d")!;
    for (const layer of layers) pen.drawImage(layer, HEAD.x, HEAD.y);
    this.texture.needsUpdate = true;
    for (const [name, mesh] of this.parts) {
      const [kind, id] = name.split("_");
      // "Cap" is the dark core inside the hair
      const onHead = kind === "Hair" || kind === "Cap";
      mesh.visible = id === (onHead ? hair : beard);
    }
  }

  dispose(): void {
    this.texture.dispose();
  }
}
