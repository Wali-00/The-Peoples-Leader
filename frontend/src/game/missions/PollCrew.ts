import { NAMES } from "../../cinematic/script";
import { Character } from "../../entities/Character";
import { Crew } from "./Crew";

/** Those who come only for mission ঢ: Raju on the van, and Moti Sardar with two of his men. */
export class PollCrew extends Crew {
  readonly raju = new Character({ model: "goon6", name: NAMES.goon6, height: 1.83 });
  readonly sardar = new Character({ model: "goon1", name: NAMES.goon1, height: 1.79 });
  readonly men = [new Character({ model: "goon7", height: 1.78 }), new Character({ model: "goon8", height: 1.75 })];

  protected get people(): Character[] {
    return [this.raju, this.sardar, ...this.men];
  }

  protected bringAll(): Promise<void>[] {
    const { raju, sardar, men } = this;
    return [
      this.bring(raju, ["walk", "sit"], { shirt: "#8fa0b2" }),
      this.bring(sardar, ["walk"]),
      this.bring(men[0], ["walk"], { shirt: "#5c6470" }),
      this.bring(men[1], ["walk"], { shirt: "#8a5a3c" }),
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
