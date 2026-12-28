import * as THREE from "three";
import type { Game } from "../../engine/Game";
import type { Enemy } from "../../entities/Enemy";
import type { Player } from "../../entities/Player";
import type { FruitCrate } from "../../world/props/FruitCrate";
import type { BazaarCrew } from "./BazaarCrew";
import { Brawl } from "./Brawl";
import type { Place } from "./Crew";

/** Where the fight on the main road begins. */
export const HERO_START: Place = [19.3, 9.3, Math.PI / 2];
export const MEN_START: Place[] = [
  [22, 9.6, -1.55],
  [22.7, 11, -2],
  [22.8, 7.8, -1.2],
  [24.3, 9.3, -1.55],
];
const MIDDLE = new THREE.Vector3(22, 0, 9);

/** Shanto against Kalu and his men, in the middle of the bazaar. */
export class BazaarFight extends Brawl {
  protected readonly heroStart = HERO_START;
  protected readonly middle = MIDDLE;
  private readonly crew: BazaarCrew;
  private readonly crate: FruitCrate;

  constructor(game: Game, hero: Player, crew: BazaarCrew, crate: FruitCrate) {
    super(game, hero);
    this.crew = crew;
    this.crate = crate;
  }

  protected get men(): Enemy[] {
    return this.crew.men;
  }

  protected lineUp(): void {
    this.men.forEach((man, i) => this.crew.stand(man, MEN_START[i]));
  }

  protected keepClear(at: THREE.Vector3): void {
    this.crate.pushOut(at, 0.3);
    this.crew.pushOut(at, 0.6);
  }

  protected override get hazards(): THREE.Vector3[] {
    return [this.crate.root.position, ...this.crew.keepers.map(({ root }) => root.position.clone())];
  }
}
