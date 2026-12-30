import { NAMES } from "../../cinematic/script";
import { Character } from "../../entities/Character";
import { wearVeil } from "../../world/props/Veil";
import { Crew, WHITE } from "./Crew";

/** Those who come only for mission ন: Raju, two old voters, and Moti Sardar with two men of the night. */
export class MpCrew extends Crew {
  readonly raju = new Character({ model: "goon6", name: NAMES.goon6, height: 1.83 });
  readonly granny = new Character({ model: "granny", name: NAMES.granny, height: 1.5 });
  readonly jakir = new Character({ model: "jakir", name: NAMES.jakir, height: 1.7 });
  readonly sardar = new Character({ model: "goon1", name: NAMES.goon1, height: 1.79 });
  readonly men = [new Character({ model: "goon7", height: 1.78 }), new Character({ model: "goon8", height: 1.75 })];

  protected get people(): Character[] {
    return [this.raju, this.granny, this.jakir, this.sardar, ...this.men];
  }

  protected bringAll(): Promise<void>[] {
    const { raju, granny, jakir, sardar, men } = this;
    return [
      this.bring(raju, ["walk", "sit"], { shirt: "#8fa0b2" }),
      this.bring(granny, ["walk", "sit"], WHITE, true, () => wearVeil(granny, "#d6d2c6")),
      this.bring(jakir, ["walk", "sit"]),
      this.bring(sardar, ["walk"]),
      this.bring(men[0], ["walk"], { shirt: "#2f343b" }),
      this.bring(men[1], ["walk"], { shirt: "#3a2f28" }),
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
}
