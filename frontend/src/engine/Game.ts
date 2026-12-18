import * as THREE from "three";
import { Character } from "../entities/Character";
import { Player } from "../entities/Player";
import type { Fighter } from "../entities/Fighter";
import type { Enemy } from "../entities/Enemy";
import { AudioManager } from "../audio/AudioManager";
import { Input } from "./Input";
import { ThirdPersonCamera } from "./ThirdPersonCamera";
import { CollisionWorld } from "./Collision";
import {
  GRAPHICS,
  SettingsManager,
  type Settings,
} from "../game/SettingsManager";
import type { SaveData } from "../game/SaveManager";

/**
 * Owns the 3D renderer, scene, camera and the game loop.
 * Part 2: graphics/FPS settings, pause, save state.
 * Part 3: keyboard/mouse input, the player (Shanto) and a follow camera.
 * Part 4: enemies and the fight (who hits whom, death, win).
 */
export class Game {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(50, 1, 0.1, 200);
  private readonly renderer: THREE.WebGLRenderer;
  private readonly container: HTMLElement;
  private readonly sun = new THREE.DirectionalLight("#fff1dd", 2.2);
  private readonly characters: Character[] = [];
  private player: Player | null = null;
  private readonly enemies: Enemy[] = [];
  private fightOver = false;
  private winTimer = 0;
  /** Called once when Shanto's life reaches 0. */
  onPlayerDeath: (() => void) | null = null;
  /** Called once when every enemy is down. */
  onFightWon: (() => void) | null = null;
  readonly input: Input;
  private readonly cameraRig = new ThirdPersonCamera(this.camera);
  private readonly world = new CollisionWorld();
  private readonly unsubscribe: () => void;
  private lastTime = 0;
  private lastFrame = 0;
  private fpsLimit = 60;
  private paused = false;

  /** Which chapter and mission the player is in. Part 2 has only chapter 1, mission 1. */
  chapter = 1;
  mission = 1;

  constructor(container: HTMLElement) {
    this.container = container;
    const settings = SettingsManager.get();
    this.renderer = new THREE.WebGLRenderer({
      antialias: GRAPHICS[settings.value.graphics].antialias,
    });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    container.appendChild(this.renderer.domElement);
    this.input = new Input(this.renderer.domElement);

    this.buildWorld();
    this.applySettings(settings.value);
    this.unsubscribe = settings.subscribe((s) => this.applySettings(s));
    this.resize();
    window.addEventListener("resize", this.resize);
  }

  private buildWorld(): void {
    this.scene.background = new THREE.Color("#1b1f27");
    this.scene.fog = new THREE.Fog("#1b1f27", 15, 45);

    this.scene.add(new THREE.HemisphereLight("#bcd0ff", "#3a3025", 0.8));
    this.sun.position.set(4, 8, 5);
    this.scene.add(this.sun);

    // Test ground for Part 3: tiles so you can see yourself move. The real map comes in Part 6.
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(120, 120),
      new THREE.MeshStandardMaterial({
        map: Game.tileTexture(),
        roughness: 0.9,
      }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    // A few pillars as landmarks.
    const pillarMat = new THREE.MeshStandardMaterial({
      color: "#8a8478",
      roughness: 0.8,
    });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const pillar = new THREE.Mesh(
        new THREE.BoxGeometry(0.8, 3, 0.8),
        pillarMat,
      );
      pillar.position.set(Math.cos(a) * 12, 1.5, Math.sin(a) * 12);
      pillar.castShadow = true;
      pillar.receiveShadow = true;
      this.scene.add(pillar);
      this.world.addMesh(pillar);
    }

    this.camera.position.set(0, 1.6, 4);
    this.camera.lookAt(0, 1, 0);
  }

  /** A grey tile pattern drawn in code (no image file). */
  private static tileTexture(): THREE.CanvasTexture {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const g = c.getContext("2d")!;
    g.fillStyle = "#55585e";
    g.fillRect(0, 0, 256, 256);
    g.fillStyle = "#4b4e54";
    g.fillRect(0, 0, 128, 128);
    g.fillRect(128, 128, 128, 128);
    g.strokeStyle = "#3c3f44";
    g.lineWidth = 3;
    g.strokeRect(0, 0, 256, 256);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(30, 30);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }

