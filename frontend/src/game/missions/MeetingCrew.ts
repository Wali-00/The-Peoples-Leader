import { NAMES } from "../../cinematic/script";
import { Character } from "../../entities/Character";
import { wearVeil } from "../../world/props/Veil";
import { Crew, type Dye } from "./Crew";

/** An old widow wears plain white cloth. */
const WHITE: Dye = {
  panjabi: "#cdc8bb",
  shirt: "#cdc8bb",
  pants: "#c4bfb2",
  collar: "#c4bfb2",
  orna: "#dcd8cd",
};

/** Two whom one sees only at the first meeting: an old woman, and a man who wants to go home. */
export class MeetingCrew extends Crew {
  readonly granny = new Character({ model: "granny", name: NAMES.granny, height: 1.5 });
  readonly villager = new Character({ model: "villager", name: NAMES.villager, height: 1.69 });

  protected get people(): Character[] {
    return [this.granny, this.villager];
  }

  protected bringAll(): Promise<void>[] {
    return [
      this.bring(this.granny, ["walk", "sit"], WHITE, true, () => wearVeil(this.granny, "#d6d2c6")),
      this.bring(this.villager, ["walk", "sit"], { shirt: "#6d7f63", lungi: "#7a4a44", gamcha: "#8a6a3a" }),
    ];
  }

  protected arrived(): void {
    // the film shows them
  }

  show(on: boolean): void {
    for (const who of this.people) {
      if (on) this.here.add(who);
      else this.here.delete(who);
    }
    this.hideFar();
  }
}
