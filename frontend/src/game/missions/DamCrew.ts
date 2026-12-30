import { NAMES } from "../../cinematic/script";
import { Character } from "../../entities/Character";
import { Crew } from "./Crew";

/** Raju comes to the bank of the river in mission দ; everybody else there lives in the village. */
export class DamCrew extends Crew {
  readonly raju = new Character({ model: "goon6", name: NAMES.goon6, height: 1.83 });

  protected get people(): Character[] {
    return [this.raju];
  }

  protected bringAll(): Promise<void>[] {
    return [this.bring(this.raju, ["walk", "run", "sit"], { shirt: "#8fa0b2" })];
  }

  protected arrived(): void {
    // each scene shows him when it needs him
  }

  show(on: boolean): void {
    if (on) this.here.add(this.raju);
    else this.here.delete(this.raju);
    this.hideFar();
  }
}
