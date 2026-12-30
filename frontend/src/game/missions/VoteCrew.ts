import { NAMES } from "../../cinematic/script";
import { Character } from "../../entities/Character";
import { Enemy } from "../../entities/Enemy";
import { Crew, type Place, type Rough } from "./Crew";

/** The men of Moti Sardar: first they vote with false names, then they come for the ballot box. */
const MEN: Rough[] = [
  {
    options: { model: "goon7", height: 1.78, maxHealth: 60, death: "forward" },
    temper: { strength: 1.1, pause: [2.8, 2.3], kicks: 0.14, blocks: 0.2 },
    dye: { shirt: "#5c6470" },
  },
  {
    options: { model: "goon9", height: 1.72, maxHealth: 50, death: "headshot" },
    temper: { strength: 1, pause: [3, 2.5], kicks: 0.08, blocks: 0.14 },
    dye: {},
  },
  {
    options: { model: "goon8", height: 1.75, maxHealth: 50, death: "front" },
    temper: { strength: 1, pause: [3, 2.6], kicks: 0.06, blocks: 0.14 },
    dye: { shirt: "#8a5a3c" },
  },
];

/** Those who come only for mission ণ: Raju, and Moti Sardar with three of his men. */
export class VoteCrew extends Crew {
  readonly raju = new Character({ model: "goon6", name: NAMES.goon6, height: 1.83 });
  readonly sardar = new Character({ model: "goon1", name: NAMES.goon1, height: 1.79 });
  readonly men: Enemy[] = MEN.map(({ options }) => new Enemy(options));

  protected get people(): Character[] {
    return [this.raju, this.sardar, ...this.men];
  }

  protected bringAll(): Promise<void>[] {
    return [
      this.bring(this.raju, ["walk", "run"], { shirt: "#8fa0b2" }),
      this.bring(this.sardar, ["walk"]),
      ...this.men.map(async (man, i) => {
        await this.bring(man, ["kick"], MEN[i].dye);
        man.nature = MEN[i].temper;
      }),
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

  leave(who: Character): void {
    this.here.delete(who);
    this.hideFar();
  }

  /** On his feet again, whatever has happened to him in a fight, and he waits for the film. */
  line(man: Enemy, place: Place): void {
    man.reset();
    man.setOrders("film");
    this.stand(man, place);
  }
}
