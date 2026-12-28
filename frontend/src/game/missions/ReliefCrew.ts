import { NAMES } from "../../cinematic/script";
import { Character } from "../../entities/Character";
import { wearVeil } from "../../world/props/Veil";
import { Crew, WHITE } from "./Crew";

/** Those who have to do with the rice of the relief, and two who wait for it. */
export class ReliefCrew extends Crew {
  readonly granny = new Character({ model: "granny", name: NAMES.granny, height: 1.5 });
  readonly villager = new Character({ model: "villager", name: NAMES.villager, height: 1.69 });
  readonly secretary = new Character({ model: "secretary", name: NAMES.secretary, height: 1.72 });
  readonly chairman = new Character({ model: "chairman", name: NAMES.chairman, height: 1.73 });
  readonly dealer = new Character({ model: "dealer", name: NAMES.dealer, height: 1.7 });
  readonly vanman = new Character({ model: "vanman", name: NAMES.vanman, height: 1.66 });

  protected get people(): Character[] {
    const { granny, villager, secretary, chairman, dealer, vanman } = this;
    return [granny, villager, secretary, chairman, dealer, vanman];
  }

  protected bringAll(): Promise<void>[] {
    return [
      this.bring(this.granny, ["walk", "sit"], WHITE, true, () => wearVeil(this.granny, "#d6d2c6")),
      this.bring(this.villager, ["walk"], { shirt: "#6d7f63", lungi: "#7a4a44", gamcha: "#8a6a3a" }),
      this.bring(this.secretary, ["walk", "sit"], { shirt: "#a9b8c8", Pants: "#5c564d" }),
      this.bring(this.chairman, ["walk"]),
      this.bring(this.dealer, ["walk"], { panjabi: "#7a6a8c", shirt: "#7a6a8c" }),
      this.bring(this.vanman, ["walk", "sit"], { shirt: "#a08f78", lungi: "#4c6070", gamcha: "#9a4a3a" }),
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
