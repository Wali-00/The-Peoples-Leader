import * as THREE from "three";
import {
  AssetLoader,
  type CharacterId,
  type ClipName,
} from "../engine/AssetLoader";

export interface CharacterOptions {
  model: CharacterId;
  /** Height in metres. The model is scaled to this. */
  height?: number;
  position?: THREE.Vector3;
}

/**
 * A human in the game world: a 3D model plus its animations.
 * Player, NPC and Enemy will all extend this class in later parts.
 */
export class Character {
  readonly root = new THREE.Group();
  protected mixer: THREE.AnimationMixer | null = null;
  private readonly actions = new Map<ClipName, THREE.AnimationAction>();
  private current: THREE.AnimationAction | null = null;
  private readonly options: CharacterOptions;

  constructor(options: CharacterOptions) {
    this.options = options;
    if (options.position) this.root.position.copy(options.position);
  }

  /** Downloads the model and the listed animations, then shows the character. */
  async load(clips: ClipName[]): Promise<void> {
    const loader = AssetLoader.get();
    const model = await loader.loadCharacter(this.options.model);

    // Scale the model to the wanted height and stand its feet on the ground (y = 0).
    const box = new THREE.Box3().setFromObject(model);
    const scale = (this.options.height ?? 1.75) / (box.max.y - box.min.y);
    model.scale.setScalar(scale);
    model.position.y = -box.min.y * scale;

    model.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        // Skinned meshes move outside their original box; never hide them by mistake.
        mesh.frustumCulled = false;
      }
    });
    this.root.add(model);

    this.mixer = new THREE.AnimationMixer(model);
    for (const name of clips) {
      const clip = await loader.loadClip(name, model);
      this.actions.set(name, this.mixer.clipAction(clip));
    }
  }

  /** Smoothly switches to another animation (crossfade). */
  play(name: ClipName, fade = 0.25): void {
    const next = this.actions.get(name);
    if (!next || next === this.current) return;
    next.reset().fadeIn(fade).play();
    this.current?.fadeOut(fade);
    this.current = next;
  }

  /** Called every frame by the game loop. dt = seconds since last frame. */
  update(dt: number): void {
    this.mixer?.update(dt);
  }
}
