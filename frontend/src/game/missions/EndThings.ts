import * as THREE from "three";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import { DriftingGamcha } from "../../world/props/DriftingGamcha";
import { Lantern } from "../../world/props/Lantern";
import type { VideoCamera } from "../../world/props/VideoCamera";
import { TiedChair } from "../../world/props/TiedChair";
import { TyreMarks } from "../../world/props/TyreMarks";
import { WrappedRifle } from "../../world/props/WrappedRifle";
import type { ValopurWorld } from "../../world/valopur/ValopurWorld";
import { Action } from "./FilmScene";
import { WHEELS } from "./end";
import { carryBefore } from "./gestures";

/** So many people hold a lantern in the last night. */
export const LANTERNS = 19;

/** Everything that mission প brings to the village. */
export class EndThings {
  readonly chair: TiedChair;
  readonly marks: TyreMarks;
  /** The camera of Mitu. */
  readonly camera: VideoCamera;
  /** Where the gamcha of Kalu floats; null = it is not there. */
  floats: THREE.Vector3 | null = null;
  readonly raised = new Action();
  private readonly gamcha = new DriftingGamcha();
  private readonly rifle: WrappedRifle;
  private readonly lanterns: Lantern[];
  private bearers: Character[] = [];
  private time = 0;

  constructor(game: Game, world: ValopurWorld, camera: VideoCamera) {
    this.camera = camera;
    this.chair = new TiedChair(world.surfaces);
    this.marks = new TyreMarks(WHEELS, (x, z) => world.ground(x, z));
    this.rifle = new WrappedRifle();
    this.lanterns = Array.from({ length: LANTERNS }, () => new Lantern(world.surfaces));
    const { chair, marks, gamcha, rifle, lanterns } = this;
    for (const { root } of [chair, marks, gamcha, rifle, ...lanterns]) {
      game.scene.add(root);
      world.air.follow(root);
    }
    game.world.addObstacle(chair);
  }

  /** The long bundle stands beside this man; null = nobody has it. */
  stands(who: Character | null): void {
    this.rifle.holder = who;
  }

  /** Everybody here has a lantern in his right hand. */
  carried(by: Character[]): void {
    this.bearers = by.slice(0, LANTERNS);
    this.lanterns.forEach((lantern, i) => {
      lantern.root.visible = lantern.burning = i < this.bearers.length;
    });
  }

  /** After everybody moved. */
  finish(dt: number): void {
    const { gamcha, floats, rifle, lanterns } = this;
    this.time += dt;
    gamcha.root.visible = floats !== null;
    if (floats) {
      // the river takes it along
      floats.z += dt * 0.11;
      gamcha.float(dt, floats);
    }
    rifle.finish();
    const up = this.raised.update(dt, 1.6);
    this.bearers.forEach((who, i) => {
      // nobody lifts it at the same moment, and not equally high
      const own = 0.36 + ((i * 7) % 5) * 0.05;
      const high = own + (1.02 - own) * THREE.MathUtils.smoothstep(up, ((i * 3) % 7) * 0.05, 0.7 + ((i * 3) % 7) * 0.04);
      lanterns[i].hang(carryBefore(who, high), who.root.rotation.y);
      lanterns[i].root.rotation.z = Math.sin(this.time * 1.9 + i) * 0.05;
    });
  }

  clear(): void {
    this.floats = null;
    this.gamcha.root.visible = false;
    this.stands(null);
    this.rifle.finish();
    this.carried([]);
    this.raised.stop();
  }

  dispose(): void {
    for (const thing of [this.chair, this.marks, this.gamcha, this.rifle, ...this.lanterns]) thing.dispose();
  }
}
