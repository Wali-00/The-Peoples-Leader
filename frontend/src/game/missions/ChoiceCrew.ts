import { NAMES } from "../../cinematic/script";
import { Character } from "../../entities/Character";
import { Crew } from "./Crew";

/** Those who come only for mission ত: the secretary, and the girl on the bridge of bamboo. */
export class ChoiceCrew extends Crew {
  readonly secretary = new Character({ model: "secretary", name: NAMES.secretary, height: 1.72 });
  readonly girl = new Character({ model: "extras/meye2", height: 1.33 });

  protected get people(): Character[] {
    return [this.secretary, this.girl];
  }

  protected bringAll(): Promise<void>[] {
    return [
      this.bring(this.secretary, ["walk", "sit"], { shirt: "#a9b8c8", Pants: "#5c564d" }),
      this.bring(this.girl, ["walk", "crouch"]),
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