  /** Graphics level and FPS limit, called again whenever settings change. */
  private applySettings(s: Settings): void {
    const g = GRAPHICS[s.graphics];
    this.renderer.setPixelRatio(
      Math.min(window.devicePixelRatio, 2) * g.pixelRatio,
    );
    this.renderer.shadowMap.enabled = g.shadows;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.sun.castShadow = g.shadows;
    if (this.sun.shadow.mapSize.x !== g.shadowSize) {
      this.sun.shadow.mapSize.set(g.shadowSize, g.shadowSize);
      this.sun.shadow.map?.dispose();
      this.sun.shadow.map = null;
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
    this.scene.add(player.root);
    this.characters.push(player);
    this.player = player;
    this.cameraRig.yaw = player.root.rotation.y + Math.PI;
    this.cameraRig.update(0, player.root.position, true);
  }

  /** Adds an enemy at a place, facing a direction (radians). */
  async addEnemy(
    enemy: Enemy,
    position: THREE.Vector3,
    rotY: number,
  ): Promise<void> {
    await enemy.loadAll();
    enemy.setSpawn(position, rotY);
    this.scene.add(enemy.root);
    this.characters.push(enemy);
    this.enemies.push(enemy);
  }

  get hero(): Player | null {
    return this.player;
  }

  /** "Try again": everyone back to the start with full life. */
  resetFight(): void {
    this.player?.reset();
    for (const e of this.enemies) e.reset();
    this.fightOver = false;
    this.winTimer = 0;
    if (this.player) {
      this.cameraRig.yaw = this.player.root.rotation.y + Math.PI;
      this.cameraRig.update(0, this.player.root.position, true);
    }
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
    if (!this.paused) {
      if (this.player) {
        const m = this.input.mouseDelta();
        this.cameraRig.rotate(m.x, m.y, this.input.wheelDelta());
        this.player.control(
          dt,
          this.input,
          this.cameraRig,
          this.world,
          this.enemies,
        );
        for (const e of this.enemies) e.think(dt, this.player, this.world);
        this.keepApart();
        this.updateFight(dt);
        this.cameraRig.update(dt, this.player.root.position);
      }
      for (const c of this.characters) c.update(dt);
    }
    this.input.endFrame();
    this.renderer.render(this.scene, this.camera);
  };

  /** Runs every fighter's timers and checks which punches land. */
  private updateFight(dt: number): void {
    const player = this.player!;
    const fighters: Fighter[] = [player, ...this.enemies];
    for (const attacker of fighters) {
      const attack = attacker.combatUpdate(dt);
      if (!attack) continue;
      const targets: Fighter[] =
        attacker === player ? [...this.enemies] : [player];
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
        if (attack.reaction !== "knockdown") break; // a punch hits one man, a kick can hit two
      }
    }

    if (this.fightOver) return;
    if (player.isDead) {
      this.fightOver = true;
      this.onPlayerDeath?.();
    } else if (this.enemies.length > 0 && this.enemies.every((e) => e.isDead)) {
      this.winTimer += dt;
      if (this.winTimer > 1.5) {
        this.fightOver = true;
        player.health.refill(); // mission done: life full again
        this.onFightWon?.();
      }
    }
  }

  /** Fighters standing on each other get pushed apart. */
  private keepApart(): void {
    const all: Fighter[] = [this.player!, ...this.enemies].filter(
      (f) => !f.isDead,
    );
    const minDist = 0.75;
    const d = new THREE.Vector3();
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

  /** Puts the game back to how it was when the save was made. */
  loadSaveState(save: SaveData): void {
    this.chapter = save.chapter;
    this.mission = save.mission;
    const p = this.player?.root;
    if (p) {
      p.position.set(save.player.x, save.player.y, save.player.z);
      p.rotation.y = save.player.rotY;
      this.cameraRig.yaw = p.rotation.y + Math.PI;
      this.cameraRig.update(0, p.position, true);
    }
  }

  private resize = (): void => {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  /** Frees GPU memory and listeners when the game closes. */
  dispose(): void {
    this.renderer.setAnimationLoop(null);
    this.input.dispose();
    this.unsubscribe();
    window.removeEventListener("resize", this.resize);
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
