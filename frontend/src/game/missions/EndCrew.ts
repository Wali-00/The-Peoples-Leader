import { NAMES } from "../../cinematic/script";
import { Character } from "../../entities/Character";
import { Enemy } from "../../entities/Enemy";
import { wearVeil } from "../../world/props/Veil";
import { Crew, type Place, type Rough, WHITE } from "./Crew";

/** Two men of Moti Sardar guard Mitu. */
const MEN: Rough[] = [
  {
    options: { model: "goon7", height: 1.78, maxHealth: 80, death: "forward" },
    temper: { strength: 1.3, pause: [2.2, 1.8], kicks: 0.18, blocks: 0.26 },
    dye: { shirt: "#2f343b" },
  },
  {
    options: { model: "goon8", height: 1.75, maxHealth: 70, death: "front" },
    temper: { strength: 1.2, pause: [2.4, 2], kicks: 0.12, blocks: 0.2 },
    dye: { shirt: "#3a2f28" },
  },
];

/** Those who come only for mission প: Raju, the old widow, the professor, Moti Sardar and his two men. */
export class EndCrew extends Crew {
  readonly raju = new Character({ model: "goon6", name: NAMES.goon6, height: 1.83 });
  readonly granny = new Character({ model: "granny", name: NAMES.granny, height: 1.5 });
  readonly jakir = new Character({ model: "jakir", name: NAMES.jakir, height: 1.7 });
  readonly sardar = new Character({ model: "goon1", name: NAMES.goon1, height: 1.79 });
  readonly men: Enemy[] = MEN.map(({ options }) => new Enemy(options));

  protected get people(): Character[] {
    return [this.raju, this.granny, this.jakir, this.sardar, ...this.men];
  }

  protected bringAll(): Promise<void>[] {
    const { raju, granny, jakir, sardar, men } = this;
    return [
      this.bring(raju, ["walk", "run", "sit"], { shirt: "#8fa0b2" }),
      this.bring(granny, ["walk", "sit"], WHITE, true, () => wearVeil(granny, "#d6d2c6")),
      this.bring(jakir, ["walk", "sit"]),
      this.bring(sardar, ["walk"]),
      ...men.map(async (man, i) => {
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

  /** He stands in a film, whatever a fight has done to him. */
  line(man: Enemy, place: Place): void {
    man.reset();
    man.setOrders("film");
    this.stand(man, place);
  }
}
