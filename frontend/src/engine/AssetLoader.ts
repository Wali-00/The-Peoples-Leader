import * as THREE from "three";
import { GLTFLoader, type GLTF } from "three/addons/loaders/GLTFLoader.js";
import { mergeSkin, shareSkeleton } from "./mergeSkin";
import { OWN_FACES, giveOwnFace } from "./ownFaces";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import * as SkeletonUtils from "three/addons/utils/SkeletonUtils.js";

/** Henna is a brownish orange; the pictures of the hair are too red. */
const HENNA = new THREE.Color(0.72, 1.75, 5);

/** Small corrections of the colours of a model, once after it is loaded. */
function correctColors(id: CharacterId, model: THREE.Object3D): void {
  const done = new Set<THREE.Material>();
  model.traverse((o) => {
    const { material } = o as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
    if (!material || done.has(material)) return;
    done.add(material);
    // the lips keep the light off the teeth, which no lamp in the game knows
    if (material.name === "teeth") material.color.multiplyScalar(0.62);
    if (id.endsWith("henna_dada") && /^(hair|beardm|browh)$/.test(material.name))
      material.color.copy(HENNA);
  });
}

/** Characters in public/models/characters/<id>.glb (Mixamo, converted to GLB). */
export type CharacterId =
  | "remy"
  | "ch01"
  | "ch22"
  | "ch31"
  | "ch37"
  | "swat"
  // The village: made for this story, in Bangladeshi clothes
  | "shanto"
  | "farmer"
  | "goon1"
  | "goon2"
  | "goon3"
  | "goon4"
  | "goon5"
  | "goon6"
  // The night bazaar
  | "mitu"
  | "police1"
  | "police2"
  | "police3"
  | "police4"
  // The jail, 103 days later
  | "rakib"
  | "dokandar"
  | "hasem"
  | "joynal"
  | "sohel"
  | "shanto_jail"
  | "jakir"
  | "police5"
  | "neta"
  | "imam_chacha"
  | "master_moshai"
  // The bazaar of ভালোপুর; they have no file of their own, see ownFaces.ts
  | "druggist"
  | "fruiterer"
  | "ironman"
  | "goon7"
  | "goon8"
  | "goon9"
  // Two who come to the first meeting
  | "granny"
  | "villager"
  // The rice of the relief: secretary, chairman, dealer and the man with the van
  | "secretary"
  | "chairman"
  | "dealer"
  | "vanman"
  // Who builds the bridge or the road
  | "contractor"
  // The printing house
  | "henna_dada"
  | "printer"
  | "rickshawala"
  // Its people, with fewer triangles: they stay in the background
  | `extras/${Extra}`;

/** Files in public/models/characters/extras. */
export type Extra =
  | "neta"
  | "imam_chacha"
  | "henna_dada"
  | "matbor"
  | "master_moshai"
  | "dokandar"
  | "rakib"
  | "sohel"
  | "majhi"
  | "rickshawala"
  | "apa1"
  | "apa2"
  | "chele1"
  | "chele2"
  | "chele3"
  | "meye1"
  | "meye2"
  | "meye3";

/** Things in public/models/props/<name>.glb (Tripo AI). */
export type PropName =
  | "mud-house"
  | "tin-house"
  | "tin-house-big"
  | "bullock-cart"
  | "police-pickup"
  // made in Blender for the road of ভালোপুর
  | "cng"
  | "easybike"
  | "car";

/** Animations in public/models/animations/<name>.json (Mixamo, converted to JSON). */
export type ClipName =
  | "idle"
  | "walk"
  | "run"
  | "jump" // a leap while running
  | "hop" // off both feet, made by hand
  | "swim" // these two as well
  | "tread"
  | "crouch" // on one knee
  | "shoot"
  | "cheer"
  | "clap"
  | "wave"
  | "punch"
  | "talking"
  | "angry"
  | "open" // one hand turned up, as if to say "you see"
  | "point"
  | "idle2"
  | "push"
  | "sit"
  | "climb"
  | "sneak"
  | "typing"
  | "pickup"
  // Part 4: fight
  | "fight_idle"
  | "jab"
  | "cross"
  | "hook"
  | "kick"
  | "block"
  | "hit_head"
  | "hit_stomach"
  | "knockdown"
  | "getup"
  // The ways to die: everyone falls differently
  | "death_backward"
  | "death_headshot"
  | "death_forward"
  | "death_front";

