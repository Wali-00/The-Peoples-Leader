import * as THREE from "three";
import { Character } from "../entities/Character";
import { Player } from "../entities/Player";
import type { Fighter } from "../entities/Fighter";
import type { Enemy } from "../entities/Enemy";
import type { ClipName } from "./AssetLoader";
import { AudioManager } from "../audio/AudioManager";
import { Input } from "./Input";
import { ThirdPersonCamera } from "./ThirdPersonCamera";
import { CollisionWorld } from "./Collision";
import { createRenderer } from "./createRenderer";
import { PostEffects } from "./PostEffects";
import { drawEverything, nextPicture, uploadPictures } from "./warmUp";
import { LIVING } from "../world/layers";
import { Treading } from "../world/tread";
import type { Place } from "../world/Place";
import {
  GRAPHICS,
  SettingsManager,
  type GraphicsProfile,
  type Settings,
} from "../game/SettingsManager";
import type { SaveData } from "../game/SaveManager";
import type { Director } from "../game/story";
import { fallFacing } from "../combat/falling";

/** Nobody steps closer than this to a man lying on the ground, in metres. */
const BODY_ROOM = 0.45;
/** More points than this for one point of the screen cannot be seen. */
const MOST_POINTS = 2.4;
/** One sees the grass give way to others who are this near, in metres. */
const TREADS = 8;
/** The browser is still busy in the first seconds; that says nothing about the computer. */
const SETTLING = 5;
/**
 * A screen refresh is skipped only when it comes much too early. So the pictures keep an
 * even rhythm on every screen: on one with 144 Hz each second refresh, not 2, 3, 2, 3.
 */
const EARLY = 0.65;

/**
 * Owns the 3D renderer, scene, camera and the game loop.
 * Part 2: graphics/FPS settings, pause, save state.
 * Part 3: keyboard/mouse input, the player (Shanto) and a follow camera.
 * Part 4: enemies and the fight (who hits whom, death, win).
 * Mission 1: the village. A Director (the tutorial) can stop time, hold the
 * hero and take over the camera.
 */
export class Game {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(50, 1, 0.1, 420);
  private readonly renderer: THREE.WebGLRenderer;
  private readonly container: HTMLElement;
  private readonly effects = new PostEffects();
  /** What the chosen graphics level means. */
  private quality: GraphicsProfile;
  /** True while shaders for a new graphics level are made; the old picture stays. */
  private changing = false;
  private place: Place | null = null;
  private disposed = false;
  private readonly characters: Character[] = [];
  private readonly treading = new Treading();
  private player: Player | null = null;
  private readonly enemies: Enemy[] = [];
  /** Nobody falls onto these points, e.g. into a fire. */
  hazards: THREE.Vector3[] = [];
  /** Tells the story: lessons and small scenes. */
  director: Director | null = null;
  /** Called once when Shanto's life reaches 0. */
  onPlayerDeath: (() => void) | null = null;
  /**
   * Called when the graphics card has dropped everything, e.g. because its memory was full.
   * Pictures that were made while loading (skin, map) are gone then, so the place has to
   * be built again.
   */
  onGraphicsLost: (() => void) | null = null;
  readonly input: Input;
  readonly cameraRig = new ThirdPersonCamera(this.camera);
  /** What the camera looks at while the story guides it; else it follows Shanto. */
  readonly cameraTarget = new THREE.Vector3();
  readonly world = new CollisionWorld();
  private readonly unsubscribe: () => void;
  private lastTime = 0;
  private lastFrame = 0;
  private fpsLimit = 60;
  private paused = false;
  private heroFell = false;
  /** Drops below 1 by itself when the computer cannot keep up. */
  private renderScale = 1;
  private slowTime = 0;
  private watchedTime = 0;
  /** Seconds since the start. */
  private running = 0;

  /** How far small things and people are seen, 1 = as usual. */
  get sight(): number {
    return this.quality.sight;
  }

  /** Which chapter and mission the player is in. Part 2 has only chapter 1, mission 1. */
  chapter = 1;
  mission = 1;

  constructor(container: HTMLElement) {
    this.container = container;
    const settings = SettingsManager.get();
    this.quality = GRAPHICS[settings.value.graphics];
    this.fpsLimit = settings.value.fps;
    this.renderer = createRenderer(this.quality.antialias);
    container.appendChild(this.renderer.domElement);
    this.renderer.domElement.addEventListener("webglcontextlost", this.graphicsLost);
    this.input = new Input(this.renderer.domElement);
    AudioManager.get().prepareEffects();

    this.unsubscribe = settings.subscribe((s) => this.applySettings(s));
    this.resize();
    window.addEventListener("resize", this.resize);
  }

