import type * as THREE from "three";
import { NAMES } from "../../cinematic/script";
import { Character } from "../../entities/Character";
import { wearVeil } from "../../world/props/Veil";
import type { Game } from "../../engine/Game";
import type { ValopurWorld } from "../../world/valopur/ValopurWorld";
import type { Ward } from "../Ward";
import { Crew, WHITE } from "./Crew";
import { SICKBED } from "./sir";

/** Those who come only for mission ড: the sick professor, two who help Shanto, and Moti Sardar with his men. */
export class SirCrew extends Crew {
  readonly jakir = new Character({ model: "jakir", name: NAMES.jakir, height: 1.7 });
  readonly granny = new Character({ model: "granny", name: NAMES.granny, height: 1.5 });
  readonly raju = new Character({ model: "goon6", name: NAMES.goon6, height: 1.83 });
  readonly secretary = new Character({ model: "secretary", name: NAMES.secretary, height: 1.72 });
  readonly sardar = new Character({ model: "goon1", name: NAMES.goon1, height: 1.79 });
  /** They lie in wait for the form. */
  readonly men = [
    new Character({ model: "goon7", height: 1.78 }),
    new Character({ model: "goon9", height: 1.72 }),
    new Character({ model: "goon8", height: 1.75 }),
  ];
  private readonly ward: Ward;
  /** The blanket and the saline of the professor. */
  private bed: THREE.Object3D | null = null;

  constructor(game: Game, world: ValopurWorld, ward: Ward) {
    super(game, world);
    this.ward = ward;
  }

  protected get people(): Character[] {
    return [this.jakir, this.granny, this.raju, this.secretary, this.sardar, ...this.men];
  }

  protected bringAll(): Promise<void>[] {
    const { jakir, granny, raju, secretary, sardar, men } = this;
    return [
      this.bring(jakir, []),
      this.bring(granny, ["walk"], WHITE, true, () => wearVeil(granny, "#d6d2c6")),
      this.bring(raju, ["walk"], { shirt: "#8fa0b2" }),
      this.bring(secretary, ["walk", "sit"], { shirt: "#a9b8c8", Pants: "#5c564d" }),
      this.bring(sardar, ["walk"]),
      this.bring(men[0], ["walk", "run"], { shirt: "#5c6470" }),
      this.bring(men[1], ["walk", "run"]),
      this.bring(men[2], ["walk", "run"], { shirt: "#8a5a3c" }),
    ];
  }

  protected arrived(): void {
    const { game, world, jakir } = this;
    this.bed = this.ward.tuckIn(world, jakir, { at: SICKBED, turn: 0, blanket: "#8a93a6", drip: true }, 7);
    this.bed.visible = false;
    game.scene.add(this.bed);
  }

  /** Only these are in the village now. */
  show(...who: Character[]): void {
    this.here.clear();
    for (const one of who) this.here.add(one);
    if (this.bed) this.bed.visible = this.here.has(this.jakir);
    this.hideFar();
  }
}
