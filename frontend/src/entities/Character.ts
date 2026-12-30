import * as THREE from "three";
import {
  AssetLoader,
  type CharacterId,
  type ClipName,
} from "../engine/AssetLoader";
import { groom, isHair } from "../engine/hair";
import { rimLit } from "../engine/rim";
import { groundHeight } from "../world/layout";
import { ArmRoom } from "./ArmRoom";
import { longerLegs } from "./longerLegs";
import { GroundContact } from "./GroundContact";
import { softenHem } from "./hem";
import { sortLayers } from "./layers";
import { Lungi } from "./Lungi";
import { Pose } from "./pose";

/** Face shapes built into the village characters, each from 0 to 1. */
export type FaceShape =
  | "jawOpen"
  | "wide"
  | "pucker"
  | "blink"
  | "browDown"
  | "browSad"
  | "frown"
  | "sneer";

export interface CharacterOptions {
  model: CharacterId;
  /** Name shown in the game, e.g. "Shanto". */
  name?: string;
  /** Height in metres. The model is scaled to this. */
  height?: number;
  position?: THREE.Vector3;
  /** Paints the hair this colour, e.g. '#141110' for black. */
  hairColor?: string;
  /** Something held in the right hand. */
  prop?: "lathi";
}

/** Metres per second at which the feet do not slide (measured from the animations). */
export const WALK_PACE = 1.7;
export const RUN_PACE = 5.8;
const SNEAK_PACE = 2.1;

/** Where in these two animations the left foot is right under the body, from 0 to 1. */
const UNDER = { walk: 0.475, run: 0.365 };
/** The animations were made for a body of about this height. */
const MODEL_HEIGHT = 1.75;

/** How much is looked after: everything, less, and hardly anything for those far away. */
export type Detail = "near" | "middle" | "far";
/** The skin is measured, the body moved and the arms kept free only every so many pictures. */
const EVERY: Record<Detail, { ground: number; body: number; arms: number }> = {
  near: { ground: 1, body: 1, arms: 1 },
  middle: { ground: 3, body: 1, arms: 5 },
  far: { ground: 6, body: 3, arms: Infinity },
};

/**
 * In these the feet leave the ground, so the body is not pulled down to it.
 * Not "jump": that clip leaps more than a metre, so only Player decides how high he goes.
 */
const AIRBORNE = new Set<ClipName>(["run"]);

/** Inside the mouth or thinner than a hair: seen only from nearby. */
const TINY = /^(Teeth|Tongue|Lashes)$/;
/** Parts of a face that no light from behind reaches. */
const FACE = /^(Teeth|Tongue|Lashes|Eye|Cornea)/;

/** These do not end as they began: they are played forwards, then backwards. */
const THERE_AND_BACK = new Set<ClipName>(["typing", "pickup"]);

/**
 * A human in the game world: a 3D model plus its animations.
 * Player, NPC and Enemy all extend this class.
 */