  /** Builds the place. Call once, before adding people. */
  async loadWorld<P extends Place>(
    create: (renderer: THREE.WebGLRenderer) => Promise<P>,
  ): Promise<P> {
    const place = await create(this.renderer);
    if (this.disposed) {
      place.dispose();
      return place;
    }
    this.place = place;
    place.addTo(this.scene);
    place.addWalls(this.world);
    this.cameraRig.lowest = (x, z, feet) => place.lowest(x, z, feet);
    this.cameraRig.walls = this.world;
    place.setQuality(this.quality);
    this.resize();
    return place;
  }

  /** Called whenever the player changes a setting. */
  private applySettings(s: Settings): void {
    this.fpsLimit = s.fps;
    const quality = GRAPHICS[s.graphics];
    if (quality === this.quality) return;
    this.quality = quality;
    // a new level starts with its full number of points
    this.renderScale = 1;
    this.slowTime = this.watchedTime = 0;
    void this.changeQuality();
  }

  /**
   * Shadows and effects need other shaders. They are made in the background, and until
   * they are ready the last picture stays on the screen.
   */
  private async changeQuality(): Promise<void> {
    const { quality, place } = this;
    this.changing = true;
    place?.setQuality(quality);
    await this.makeShaders();
    if (this.disposed || quality !== this.quality) return;
    this.resize();
    place?.update(0, this.camera);
    this.drawStillShadows();
    this.changing = false;
  }

  private async makeShaders(): Promise<void> {
    const { renderer, scene, camera } = this;
    // a mirror is drawn like a picture for the effects, not like the screen
    const targets = new Set([this.effects.picture, this.canvas]);
    const ready: Promise<unknown>[] = [];
    for (const target of targets) {
      renderer.setRenderTarget(target);
      ready.push(renderer.compileAsync(scene, camera));
    }
    await Promise.all(ready);
  }

  /** Where the scene is drawn: on the screen, or in a picture that is worked on first. */
  private get canvas(): THREE.WebGLRenderTarget | null {
    const { shade, glow, antialias } = this.quality;
    const smooth = !antialias || this.renderer.getContextAttributes()?.antialias;
    return shade || glow || !smooth ? this.effects.picture : null;
  }

  private draw(): void {
    // a rider stays sharp, and in a film the one it shows
    const seen = this.player?.root.position;
    if (seen) this.effects.sharp = this.camera.position.distanceTo(seen) + 0.9;
    if (this.canvas)
      this.effects.render(
        this.renderer,
        this.scene,
        this.camera,
        this.quality,
        this.place?.mood?.(this.camera.position),
      );
    else {
      this.renderer.setRenderTarget(null);
      this.renderer.render(this.scene, this.camera);
    }
  }

  /** Things that never move throw their shadow once, without the people. */
  private drawStillShadows(): void {
    if (!this.place?.prepare) return;
    const people = new Set<THREE.Object3D>(this.characters.map(({ root }) => root));
    const moving = this.scene.children.filter(
      (o) => o.visible && (people.has(o) || o.userData.moves),
    );
    for (const o of moving) o.visible = false;
    this.place.prepare(this.camera.position);
    this.draw();
    for (const o of moving) o.visible = true;
  }

  /** Adds a non-player character to the world, standing idle. */
  async addCharacter(
    character: Character,
    more: ClipName[] = [],
  ): Promise<void> {
    await character.load(["idle", ...more]);
    character.play("idle");
    this.stand(character);
    this.scene.add(character.root);
    character.root.traverse((o) => o.layers.enable(LIVING));
    this.characters.push(character);
  }

  /** Adds the hero. The camera starts right behind him. */
  async addPlayer(player: Player, more: ClipName[] = []): Promise<void> {
    await player.loadAll(more);
    this.stand(player);
    player.setSpawn(player.root.position.clone(), player.root.rotation.y);
    this.addFighter(player);
    player.onSplash = (x, z, strength) => {
      this.place?.ripple?.(x, z, strength);
      if (strength > 0.1)
        AudioManager.get().playEffect(
          strength > 0.5 ? "splash.mp3" : "stroke.mp3",
          Math.min(0.8, 0.3 + strength * 0.5),
        );
    };
    this.player = player;
    this.cameraBehindHero();
  }

