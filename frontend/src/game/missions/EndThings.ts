import * as THREE from "three";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { HeroClothes } from "../../entities/HeroClothes";
import { Blood } from "../../world/props/Blood";
import type { CampFire } from "../../world/props/CampFire";
import { DriftingGamcha } from "../../world/props/DriftingGamcha";
import { FaceMask } from "../../world/props/FaceMask";
import { NightCar } from "../../world/props/NightCar";
import type { Phone } from "../../world/props/Phone";
import { TiedChair } from "../../world/props/TiedChair";
import type { VideoCamera } from "../../world/props/VideoCamera";
import { Knife, Pistol } from "../../world/props/Weapons";
import { WrappedRifle } from "../../world/props/WrappedRifle";
import type { ValopurWorld } from "../../world/valopur/ValopurWorld";

/** What other missions have made, and this one needs once more. */
export interface Borrowed {
  /** The camera of Mitu. */
  camera: VideoCamera;
  fire: CampFire;
  phone: Phone;
  /** Everything that Shanto can wear. */
  clothes: HeroClothes;
}

/** Everything that mission প brings to the village. */
export class EndThings {
  readonly camera: VideoCamera;
  readonly fire: CampFire;
  readonly phone: Phone;
  readonly clothes: HeroClothes;
  readonly car: NightCar;
  readonly chair: TiedChair;
  readonly blood: Blood;
  readonly knife = new Knife();
  readonly pistol = new Pistol();
  /** Over the mouth of Mitu. */
  readonly gag: FaceMask;
  /** Where the gamcha of Kalu floats; null = it is not there. */
  floats: THREE.Vector3 | null = null;
  private readonly gamcha = new DriftingGamcha();
  private readonly rifle = new WrappedRifle();

  static async bring(game: Game, world: ValopurWorld, mitu: Character, borrowed: Borrowed): Promise<EndThings> {
    return new EndThings(game, world, mitu, borrowed, await NightCar.load((x, z) => world.ground(x, z)));
  }

  private constructor(game: Game, world: ValopurWorld, mitu: Character, borrowed: Borrowed, car: NightCar) {
    ({ camera: this.camera, fire: this.fire, phone: this.phone, clothes: this.clothes } = borrowed);
    this.car = car;
    this.chair = new TiedChair(world.surfaces);
    this.blood = new Blood((x, z) => world.ground(x, z));
    this.gag = new FaceMask(mitu, "gag");
    const { chair, blood, knife, pistol, gamcha, rifle } = this;
    for (const { root } of [car, chair, blood, knife, pistol, gamcha, rifle]) {
      game.scene.add(root);
      world.air.follow(root);
    }
    game.world.addObstacle(chair);
  }

  /** The long bundle stands beside this man; null = nobody has it. */
  stands(who: Character | null): void {
    this.rifle.holder = who;
  }

  /** After everybody moved. */
  finish(dt: number): void {
    const { gamcha, floats, rifle, knife, pistol, blood } = this;
    gamcha.root.visible = floats !== null;
    if (floats) {
      // the river takes it along
      floats.z += dt * 0.11;
      gamcha.float(dt, floats);
    }
    rifle.finish();
    knife.finish();
    pistol.finish();
    pistol.update(dt);
    blood.finish(dt);
  }

  clear(): void {
    this.floats = null;
    this.gamcha.root.visible = this.car.root.visible = this.chair.root.visible = this.phone.root.visible = false;
    this.knife.holder = this.pistol.holder = null;
    this.stands(null);
    this.gag.on = false;
    this.fire.gather(null);
    this.blood.clear();
    this.finish(0);
  }

  dispose(): void {
    for (const thing of [this.car, this.chair, this.blood, this.knife, this.pistol, this.gag, this.gamcha, this.rifle]) thing.dispose();
  }
}
