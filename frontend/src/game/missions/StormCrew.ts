import { NAMES } from "../../cinematic/script";
import { Character } from "../../entities/Character";
import { wearVeil } from "../../world/props/Veil";
import { Crew, WHITE } from "./Crew";

/** Two whom the storm brings into the story: the granny, who cooks in the school, and a man on a roof. */
export class StormCrew extends Crew {
  readonly granny = new Character({ model: "granny", name: NAMES.granny, height: 1.5 });
  readonly villager = new Character({ model: "villager", name: NAMES.villager, height: 1.69 });

  protected get people(): Character[] {
    return [this.granny, this.villager];
  }

  protected bringAll(): Promise<void>[] {
    return [
      this.bring(this.granny, ["walk", "sit"], WHITE, true, () => wearVeil(this.granny, "#d6d2c6")),
      this.bring(this.villager, ["walk", "sit"], { shirt: "#8a7a5c", lungi: "#4c6070", gamcha: "#9a4a3a" }),
    ];
  }

  protected arrived(): void {
    // each scene shows those whom it needs
  }

  /** Only these are in the village now. */
  show(...who: Character[]): void {
    this.here.clear();
    for (const one of who) this.here.add(one);
    this.hideFar();
  }
}