  /** Adds an enemy at a place, facing a direction (radians). He only watches at first. */
  async addEnemy(
    enemy: Enemy,
    position: THREE.Vector3,
    rotY: number,
    more: ClipName[] = [],
  ): Promise<void> {
    await enemy.loadAll(more);
    this.stand(enemy);
    enemy.setSpawn(position, rotY);
    this.addFighter(enemy);
    this.enemies.push(enemy);
    enemy.setOrders("watch");
  }

  /** Those who are here now. */
  private get present(): Enemy[] {
    return this.enemies.filter((e) => !e.resting);
  }

  /** Lets a character feel the ground of this place. */
  private stand(character: Character): void {
    const { place } = this;
    if (!place) return;
    const { position } = character.root;
    character.ground = (x, z) => place.ground(x, z, position.y);
    if (place.footing)
      character.footing = (x, z) => place.footing!(x, z, position.y);
    // in a jump the hero is higher than the floor under him
    character.level = () =>
      character instanceof Player
        ? place.ground(position.x, position.z, position.y)
        : position.y;
    character.depth = (x, z) => place.depth?.(x, z) ?? 0;
    character.surface = place.surface ?? 0;
  }

  /** Height of the ground, without the storeys above. */
  groundAt(x: number, z: number): number {
    return this.place?.ground(x, z, 0.5) ?? 0;
  }

  private addFighter(fighter: Fighter): void {
    fighter.onLanded = (x, z) => this.place?.dust.puff(x, z, 2.4);
    this.scene.add(fighter.root);
    fighter.root.traverse((o) => o.layers.enable(LIVING));
    this.characters.push(fighter);
  }

  get hero(): Player | null {
    return this.player;
  }

  /** Puts the camera at its usual place at once. */
  cameraBehindHero(): void {
    if (!this.player) return;
    this.cameraTarget.copy(this.player.root.position);
    this.cameraRig.yaw = this.player.root.rotation.y + Math.PI;
    this.cameraRig.update(0, this.cameraTarget, true);
  }

  /** Camera angle in degrees: smaller = closer picture. */
  setLens(fov: number): void {
    if (this.camera.fov === fov) return;
    this.camera.fov = fov;
    this.camera.updateProjectionMatrix();
    this.place?.dust.setView(this.renderer.domElement.height, fov);
  }

  /** A film camera opens its lens wider for a face in the shade: 1 = as usual. */
  filmLight = 1;

  /** Sharp shadows where a film scene looks. */
  focusPicture(at: THREE.Vector3): void {
    this.place?.focus(at);
  }

  /** Everybody lying on the ground, as points from head to feet. */
  fallenBodies(): THREE.Vector3[] {
    return this.present.filter((e) => e.isDead).flatMap((e) => e.bodyPoints());
  }

  /**
   * Prepares every shader, picture and shape before the first picture, so the game
   * does not stutter when Shanto comes to a new place. show = how far it is, 0..1.
   */
  async warmUp(show: (part: number) => void = () => {}): Promise<void> {
    await this.makeShaders();
    await uploadPictures(this.renderer, this.scene, (part) => show(part * 0.8));
    if (this.disposed) return;
    this.drawStillShadows();
    show(0.9);
    await nextPicture();
    if (this.disposed) return;
    drawEverything(this.renderer, this.scene, this.camera, this.canvas);
    show(1);
    await nextPicture();
  }

  /**
   * Somebody has come later, behind a black picture: his shaders, pictures and shapes
   * are made ready, too.
   */
  async welcome(): Promise<void> {
    await this.makeShaders();
    await uploadPictures(this.renderer, this.scene, () => {});
    if (this.disposed) return;
    drawEverything(this.renderer, this.scene, this.camera, this.canvas);
  }

  /**
   * Keeps the game smooth: if most of the last two seconds ran below about
   * 40 pictures per second, draw fewer pixels, as far as the graphics level allows.
   */
  private keepSmooth(dt: number): void {
    this.running += dt;
    if (this.running < SETTLING) return;
    const wanted = this.fpsLimit === 30 ? 1 / 24 : 1 / 40;
    this.watchedTime += dt;
    if (dt > wanted) this.slowTime += dt;
    if (this.watchedTime < 2) return;
    const { least } = this.quality;
    if (this.slowTime > this.watchedTime * 0.6 && this.renderScale > least) {
      this.renderScale = Math.max(least, this.renderScale - 0.1);
      this.resize();
    }
    this.watchedTime = this.slowTime = 0;
  }

  start(): void {
    this.lastTime = performance.now();
    this.renderer.setAnimationLoop(this.loop);
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
  }

