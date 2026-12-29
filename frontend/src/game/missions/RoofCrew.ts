import { NAMES } from "../../cinematic/script";
import { Character } from "../../entities/Character";
import { Crew } from "./Crew";

/** Two who come for the roof of the school: the ironmonger, and a villager who is a carpenter. */
export class RoofCrew extends Crew {
  readonly ironman = new Character({ model: "ironman", name: NAMES.ironman, height: 1.76 });
  readonly villager = new Character({ model: "villager", name: NAMES.villager, height: 1.69 });

  protected get people(): Character[] {
    return [this.ironman, this.villager];
  }

  protected bringAll(): Promise<void>[] {
    return [
      this.bring(this.ironman, ["walk"], { shirt: "#8ba0b4" }),
      this.bring(this.villager, ["walk", "crouch"], { shirt: "#8a7a5c", lungi: "#4c6070", gamcha: "#9a4a3a" }),
    ];
  }

  protected arrived(): void {
    // each step shows those whom it needs
  }

  /** Only these are in the village now. */
  show(...who: Character[]): void {
    this.here.clear();
    for (const one of who) this.here.add(one);
    this.hideFar();
  }
}