export class Character {
  readonly root = new THREE.Group();
  readonly name: string;
  /** Height of the ground at a point; every place has its own. */
  ground: (x: number, z: number) => number = groundHeight;
  /** The same for a foot: it feels every single step of the stairs. */
  footing: ((x: number, z: number) => number) | null = null;
  /** Height of the floor that root already stands on, e.g. in a house. */
  level: () => number = () => 0;
  /** Depth of the water at a point, and the height of its surface. */
  depth: (x: number, z: number) => number = () => 0;
  surface = 0;
  /** In deep water: nothing pulls his feet to the ground. */
  protected floating = false;
  /** Out of sight: no need to move or draw him. */
  resting = false;
  private care: Detail = "near";
  /** Metres per second at which he walks now, see `walk` in steer.ts. */
  going = 0;
  /** The lids are never further open than this: 0 = wide open, 1 = closed. */
  squint = 0;
  /** He lies in a bed or the like: somebody else has put him at the right height. */
  lying = false;
  /** His feet find steps and slopes, each for itself. Only worth it for the hero. */
  protected sureFooted = false;
  protected mixer: THREE.AnimationMixer | null = null;
  private readonly actions = new Map<ClipName, THREE.AnimationAction>();
  /** What is played now, and how much of each: one animation, or a mix that adds up to 1. */
  private readonly shown = new Map<THREE.AnimationAction, number>();
  /** While he walks or runs: how far he is in his step (0..1); null = one single animation. */
  private gait: number | null = null;
  private current: THREE.AnimationAction | null = null;
  private currentName: ClipName | null = null;
  /** The change to the current animation: how far (0..1) and how long it takes. */
  private blend = { done: 1, seconds: 0 };
  /** What the earlier animations weighed when that change began. */
  private readonly before = new Map<THREE.AnimationAction, number>();
  protected readonly options: CharacterOptions;
  private readonly faceMeshes: THREE.Mesh[] = [];
  private readonly tiny: THREE.Mesh[] = [];
  private readonly lungis: { cloth: Lungi; mesh: THREE.Object3D }[] = [];
  /** Knees and shins, seen when a foot leaves the lungi. */
  private legs: THREE.Object3D | null = null;
  /** The upper end of the trousers under a panjabi. */
  private thighs: THREE.Object3D | null = null;
  private poser: Pose | null = null;
  private model: THREE.Object3D | null = null;
  private contact: GroundContact | null = null;
  private arms: ArmRoom | null = null;
  /** Height of the model when it simply stands. */
  private standing = 0;
  /** The bamboo stick, if this character carries one. */
  protected stick: THREE.Object3D | null = null;
  /** The stick that he has dropped, and how he held it. */
  private lost: { stick: THREE.Object3D; place: THREE.Vector3; turn: THREE.Quaternion; size: THREE.Vector3 } | null = null;
  private readonly feet = { Left: 1, Right: 1 };
  /** How much higher or lower than under his body the ground is below each foot. */
  private readonly rise = { Left: 0, Right: 0 };
  private drop = 0;
  private nextBlink = 1 + Math.random() * 3;
  private picture = Math.floor(Math.random() * 6);
  /** Time that was left out in the pictures before. */
  private saved = 0;

  constructor(options: CharacterOptions) {
    this.options = options;
    this.name = options.name ?? options.model;
    if (options.position) this.root.position.copy(options.position);
  }

  /** Metres from the soles to the top of his head. */
  get height(): number {
    return this.options.height ?? MODEL_HEIGHT;
  }