  private loop = (now: number): void => {
    // FPS limit: skip this screen refresh if the next frame is not due yet.
    if (this.fpsLimit > 0 && now - this.lastFrame < (1000 / this.fpsLimit) * EARLY)
      return;
    this.lastFrame = now;

    // Cap dt so a hidden tab does not make everything jump when it comes back.
    // The first picture may be stamped before start() when the browser was busy: time never runs back.
    const dt = THREE.MathUtils.clamp((now - this.lastTime) / 1000, 0, 0.1);
    this.lastTime = now;
    if (this.changing) return;
    if (!this.paused) this.step(dt);
    this.input.endFrame();
    this.renderer.toneMappingExposure =
      (this.place?.exposure(this.camera.position) ?? 1) * this.filmLight;
    // right behind his head only hair would be seen
    const hero = this.player?.root;
    if (hero) hero.visible = !this.cameraRig.tooClose || this.guided;
    this.draw();
  };

  private get guided(): boolean {
    return this.director?.holdsCamera ?? false;
  }

  /** One frame of the game. realDt = seconds on the player's clock. */
  private step(realDt: number): void {
    const player = this.player;
    const director = this.director;
    director?.update(realDt);
    const dt = realDt * (director?.timeSpeed ?? 1);
    if (player) {
      this.keepSmooth(realDt);
      const mouse = this.input.mouseDelta();
      if (!director?.holdsHero || director.looksAt)
        this.cameraRig.rotate(mouse.x, mouse.y, this.input.wheelDelta());
      if (!director?.holdsHero) {
        player.control(
          dt,
          this.input,
          this.cameraRig,
          this.world,
          this.present.filter((e) => e.isInFight),
        );
      }
      for (const e of this.present) e.think(dt, player, this.world);
      this.keepApart();
      this.updateFight(dt);
    }
    for (const c of this.characters)
      if (!c.resting) this.updateCharacter(c, dt);
    director?.finish(realDt);
    for (const c of this.characters) if (!c.resting) c.settle(dt);
    if (player && !director?.holdsCamera) {
      if (!director?.holdsHero || director.looksAt) {
        // glide back to Shanto after the story let go of the camera
        const k = 1 - Math.exp(-25 * realDt);
        this.cameraTarget.lerp(director?.looksAt ?? player.root.position, k);
      }
      const { cameraRig } = this;
      cameraRig.height = THREE.MathUtils.damp(cameraRig.height, player.eyeHeight, 5, realDt);
      this.cameraRig.update(realDt, this.cameraTarget);
      this.place?.focus(player.root.position);
      // in a flood the water is not everywhere at the same height
      player.surface = this.place?.surface ?? 0;
    }
    if (player) this.treadGrass(dt, player.root.position);
    this.place?.update(dt, this.camera);
  }

  /** Grass and crops give way to the hero and to those near him. */
  private treadGrass(dt: number, at: THREE.Vector3): void {
    const others = this.characters
      .filter((c) => c !== this.player && !c.resting && c.root.position.distanceToSquared(at) < TREADS * TREADS)
      .map(({ root }) => root.position);
    others.sort((a, b) => a.distanceToSquared(at) - b.distanceToSquared(at));
    this.treading.update(dt, at, others);
    this.place?.passBy?.([at, ...others]);
  }

  /** Moves the body and raises dust where feet or a falling man hit the ground. */
  private updateCharacter(c: Character, dt: number): void {
    c.update(dt);
    const quiet = c.animation === "sneak";
    const moving = quiet || c.animation === "walk" || c.animation === "run";
    c.footsteps((x, z) => {
      if (!moving) return;
      const running = c.animation === "run";
      if (c.depth(x, z) > 0.05) {
        this.place?.ripple?.(x, z, 0.25);
        if (c === this.player) AudioManager.get().playEffect("wade.mp3", 0.4, 0.08);
        return;
      }
      if (this.place?.dusty(x, z))
        this.place.dust.puff(x, z, running ? 1.5 : quiet ? 0.35 : 0.8);
      if (c === this.player)
        AudioManager.get().playEffect("step.mp3", running ? 0.5 : quiet ? 0.1 : 0.28, 0.07);
    });
  }

