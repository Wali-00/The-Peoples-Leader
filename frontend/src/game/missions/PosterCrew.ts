import { NAMES } from "../../cinematic/script";
import { Character } from "../../entities/Character";
import { Crew } from "./Crew";

/** Those who have to do with the false posters: a villager who doubts, the printer, and Babu. */
export class PosterCrew extends Crew {
  readonly villager = new Character({ model: "villager", name: NAMES.villager, height: 1.69 });
  readonly printer = new Character({ model: "printer", name: NAMES.printer, height: 1.66 });
  /** বাবু, one of the four at the camp fire; Moti Sardar has sent him. */
  readonly babu = new Character({ model: "goon3", name: NAMES.goon3, height: 1.74 });

  protected get people(): Character[] {
    return [this.villager, this.printer, this.babu];
  }

  protected bringAll(): Promise<void>[] {
    return [
      this.bring(this.villager, ["walk"], { shirt: "#8a7a5c", lungi: "#4c6070", gamcha: "#9a4a3a" }),
      this.bring(this.printer, ["walk"], { shirt: "#8c9488", panjabi: "#8c9488", lungi: "#5a4a52" }),
      this.bring(this.babu, ["walk", "run"], { shirt: "#3f5a4a" }),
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
