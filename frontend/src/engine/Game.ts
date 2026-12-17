import * as THREE from "three";
import { Character } from "../entities/Character";
import {
  GRAPHICS,
  SettingsManager,
  type Settings,
} from "../game/SettingsManager";
import type { SaveData } from "../game/SaveManager";

/**
 * Owns the 3D renderer, scene, camera and the game loop.
 * Part 2: follows the graphics/FPS settings, can pause, and can
 * give or restore the state that a save file needs.
 */
export class Game {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(50, 1, 0.1, 200);
  private readonly renderer: THREE.WebGLRenderer;
  private readonly container: HTMLElement;
  private readonly sun = new THREE.DirectionalLight("#fff1dd", 2.2);
  private readonly characters: Character[] = [];
  private player: Character | null = null;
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

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(60, 60),
      new THREE.MeshStandardMaterial({ color: "#4a4d52", roughness: 0.9 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    this.camera.position.set(0, 1.6, 4);
    this.camera.lookAt(0, 1, 0);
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

  /** Adds a character to the world and starts its idle animation. */
  async addCharacter(character: Character, isPlayer = false): Promise<void> {
    await character.load(["idle", "walk"]);
    character.play("idle");
    this.scene.add(character.root);
    this.characters.push(character);
    if (isPlayer) this.player = character;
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
    if (!this.paused) for (const c of this.characters) c.update(dt);
    this.renderer.render(this.scene, this.camera);
  };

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
    this.unsubscribe();
    window.removeEventListener("resize", this.resize);
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