  /** Runs every fighter's timers and checks which punches land. */
  private updateFight(dt: number): void {
    const player = this.player!;
    const inFight = this.present.filter((e) => e.isInFight || e.isDead);
    const fighters: Fighter[] = [player, ...inFight];
    for (const attacker of fighters) {
      const attack = attacker.combatUpdate(dt);
      if (!attack) continue;
      const targets: Fighter[] =
        attacker === player ? [...inFight] : [player];
      targets.sort(
        (a, b) =>
          a.root.position.distanceTo(attacker.root.position) -
          b.root.position.distanceTo(attacker.root.position),
      );
      for (const target of targets) {
        if (target.isDead) continue;
        if (
          target.root.position.distanceTo(attacker.root.position) > attack.range
        )
          continue;
        if (!attacker.isFacing(target.root.position, 0.5)) continue;
        const result = target.takeHit(attack, attacker);
        const audio = AudioManager.get();
        if (result === "blocked") audio.playEffect("block.mp3");
        else if (result !== "none")
          audio.playEffect(
            attack.reaction === "knockdown" ? "kick.mp3" : "punch.mp3",
          );
        if (result === "killed") this.chooseFall(target, attacker);
        if (attack.reaction !== "knockdown") break; // a punch hits one man, a kick can hit two
      }
    }

    if (player.isDead && !this.heroFell) this.onPlayerDeath?.();
    this.heroFell = player.isDead;
  }

  /** A dying man falls into free space, not through somebody. */
  private chooseFall(victim: Fighter, attacker: Fighter): void {
    const others = [this.player!, ...this.present].filter((f) => f !== victim);
    victim.fallFacing(
      fallFacing(
        victim.root.position,
        attacker.root.position,
        victim.fall,
        [
          ...others.flatMap((f) => (f.isDead ? f.landingPoints() : [f.root.position])),
          ...this.hazards,
        ],
      ),
    );
  }

  /** Fighters standing on each other get pushed apart, and nobody walks through a body. */
  private keepApart(): void {
    const all: Fighter[] = [this.player!, ...this.present].filter(
      (f) => !f.isDead,
    );
    const minDist = 0.75;
    const d = new THREE.Vector3();
    for (const p of this.fallenBodies()) {
      for (const f of all) {
        d.subVectors(f.root.position, p).setY(0);
        const len = d.length();
        if (len >= BODY_ROOM || len < 1e-4) continue;
        f.root.position.addScaledVector(d, (BODY_ROOM - len) / len);
      }
    }
    for (let i = 0; i < all.length; i++) {
      for (let j = i + 1; j < all.length; j++) {
        const a = all[i].root.position;
        const b = all[j].root.position;
        d.subVectors(b, a).setY(0);
        const len = d.length();
        if (len >= minDist || len < 1e-4) continue;
        d.multiplyScalar((minDist - len) / len / 2);
        a.sub(d);
        b.add(d);
      }
    }
  }

  /** What else belongs into a save, e.g. the money. */
  extraState: () => Partial<SaveData> = () => ({});

  /** The part of the game state that goes into a save file. */
  getSaveState(): Omit<SaveData, "id" | "name" | "savedAt"> {
    const p = this.player?.root;
    return {
      chapter: this.chapter,
      mission: this.mission,
      player: {
        x: p?.position.x ?? 0,
        y: p?.position.y ?? 0,
        z: p?.position.z ?? 0,
        rotY: p?.rotation.y ?? 0,
      },
      ...this.extraState(),
    };
  }

  /**
   * Puts the game back to the mission of the save. A mission starts from its
   * beginning, so the place where Shanto stood is not used.
   */
  loadSaveState(save: SaveData): void {
    this.chapter = save.chapter;
    this.mission = save.mission;
  }

  private resize = (): void => {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    const points =
      Math.min(window.devicePixelRatio, 2) * this.quality.pixelRatio * this.renderScale;
    this.renderer.setPixelRatio(Math.min(points, MOST_POINTS));
    this.renderer.setSize(w, h);
    if (this.canvas) this.effects.setSize(this.renderer);
    this.place?.dust.setView(
      this.renderer.domElement.height,
      this.camera.fov,
    );
  };

  private graphicsLost = (): void => {
    this.renderer.setAnimationLoop(null);
    this.onGraphicsLost?.();
  };

  /** Frees GPU memory and listeners when the game closes. */
  dispose(): void {
    this.disposed = true;
    this.place?.dispose();
    this.treading.dispose();
    this.effects.dispose();
    this.renderer.setAnimationLoop(null);
    this.renderer.domElement.removeEventListener("webglcontextlost", this.graphicsLost);
    this.input.dispose();
    this.unsubscribe();
    window.removeEventListener("resize", this.resize);
    this.renderer.dispose();
    // else the graphics card keeps this village while the next one loads
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }
}
