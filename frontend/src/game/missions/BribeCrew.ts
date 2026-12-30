import { NAMES } from "../../cinematic/script";
import { Character } from "../../entities/Character";
import { Crew } from "./Crew";

/** Those who come only for mission থ: the contractor, a mason, and the girl who goes over the new bridge. */
export class BribeCrew extends Crew {
  readonly contractor = new Character({ model: "contractor", name: NAMES.contractor, height: 1.71 });
  readonly mason = new Character({ model: "villager", name: NAMES.mason, height: 1.68 });
  readonly girl = new Character({ model: "extras/meye2", height: 1.33 });

  protected get people(): Character[] {
    return [this.contractor, this.mason, this.girl];
  }

  protected bringAll(): Promise<void>[] {
    return [
      this.bring(this.contractor, ["walk", "run"], { Shirt: "#c9a57e", Pants: "#3d3a44" }),
      this.bring(this.mason, ["walk"], { shirt: "#7d8894", lungi: "#5b6b4c", gamcha: "#a8553a" }),
      this.bring(this.girl, ["walk"]),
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
