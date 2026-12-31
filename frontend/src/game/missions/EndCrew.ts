import { NAMES } from "../../cinematic/script";
import type { CharacterId } from "../../engine/AssetLoader";
import { Character } from "../../entities/Character";
import { FaceMask } from "../../world/props/FaceMask";
import { wearVeil } from "../../world/props/Veil";
import { Crew, type Dye, WHITE } from "./Crew";

/** The men of Moti Sardar who do his work at night. */
const MEN: { model: CharacterId; height: number; dye: Dye }[] = [
  { model: "goon7", height: 1.78, dye: { shirt: "#2f343b" } },
  { model: "goon8", height: 1.75, dye: { shirt: "#3a2f28" } },
  { model: "goon9", height: 1.77, dye: { shirt: "#26302b" } },
];

/** Those who come only for mission প: Raju, the old widow, Moti Sardar, his three men and two policemen. */
export class EndCrew extends Crew {
  readonly raju = new Character({ model: "goon6", name: NAMES.goon6, height: 1.83 });
  readonly granny = new Character({ model: "granny", name: NAMES.granny, height: 1.5 });
  readonly sardar = new Character({ model: "goon1", name: NAMES.goon1, height: 1.79 });
  readonly men = MEN.map(({ model, height }) => new Character({ model, height }));
  /** They come when it is too late. */
  readonly police = [
    new Character({ model: "police1", height: 1.78 }),
    new Character({ model: "police2", height: 1.74 }),
  ];
  private readonly masks: FaceMask[] = [];

  protected get people(): Character[] {
    return [this.raju, this.granny, this.sardar, ...this.men, ...this.police];
  }

  protected bringAll(): Promise<void>[] {
    const { raju, granny, sardar, men, police, masks } = this;
    return [
      this.bring(raju, ["walk", "run", "death_backward"], { shirt: "#8fa0b2" }),
      this.bring(granny, ["walk", "sit"], WHITE, true, () => wearVeil(granny, "#d6d2c6")),
      this.bring(sardar, ["walk"]),
      ...police.map((one) => this.bring(one, ["walk"])),
      ...men.map((man, i) =>
        this.bring(man, ["walk", "run"], MEN[i].dye, false, () => {
          masks[i] = new FaceMask(man, "black");
        }),
      ),
    ];
  }

  protected arrived(): void {
    // the mission shows them when it needs them
  }

  /** Only these are in the village now. */
  show(...who: Character[]): void {
    this.here.clear();
    for (const one of who) this.here.add(one);
    this.hideFar();
  }

  /** Nobody shall know who they are. */
  set masked(on: boolean) {
    for (const mask of this.masks) mask.on = on;
  }
}
