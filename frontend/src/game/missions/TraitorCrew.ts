import { NAMES } from "../../cinematic/script";
import { Character } from "../../entities/Character";
import { Crew } from "./Crew";

/** Two of mission ট: the ironmonger, and মন্টু, whom Moti Sardar sends to the secret meeting. */
export class TraitorCrew extends Crew {
  readonly ironman = new Character({ model: "ironman", name: NAMES.ironman, height: 1.76 });
  readonly montu = new Character({ model: "goon5", name: NAMES.goon5, height: 1.75 });

  protected get people(): Character[] {
    return [this.ironman, this.montu];
  }

  protected bringAll(): Promise<void>[] {
    return [
      this.bring(this.ironman, ["walk"], { shirt: "#8ba0b4" }),
      this.bring(this.montu, ["walk", "run"], { shirt: "#7a6a3c", lungi: "#8c4a42" }),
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
