import { NAMES } from "../../cinematic/script";
import { Character } from "../../entities/Character";
import { Enemy } from "../../entities/Enemy";
import { Crew, type Place, type Rough } from "./Crew";

/** The thieves: two men of Moti Sardar. */
const MEN: Rough[] = [
  {
    options: { model: "goon7", height: 1.78, maxHealth: 70, death: "forward" },
    temper: { strength: 1.2, pause: [2.4, 2], kicks: 0.16, blocks: 0.24 },
    dye: { shirt: "#5c6470" },
  },
  {
    options: { model: "goon8", height: 1.75, maxHealth: 60, death: "front" },
    temper: { strength: 1.1, pause: [2.6, 2.2], kicks: 0.1, blocks: 0.18 },
    dye: { shirt: "#8a5a3c" },
  },
];

/** Those who come only for mission ধ: the secretary, Moti Sardar and his two thieves. */
export class FileCrew extends Crew {
  readonly secretary = new Character({ model: "secretary", name: NAMES.secretary, height: 1.72 });
  readonly sardar = new Character({ model: "goon1", name: NAMES.goon1, height: 1.79 });
  readonly men: Enemy[] = MEN.map(({ options }) => new Enemy(options));

  protected get people(): Character[] {
    return [this.secretary, this.sardar, ...this.men];
  }

  protected bringAll(): Promise<void>[] {
    return [
      this.bring(this.secretary, ["walk"], { shirt: "#a9b8c8", Pants: "#5c564d" }),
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

  /** He waits for the film, on his feet, whatever a fight has done to him. */
  line(man: Enemy, place: Place): void {
    man.reset();
    man.setOrders("film");
    this.stand(man, place);
  }
}
