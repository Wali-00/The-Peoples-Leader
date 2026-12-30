import { NAMES } from "../../cinematic/script";
import { Character } from "../../entities/Character";
import { wearVeil } from "../../world/props/Veil";
import { Crew, WHITE } from "./Crew";

/** Those who come only for mission ঠ: the grandmother and the ironmonger, and Moti Sardar with his men. */
export class PeaceCrew extends Crew {
  readonly granny = new Character({ model: "granny", name: NAMES.granny, height: 1.5 });
  readonly ironman = new Character({ model: "ironman", name: NAMES.ironman, height: 1.76 });
  readonly sardar = new Character({ model: "goon1", name: NAMES.goon1, height: 1.79 });
  readonly raju = new Character({ model: "goon6", name: NAMES.goon6, height: 1.83, prop: "lathi" });
  /** They throw the stones, and at the end they stand behind Moti Sardar. */
  readonly men = [
    new Character({ model: "goon7", height: 1.78 }),
    new Character({ model: "goon9", height: 1.72 }),
    new Character({ model: "goon8", height: 1.75 }),
  ];

  protected get people(): Character[] {
    return [this.granny, this.ironman, this.sardar, this.raju, ...this.men];
  }

  protected bringAll(): Promise<void>[] {
    const { granny, ironman, sardar, raju, men } = this;
    return [
      this.bring(granny, ["walk"], WHITE, true, () => wearVeil(granny, "#d6d2c6")),
      this.bring(ironman, ["walk"], { shirt: "#8ba0b4" }),
      this.bring(sardar, ["walk"]),
      this.bring(raju, ["walk"], { shirt: "#8fa0b2" }),
      this.bring(men[0], ["walk", "run"], { shirt: "#5c6470" }),
      this.bring(men[1], ["walk", "run"]),
      this.bring(men[2], ["walk", "run"], { shirt: "#8a5a3c" }),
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