  /** Downloads the model and the listed animations, then shows the character. */
  async load(clips: ClipName[]): Promise<void> {
    const loader = AssetLoader.get();
    const model = await loader.loadCharacter(this.options.model);

    // Scale the model to the wanted height and stand its feet on the ground (y = 0).
    const box = new THREE.Box3().setFromObject(model);
    const scale = (this.options.height ?? 1.75) / (box.max.y - box.min.y);
    model.scale.setScalar(scale);
    this.model = model;
    this.standing = model.position.y = -box.min.y * scale;

    model.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh) this.prepare(mesh);
    });
    this.root.add(model);
    this.poser = new Pose(model);
    this.poser.rememberRest();
    model.traverse((o) => this.wrap(o));
    this.contact = new GroundContact(model);
    this.arms = new ArmRoom(model, this.poser);
    this.dressed();
    if (this.options.prop === "lathi") this.giveLathi();

    this.root.updateMatrixWorld(true);
    const hips = this.poser.bone("Hips");
    const hipHeight =
      (this.poser.worldPosition("Hips").y - this.root.position.y) /
      hips.parent!.getWorldScale(new THREE.Vector3()).y;

    this.mixer = new THREE.AnimationMixer(model);
    for (const name of clips) {
      const clip = await loader.loadClip(name, model, hipHeight);
      this.actions.set(name, this.mixer.clipAction(clip));
    }
  }

  private prepare(mesh: THREE.Mesh): void {
    const material = mesh.material as THREE.MeshStandardMaterial;
    // Hair is made of strips; their shadows would be solid blocks.
    mesh.castShadow = !material.transparent && !isHair(mesh.name);
    mesh.receiveShadow = true;
    // Skinned meshes move outside their original box; never hide them by mistake.
    mesh.frustumCulled = false;
    // Soft edges for lashes.
    if (material.alphaTest > 0) material.alphaToCoverage = true;
    if (mesh.morphTargetDictionary) this.faceMeshes.push(mesh);
    if (TINY.test(mesh.name)) this.tiny.push(mesh);
    if (this.options.hairColor && /hair/i.test(mesh.name))
      this.paint(mesh, this.options.hairColor);
    groom(mesh);
    if (!FACE.test(mesh.name)) rimLit(mesh.material as THREE.Material);
  }

  /** Cloth that hangs over both legs: a lungi falls down from the knees when he sits. */
  private wrap(o: THREE.Object3D): void {
    const mesh = o as THREE.SkinnedMesh;
    if (mesh.isSkinnedMesh) softenHem(mesh);
    if (mesh.isSkinnedMesh && /^Lungi(Waist)?$/.test(mesh.name))
      this.lungis.push({ cloth: new Lungi(mesh, this.pose), mesh });
  }

  /** Adds what the skin or the trousers lack between their upper end and the hip. */
  private lengthen(part: string, name: string, kind: "skin" | "cloth"): THREE.Object3D | null {
    const mesh = this.part(part) as THREE.SkinnedMesh | null;
    if (!mesh?.isSkinnedMesh) return null;
    const more = longerLegs(mesh, name, kind);
    this.prepare(more);
    return more;
  }

  get detail(): Detail {
    return this.care;
  }

  set detail(detail: Detail) {
    if (detail === this.care) return;
    this.care = detail;
    for (const mesh of this.tiny) mesh.visible = detail === "near";
  }

  /** A mesh of the model by name, e.g. "Hair". */
  part(name: string): THREE.Mesh | null {
    return (this.model?.getObjectByName(name) as THREE.Mesh) ?? null;
  }

  /**
   * Puts on pieces that were made for the same skeleton but come in their own
   * file, e.g. other hair. Gives back the pieces by name, all still hidden.
   */
  putOn(pieces: THREE.Object3D): Map<string, THREE.Mesh> {
    const model = this.model!;
    const found: THREE.SkinnedMesh[] = [];
    pieces.traverse((o) => {
      if ((o as THREE.SkinnedMesh).isSkinnedMesh)
        found.push(o as THREE.SkinnedMesh);
    });
    const parts = new Map<string, THREE.Mesh>();
    for (const mesh of found) {
      const { bones, boneInverses } = mesh.skeleton;
      const own = bones.map((b) => model.getObjectByName(b.name) as THREE.Bone);
      mesh.bind(new THREE.Skeleton(own, boneInverses), mesh.bindMatrix);
      model.add(mesh);
      this.prepare(mesh);
      this.wrap(mesh);
      mesh.visible = false;
      parts.set(mesh.name, mesh);
    }
    return parts;
  }

  /** Puts a bamboo stick in the right hand, lying across the palm. */
  private giveLathi(): void {
    const pose = this.poser!;
    this.root.updateMatrixWorld(true);
    const { fingers, palm } = pose.handAxes("Right");
    const across = new THREE.Vector3().crossVectors(fingers, palm).normalize();
    // Bamboo: slightly thicker at the joints.
    const g = new THREE.CylinderGeometry(0.0145, 0.018, 1.45, 10, 58);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const joint = Math.abs(((p.getY(i) + 2) % 0.25) - 0.125);
      const k = joint > 0.113 ? 1.16 : 1;
      p.setX(i, p.getX(i) * k);
      p.setZ(i, p.getZ(i) * k);
    }
    g.computeVertexNormals();
    const stick = new THREE.Mesh(
      g,
      new THREE.MeshStandardMaterial({ color: "#b08a4e", roughness: 0.55 }),
    );
    stick.castShadow = stick.receiveShadow = true;
    stick.position
      .copy(pose.worldPosition("RightHand"))
      .addScaledVector(fingers, 0.085)
      .addScaledVector(palm, 0.032);
    stick.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), across);
    // held a third of the way up
    stick.position.addScaledVector(across, -0.3);
    // attach() keeps the stick where it is now and lets the hand carry it
    stick.updateMatrixWorld(true);
    pose.bone("RightHand").attach(stick);
    this.stick = stick;
  }

  /** The stick leaves his hand; whoever asks for it lets it fall. */
  dropLathi(into: THREE.Object3D): THREE.Object3D | null {
    const { stick } = this;
    if (!stick) return null;
    this.lost = { stick, place: stick.position.clone(), turn: stick.quaternion.clone(), size: stick.scale.clone() };
    into.attach(stick);
    this.stick = null;
    return stick;
  }

  /** He has it in his hand again; nobody may see how. */
  takeLathi(): void {
    if (!this.lost) return;
    const { stick, place, turn, size } = this.lost;
    this.pose.bone("RightHand").add(stick);
    stick.position.copy(place);
    stick.quaternion.copy(turn);
    stick.scale.copy(size);
    this.stick = stick;
    this.lost = null;
  }

  /** Hand, head and finger corrections. Only after load(). */
  get pose(): Pose {
    if (!this.poser) throw new Error(`${this.name} is not loaded`);
    return this.poser;
  }

  /** Sets one face shape (0..1). Models without a movable face ignore it. */
  setFace(shape: FaceShape, amount: number): void {
    for (const mesh of this.faceMeshes) {
      const i = mesh.morphTargetDictionary![shape];
      if (i !== undefined) mesh.morphTargetInfluences![i] = amount;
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
    const same = name === this.currentName && this.gait === null;
    if (!next || (same && !restart)) return;
    if (next === this.current && this.gait === null) {
      // Same clip again (e.g. two jabs in a row): just rewind it.
      next.reset().play();
      return;
    }
    const shown = next.isRunning() ? next.getEffectiveWeight() : 0;
    // One that is still fading out simply comes back; it must not jump to its start.
    if (shown === 0 || once || restart) next.reset();
    const loop = THERE_AND_BACK.has(name)
      ? THREE.LoopPingPong
      : THREE.LoopRepeat;
    next.setLoop(once ? THREE.LoopOnce : loop, Infinity);
    next.clampWhenFinished = once;
    if (this.gait !== null || next !== this.current) next.timeScale = 1;
    next.play();
    this.gait = null;
    this.shown.clear();
    this.shown.set(next, 1);
    this.fadeOthers(shown, fade);
    this.current = next;
    this.currentName = name;
    this.weigh(0);
  }

  /** What is not shown any more disappears slowly. done = how far the new one is already. */
  private fadeOthers(done: number, seconds: number): void {
    this.before.clear();
    for (const action of this.actions.values()) {
      const weight = action.getEffectiveWeight();
      if (
        !this.shown.has(action) &&
        action.enabled &&
        action.isScheduled() &&
        weight > 0
      )
        this.before.set(action, weight);
    }
    this.blend = { done: this.before.size > 0 ? done : 1, seconds };
  }

  /**
   * Stands, walks or runs, whatever fits this speed (metres per second). The three
   * animations are mixed and their feet kept in step, so nothing jolts when he gets
   * faster or slower, and the feet do not slide. how = "sneak": with bent knees.
   */
  stride(
    speed: number,
    dt: number,
    idle: ClipName = "idle",
    fade = 0.3,
    how: "walk" | "sneak" = "walk",
  ): void {
    const stand = this.actions.get(idle);
    const walk = this.actions.get(how);
    if (!stand || !walk) return;
    const run = how === "walk" ? this.actions.get("run") : undefined;
    const legs = (this.options.height ?? MODEL_HEIGHT) / MODEL_HEIGHT;
    const pace = speed / legs;
    const moving = THREE.MathUtils.smoothstep(pace, 0.05, 0.85);
    const running = run ? THREE.MathUtils.smoothstep(pace, 2.2, 4) : 0;
    const mix: [THREE.AnimationAction, number][] = [
      [stand, 1 - moving],
      [walk, moving * (1 - running)],
    ];
    if (run) mix.push([run, moving * running]);
    const known =
      this.gait !== null && this.shown.has(stand) && this.shown.has(walk);
    if (!known) {
      let done = 0;
      this.shown.clear();
      for (const [action, share] of mix) {
        const weight =
          action.enabled && action.isScheduled() ? action.getEffectiveWeight() : 0;
        if (weight === 0) action.reset();
        action.setLoop(THREE.LoopRepeat, Infinity);
        action.clampWhenFinished = false;
        action.play();
        done += weight;
        this.shown.set(action, share);
      }
      this.gait ??= walk.time / walk.getClip().duration;
      stand.timeScale = 1;
      this.fadeOthers(Math.min(1, done), fade);
    }
    for (const [action, share] of mix) this.shown.set(action, share);
    // one round of the animation is two steps; hesitating steps are shorter
    const [slow, fast] = [walk, run ?? walk].map((a) => a.getClip().duration);
    const metres =
      THREE.MathUtils.lerp(
        (how === "walk" ? WALK_PACE : SNEAK_PACE) * slow,
        RUN_PACE * fast,
        running,
      ) *
      THREE.MathUtils.lerp(0.55, 1, moving) *
      legs;
    const step = ((this.gait ?? 0) + (speed * dt) / metres) % 1;
    this.gait = step;
    walk.timeScale = 0;
    walk.time = step * slow;
    if (run) {
      run.timeScale = 0;
      run.time = ((step + UNDER.run - UNDER.walk + 1) % 1) * fast;
    }
    this.current = moving < 0.5 ? stand : running > 0.5 ? run! : walk;
    this.currentName = moving < 0.5 ? idle : running > 0.5 ? "run" : how;
    this.weigh(0);
  }

  /** Leans forward and to his left, in radians. */
  protected lean(forward: number, left: number): void {
    this.model?.rotation.set(forward, 0, -left);
  }

  /** Shares the pose between the old and the new animation; together always 1. */
  private weigh(dt: number): void {
    if (!this.current) return;
    const { blend, before } = this;
    blend.done = blend.seconds > 0 ? blend.done + dt / blend.seconds : 1;
    if (before.size === 0 || blend.done >= 1) {
      blend.done = 1;
      for (const action of before.keys()) action.stop();
      before.clear();
    }
    for (const [action, share] of this.shown)
      action.setEffectiveWeight(share * blend.done);
    let sum = 0;
    for (const weight of before.values()) sum += weight;
    for (const [action, weight] of before)
      action.setEffectiveWeight((weight / sum) * (1 - blend.done));
  }

  /** Length of a loaded animation in seconds (0 if it is not loaded). */
  clipDuration(name: ClipName): number {
    return this.actions.get(name)?.getClip().duration ?? 0;
  }

  /** Name of the animation that is playing now. */
  get animation(): ClipName | null {
    return this.currentName;
  }

  /** Jumps to a moment in the current animation, so a crowd does not move as one. */
  setAnimationTime(seconds: number): void {
    if (this.current) this.current.time = seconds;
  }

  /** Speeds the current animation up or down (1 = normal). */
  setAnimationSpeed(speed: number): void {
    if (this.current) this.current.timeScale = speed;
  }

  /** Called every frame by the game loop. dt = seconds since last frame. */
  update(dt: number): void {
    const every = EVERY[this.detail];
    this.picture++;
    this.weigh(dt);
    // his knees are bent as in the last picture, with every correction
    for (const { cloth } of this.lungis) cloth.update();
    this.poser?.undo();
    this.saved += dt;
    if (dt > 0 && this.picture % every.body !== 0) return;
    this.mixer?.update(this.saved);
    this.saved = 0;
    this.poser?.rememberAnimated();
    if (this.model && (this.floating || this.lying))
      this.model.position.y = this.lying
        ? this.standing
        : THREE.MathUtils.damp(this.model.position.y, this.standing, 5, dt);
    else if (dt > 0 && this.picture % every.ground === 0) this.touchGround(dt);
    if (this.stick) this.pose.curlFingers("Right", 0.82);
    this.blink(dt);
  }

  /** Moves the body so its lowest point rests on the ground, standing or lying. */
  private touchGround(dt: number): void {
    const model = this.model;
    if (!model || !this.contact) return;
    this.root.updateMatrixWorld(true);
    const now = model.position.y;
    const level = this.level();
    const flying = this.currentName !== null && AIRBORNE.has(this.currentName);
    const settle = (exact: number, stand: number) =>
      flying ? Math.max(exact, THREE.MathUtils.damp(now, stand, 10, dt)) : exact;
    if (this.sureFooted && this.gait !== null) {
      const flat = this.contact.correction(this.root.position.y, () => 0);
      const drop = this.drop;
      this.feelSteps(level, dt);
      model.position.y =
        settle(now + flat, this.standing + drop) - (flying ? drop : 0) + this.drop;
      this.root.updateMatrixWorld(true);
      for (const side of ["Left", "Right"] as const)
        this.pose.lift(side, this.rise[side] - this.drop);
      return;
    }
    this.rise.Left = this.rise.Right = this.drop = 0;
    model.position.y = settle(
      now +
        this.contact.correction(
          this.root.position.y,
          (x, z) => this.ground(x, z) - level,
        ),
      this.standing,
    );
  }

  /** On stairs and slopes one foot stands higher than the other; the body follows the lower one. */
  private feelSteps(level: number, dt: number): void {
    for (const side of ["Left", "Right"] as const) {
      const feel = this.footing ?? this.ground;
      const toes = this.pose.worldPosition(`${side}ToeBase`);
      const heel = this.pose.worldPosition(`${side}Foot`);
      const front = feel(toes.x, toes.z);
      const back = feel(heel.x, heel.z);
      // half over an edge he stands on the upper step
      const high = (back > front && back - front < 0.25 ? back : front) - level;
      // over an edge the foot stays beside the other one
      const want = Math.abs(high) > 0.42 ? 0 : high;
      this.rise[side] = THREE.MathUtils.damp(this.rise[side], want, 16, dt);
    }
    const low = Math.min(0, this.rise.Left, this.rise.Right);
    this.drop = THREE.MathUtils.damp(this.drop, low, 12, dt);
  }

  /** After every other correction: arms and hands stay outside of the clothes. */
  settle(dt = Infinity): void {
    const { arms } = EVERY[this.detail];
    if (arms < Infinity) this.arms?.clear(dt * arms, this.picture % arms !== 0);
  }

  /** Call when other clothes have become visible, or have got another material. */
  dressed(): void {
    const wrapped = this.lungis.some(({ mesh }) => mesh.visible);
    if (wrapped) this.legs ??= this.lengthen("Body", "Legs", "skin");
    if (this.legs) this.legs.visible = wrapped;
    const trousers = this.part("PanjabiHem") ? this.part("Pants") : null;
    if (trousers) this.thighs ??= this.lengthen("Pants", "PantsTop", "cloth");
    if (this.thighs) {
      this.thighs.visible = trousers!.visible;
      (this.thighs as THREE.Mesh).material = trousers!.material;
    }
    this.arms?.dressed();
    if (this.model) sortLayers(this.model);
  }

  /** Calls back when a foot comes down. */
  footsteps(onStep: (x: number, z: number) => void): void {
    if (this.detail !== "near") return;
    for (const side of ["Left", "Right"] as const) {
      const foot = this.pose.worldPosition(`${side}ToeBase`);
      const high = foot.y - (this.footing ?? this.ground)(foot.x, foot.z);
      const down = high < 0.058 ? 1 : high > 0.085 ? 0 : this.feet[side];
      if (down === 1 && this.feet[side] === 0) onStep(foot.x, foot.z);
      this.feet[side] = down;
    }
  }

  private blink(dt: number): void {
    if (this.faceMeshes.length === 0) return;
    this.nextBlink -= dt;
    if (this.nextBlink < -0.16) this.nextBlink = 2 + Math.random() * 3.5;
    const t = -this.nextBlink / 0.16;
    const lids = t > 0 && t < 1 ? Math.sin(t * Math.PI) : 0;
    this.setFace("blink", Math.max(this.squint, lids));
  }
}
