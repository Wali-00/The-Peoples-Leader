import * as THREE from "three";
import type { ClipName } from "../../engine/AssetLoader";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import { Enemy, type Temper } from "../../entities/Enemy";
import type { FighterOptions } from "../../entities/Fighter";
import type { ValopurWorld } from "../../world/valopur/ValopurWorld";
import type { Point } from "../../world/valopur/plan";

/** Other clothes than somebody wears elsewhere: the name of a piece or of its material, and its tint. */
export type Dye = Record<string, string>;

/** An old widow wears plain white cloth. */
export const WHITE: Dye = {
  panjabi: "#cdc8bb",
  shirt: "#cdc8bb",
  pants: "#c4bfb2",
  collar: "#c4bfb2",
  orna: "#dcd8cd",
};

/** Somebody Shanto fights in a mission. */
export interface Rough {
  options: FighterOptions;
  temper: Temper;
  dye: Dye;
}

/** From here on nobody is drawn. */
const SEEN = 90;

/**
 * People whom only one mission brings to the village. They are loaded when it needs them,
 * and stay out of sight until it shows them.
 */
export abstract class Crew {
  protected readonly game: Game;
  protected readonly world: ValopurWorld;
  protected ready = false;
  /** Those who are in the village now. */
  protected readonly here = new Set<Character>();
  private loading: Promise<void> | null = null;
  private readonly tmp = new THREE.Vector3();

  constructor(game: Game, world: ValopurWorld) {
    this.game = game;
    this.world = world;
  }

  protected abstract get people(): Character[];

  /** Loads one of them after the other; see `bring`. */
  protected abstract bringAll(): Promise<void>[];

  /** Loads the people, only once; nobody sees them before they are shown. */
  load(): Promise<void> {
    this.loading ??= Promise.all(this.bringAll()).then(() => {
      this.ready = true;
      this.arrived();
      this.hideFar();
    });
    return this.loading;
  }

  get loaded(): boolean {
    return this.ready;
  }

  /** Everybody is loaded: whoever is wanted already takes his place. */
  protected abstract arrived(): void;

  /** Loads one of them. plain = the coloured clothes have no pattern; more = puts on what he also wears. */
  protected async bring(
    who: Character,
    clips: ClipName[],
    colors: Dye = {},
    plain = false,
    more?: () => void,
  ): Promise<void> {
    const { game, world } = this;
    who.resting = true;
    who.root.visible = false;
    if (who instanceof Enemy) await game.addEnemy(who, who.root.position, 0, clips);
    else await game.addCharacter(who, clips);
    dye(who, colors, plain);
    more?.();
    world.air.follow(who.root);
    world.lightBy(who.root);
  }

  put(who: Character, [x, z]: Point, turned: number): void {
    who.root.position.set(x, this.game.groundAt(x, z), z);
    who.root.rotation.set(0, turned, 0);
    who.going = 0;
  }

  /** He lies on the ground as he has fallen, with the middle of his body at this place. */
  lay(who: Character, [x, z]: Point, turned: number): void {
    this.put(who, [x, z], turned);
    who.root.updateMatrixWorld(true);
    const hips = who.pose.worldPosition("Hips", this.tmp);
    who.root.position.x += x - hips.x;
    who.root.position.z += z - hips.z;
  }

  /** He sits up a little and leans on one hand; he cannot stand any more. */
  prop(who: Character, at: Point, turned: number, moment: number): void {
    this.put(who, at, turned);
    who.play("getup", 0, true, true);
    who.setAnimationTime(moment);
    who.setAnimationSpeed(0);
  }

  /** Behind a cut: he stands there, whatever he has done before. */
  stand(who: Character, [x, z, turned]: Place): void {
    who.play("idle", 0);
    who.setAnimationSpeed(1);
    this.put(who, [x, z], turned);
  }

  /** Every frame: who is far away needs no work. */
  hideFar(): void {
    const { camera } = this.game;
    if (!this.ready) return;
    for (const who of this.people) {
      const seen = this.here.has(who) && camera.position.distanceTo(who.root.position) < SEEN;
      who.root.visible = seen;
      who.resting = !seen;
    }
  }
}

/** Where somebody stands, and the way he looks. */
export type Place = [x: number, z: number, turned: number];

/** Clothes get another colour; the pattern of the cloth stays, unless they are plain. */
function dye(who: Character, colors: Dye, plain: boolean): void {
  who.root.traverse((o) => {
    const mesh = o as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
    if (!mesh.isMesh || Array.isArray(mesh.material)) return;
    const color = colors[mesh.name] ?? colors[mesh.material.name];
    if (!color) return;
    mesh.material = mesh.material.clone();
    mesh.material.color.set(color);
    if (plain) mesh.material.map = null;
    else mesh.material.color.multiplyScalar(1.6);
  });
  who.dressed();
}
