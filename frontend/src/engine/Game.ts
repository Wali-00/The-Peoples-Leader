import * as THREE from "three";
import { Character } from "../entities/Character";
import { Player } from "../entities/Player";
import type { Fighter } from "../entities/Fighter";
import type { Enemy } from "../entities/Enemy";
import { AudioManager } from "../audio/AudioManager";
import { Input } from "./Input";
import { ThirdPersonCamera } from "./ThirdPersonCamera";
import { CollisionWorld } from "./Collision";
import { createRenderer } from "./createRenderer";
import { VillageWorld } from "../world/VillageWorld";
import { isPaddy } from "../world/layout";
import {
  GRAPHICS,
  SettingsManager,
  type Settings,
} from "../game/SettingsManager";
import type { SaveData } from "../game/SaveManager";
import type { Director } from "../game/story";
import { fallFacing } from "../combat/falling";

/** Nobody steps closer than this to a man lying on the ground, in metres. */
const BODY_ROOM = 0.45;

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
  private village: VillageWorld | null = null;
  private disposed = false;
  private readonly characters: Character[] = [];
  private player: Player | null = null;
  private readonly enemies: Enemy[] = [];
  /** Tells the story: lessons and small scenes. */
  director: Director | null = null;
  /** Called once when Shanto's life reaches 0. */
  onPlayerDeath: (() => void) | null = null;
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

  /** Which chapter and mission the player is in. Part 2 has only chapter 1, mission 1. */
  chapter = 1;
  mission = 1;

  constructor(container: HTMLElement) {
    this.container = container;
    const settings = SettingsManager.get();
    this.renderer = createRenderer(GRAPHICS[settings.value.graphics].antialias);
    container.appendChild(this.renderer.domElement);
    this.input = new Input(this.renderer.domElement);

    this.applySettings(settings.value);
    this.unsubscribe = settings.subscribe((s) => this.applySettings(s));
    this.resize();
    window.addEventListener("resize", this.resize);
  }

  /** Builds the village. Call once, before adding people. */
  async loadWorld(): Promise<void> {
    const quality = GRAPHICS[SettingsManager.get().value.graphics];
    const village = await VillageWorld.create(this.renderer, quality.plants);
    if (this.disposed) {
      village.dispose();
      return;
    }
    this.village = village;
    village.addTo(this.scene);
    village.addWalls(this.world);
    // The camera may swing over the fields, but not down between the stalks.
    this.cameraRig.lowest = (x, z) => (isPaddy(x, z) ? 1.15 : 0.3);
    this.applySettings(SettingsManager.get().value);
  }

  /** Graphics level and FPS limit, called again whenever settings change. */
  private applySettings(s: Settings): void {
    const g = GRAPHICS[s.graphics];
    this.renderer.setPixelRatio(
      Math.min(window.devicePixelRatio, 2) * g.pixelRatio * this.renderScale,
    );
    this.renderer.shadowMap.enabled = g.shadows;
    const sun = this.village?.sun;
    if (sun) {
      sun.castShadow = g.shadows;
      if (sun.shadow.mapSize.x !== g.shadowSize) {
        sun.shadow.mapSize.set(g.shadowSize, g.shadowSize);
        sun.shadow.map?.dispose();
        sun.shadow.map = null;
      }
    }
    this.fpsLimit = s.fps;
    this.resize();
  }

  /** Adds a non-player character to the world, standing idle. */
  async addCharacter(character: Character): Promise<void> {
    await character.load(["idle"]);
    character.play("idle");
    this.scene.add(character.root);
    this.characters.push(character);
  }

  /** Adds the hero. The camera starts right behind him. */
  async addPlayer(player: Player): Promise<void> {
    await player.loadAll();
    player.setSpawn(player.root.position.clone(), player.root.rotation.y);
    this.addFighter(player);
    this.player = player;
    this.cameraBehindHero();
  }

  /** Adds an enemy at a place, facing a direction (radians). He only watches at first. */
  async addEnemy(
    enemy: Enemy,
    position: THREE.Vector3,
    rotY: number,
  ): Promise<void> {
    await enemy.loadAll();
    enemy.setSpawn(position, rotY);
    this.addFighter(enemy);
    this.enemies.push(enemy);
    enemy.setOrders("watch");
  }

  private addFighter(fighter: Fighter): void {
    fighter.onLanded = (x, z) => this.village?.dust.puff(x, z, 2.4);
    this.scene.add(fighter.root);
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
    this.village?.dust.setView(this.renderer.domElement.height, fov);
  }

  /** Sharp shadows where a film scene looks. */
  focusPicture(at: THREE.Vector3): void {
    this.village?.focus(at);
  }

  /** Everybody lying on the ground, as points from head to feet. */
  fallenBodies(): THREE.Vector3[] {
    return this.enemies.filter((e) => e.isDead).flatMap((e) => e.bodyPoints());
  }

  /** Prepares every shader before the first picture, so the start does not stutter. */
  async warmUp(): Promise<void> {
    await this.renderer.compileAsync(this.scene, this.camera);
  }

  /**
   * Keeps the game smooth: if most of the last two seconds ran below about
   * 40 pictures per second, draw fewer pixels (never less than half).
   */
  private keepSmooth(dt: number): void {
    const wanted = this.fpsLimit === 30 ? 1 / 24 : 1 / 40;
    this.watchedTime += dt;
    if (dt > wanted) this.slowTime += dt;
    if (this.watchedTime < 2) return;
    if (this.slowTime > this.watchedTime * 0.6 && this.renderScale > 0.5) {
      this.renderScale = Math.max(0.5, this.renderScale - 0.15);
      this.applySettings(SettingsManager.get().value);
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
    if (this.fpsLimit > 0 && now - this.lastFrame < 1000 / this.fpsLimit - 1)
      return;
    this.lastFrame = now;

    // Cap dt so a hidden tab does not make everything jump when it comes back.
    const dt = Math.min((now - this.lastTime) / 1000, 0.1);
    this.lastTime = now;
    if (!this.paused) this.step(dt);
    this.input.endFrame();
    this.renderer.render(this.scene, this.camera);
  };

  /** One frame of the game. realDt = seconds on the player's clock. */
  private step(realDt: number): void {
    const player = this.player;
    const director = this.director;
    director?.update(realDt);
    const dt = realDt * (director?.timeSpeed ?? 1);
    if (player) {
      this.keepSmooth(realDt);
      const mouse = this.input.mouseDelta();
      if (!director?.holdsHero) {
        this.cameraRig.rotate(mouse.x, mouse.y, this.input.wheelDelta());
        player.control(
          dt,
          this.input,
          this.cameraRig,
          this.world,
          this.enemies.filter((e) => e.isInFight),
        );
      }
      for (const e of this.enemies) e.think(dt, player, this.world);
      this.keepApart();
      this.updateFight(dt);
    }
    for (const c of this.characters) this.updateCharacter(c, dt);
    director?.finish(realDt);
    if (player && !director?.holdsCamera) {
      if (!director?.holdsHero) {
        // glide back to Shanto after the story let go of the camera
        const k = 1 - Math.exp(-25 * realDt);
        this.cameraTarget.lerp(player.root.position, k);
      }
      this.cameraRig.update(realDt, this.cameraTarget);
      this.village?.focus(player.root.position);
    }
    this.village?.update(dt, this.camera);
  }

  /** Moves the body and raises dust where feet or a falling man hit the ground. */
  private updateCharacter(c: Character, dt: number): void {
    c.update(dt);
    const moving = c.animation === "walk" || c.animation === "run";
    c.footsteps((x, z) => {
      if (!moving) return;
      const running = c.animation === "run";
      this.village?.dust.puff(x, z, running ? 1.5 : 0.8);
      if (c === this.player)
        AudioManager.get().playEffect("step.mp3", running ? 0.5 : 0.28);
    });
  }

  /** Runs every fighter's timers and checks which punches land. */
  private updateFight(dt: number): void {
    const player = this.player!;
    const inFight = this.enemies.filter((e) => e.isInFight || e.isDead);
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
    const others = [this.player!, ...this.enemies].filter((f) => f !== victim);
    victim.fallFacing(
      fallFacing(
        victim.root.position,
        attacker.root.position,
        victim.fall,
        others.flatMap((f) => (f.isDead ? f.landingPoints() : [f.root.position])),
      ),
    );
  }

  /** Fighters standing on each other get pushed apart, and nobody walks through a body. */
  private keepApart(): void {
    const all: Fighter[] = [this.player!, ...this.enemies].filter(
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
    this.renderer.setSize(w, h);
    this.village?.dust.setView(
      this.renderer.domElement.height,
      this.camera.fov,
    );
  };

  /** Frees GPU memory and listeners when the game closes. */
  dispose(): void {
    this.disposed = true;
    this.village?.dispose();
    this.renderer.setAnimationLoop(null);
    this.input.dispose();
    this.unsubscribe();
    window.removeEventListener("resize", this.resize);
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
