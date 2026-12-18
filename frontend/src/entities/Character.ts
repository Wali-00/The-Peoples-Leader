import * as THREE from "three";
import {
  AssetLoader,
  type CharacterId,
  type ClipName,
} from "../engine/AssetLoader";

export interface CharacterOptions {
  model: CharacterId;
  /** Name shown in the game, e.g. "Shanto". */
  name?: string;
  /** Height in metres. The model is scaled to this. */
  height?: number;
  position?: THREE.Vector3;
  /** Paints the hair this colour, e.g. '#141110' for black. */
  hairColor?: string;
}

/**
 * A human in the game world: a 3D model plus its animations.
 * Player, NPC and Enemy all extend this class.
 */
export class Character {
  readonly root = new THREE.Group();
  readonly name: string;
  protected mixer: THREE.AnimationMixer | null = null;
  private readonly actions = new Map<ClipName, THREE.AnimationAction>();
  private current: THREE.AnimationAction | null = null;
  private currentName: ClipName | null = null;
  protected readonly options: CharacterOptions;

  constructor(options: CharacterOptions) {
    this.options = options;
    this.name = options.name ?? options.model;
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
      if (!mesh.isMesh) return;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      // Skinned meshes move outside their original box; never hide them by mistake.
      mesh.frustumCulled = false;
      if (this.options.hairColor && /hair/i.test(mesh.name))
        this.paint(mesh, this.options.hairColor);
    });
    this.root.add(model);

    this.mixer = new THREE.AnimationMixer(model);
    for (const name of clips) {
      const clip = await loader.loadClip(name, model);
      this.actions.set(name, this.mixer.clipAction(clip));
    }
  }

  /** Gives one mesh its own material copy in a new colour (other characters keep theirs). */
  private paint(mesh: THREE.Mesh, color: string): void {
    const material = (mesh.material as THREE.MeshStandardMaterial).clone();
    material.color.set(color);
    mesh.material = material;
  }

  /**
   * Smoothly switches to another animation (crossfade).
   * once = play one time and hold the last frame (jump, death...).
   */
  play(name: ClipName, fade = 0.25, once = false, restart = false): void {
    const next = this.actions.get(name);
    if (!next || (name === this.currentName && !restart)) return;
    if (next === this.current) {
      // Same clip again (e.g. two jabs in a row): just rewind it.
      next.reset().play();
      return;
    }
    next.reset();
    next.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
    next.clampWhenFinished = once;
    next.fadeIn(fade).play();
    this.current?.fadeOut(fade);
    this.current = next;
    this.currentName = name;
  }

  /** Length of a loaded animation in seconds (0 if it is not loaded). */
  clipDuration(name: ClipName): number {
    return this.actions.get(name)?.getClip().duration ?? 0;
  }

  /** Name of the animation that is playing now. */
  get animation(): ClipName | null {
    return this.currentName;
  }

  /** Speeds the current animation up or down (1 = normal). */
  setAnimationSpeed(speed: number): void {
    if (this.current) this.current.timeScale = speed;
  }

  /** Called every frame by the game loop. dt = seconds since last frame. */
  update(dt: number): void {
    this.mixer?.update(dt);
  }
}