/** These carry the body along: a man falls away from where he stood. */
const TRAVELLING = new Set<ClipName>([
  "death_backward",
  "death_headshot",
  "death_forward",
  "death_front",
]);

/** Saved animation format: one entry per bone track. k = 'q' rotation, 'p' position. */
interface RawClip {
  name: string;
  duration: number;
  tracks: { n: string; t: number[]; v: number[]; k: "q" | "p" }[];
}

/**
 * Loads and caches 3D models and animations (Singleton pattern:
 * the whole game shares one AssetLoader, so each file downloads only once).
 */
export class AssetLoader {
  private static instance: AssetLoader | null = null;

  static get(): AssetLoader {
    if (!AssetLoader.instance) AssetLoader.instance = new AssetLoader();
    return AssetLoader.instance;
  }

  private readonly gltfLoader = new GLTFLoader().setMeshoptDecoder(
    MeshoptDecoder,
  );
  private readonly models = new Map<CharacterId, Promise<GLTF>>();
  private readonly clips = new Map<ClipName, Promise<RawClip>>();
  private readonly base = import.meta.env.BASE_URL;

  private constructor() {}

  /** The model as it was made; every man is loaded only once. */
  private original(id: CharacterId): Promise<GLTF> {
    let gltf = this.models.get(id);
    if (!gltf) {
      const face = OWN_FACES[id];
      gltf = this.gltfLoader
        .loadAsync(`${this.base}models/characters/${face?.base ?? id}.glb`)
        .then(async (loaded) => {
          correctColors(id, loaded.scene);
          const skin = face?.skin.of;
          if (face) giveOwnFace(loaded.scene, face, skin ? (await this.original(skin)).scene : loaded.scene);
          // the villagers are many, so they have to be cheap
          if (id.startsWith("extras/")) mergeSkin(loaded.scene);
          return loaded;
        });
      this.models.set(id, gltf);
    }
    return gltf;
  }

  /** Returns a fresh copy of a character, safe to use many times in one scene. */
  async loadCharacter(id: CharacterId): Promise<THREE.Object3D> {
    // SkeletonUtils.clone copies the bones too, so two characters never share a skeleton.
    const copy = SkeletonUtils.clone((await this.original(id)).scene);
    shareSkeleton(copy);
    return copy;
  }

  /** Loads pieces a character can put on, e.g. "shanto_hair". */
  async loadPieces(name: string): Promise<THREE.Object3D> {
    const { scene } = await this.gltfLoader.loadAsync(
      `${this.base}models/characters/parts/${name}.glb`,
    );
    return scene;
  }

  /** Loads a prop: a model without bones. */
  async loadProp(name: PropName): Promise<THREE.Object3D> {
    const { scene } = await this.gltfLoader.loadAsync(
      `${this.base}models/props/${name}.glb`,
    );
    return scene;
  }

  /**
   * Builds an AnimationClip that fits this model's skeleton.
   * hipHeight = from the soles to the hips, in the model's own units.
   */
  async loadClip(
    name: ClipName,
    model: THREE.Object3D,
    hipHeight: number,
  ): Promise<THREE.AnimationClip> {
    let raw = this.clips.get(name);
    if (!raw) {
      raw = fetch(`${this.base}models/animations/${name}.json`).then((r) => {
        if (!r.ok) throw new Error(`Animation ${name} not found`);
        return r.json() as Promise<RawClip>;
      });
      this.clips.set(name, raw);
    }
    const data = await raw;

    const hips = model.getObjectByName("mixamorigHips");
    const rest = hips ? hips.position.clone() : new THREE.Vector3();
    const tracks: THREE.KeyframeTrack[] = [];
    for (const t of data.tracks) {
      if (t.k === "q") {
        tracks.push(new THREE.QuaternionKeyframeTrack(t.n, t.t, t.v));
      } else {
        // Hip position is stored relative to hip height. Keep only the up/down
        // bounce: the code moves the character, not the animation ("in place").
        const travels = TRAVELLING.has(name);
        const v = t.v.map((d, i) =>
          i % 3 === 1 || travels
            ? rest.getComponent(i % 3) + d * hipHeight
            : rest.getComponent(i % 3),
        );
        tracks.push(new THREE.VectorKeyframeTrack(t.n, t.t, v));
      }
    }
    return new THREE.AnimationClip(name, data.duration, tracks);
  }
}
