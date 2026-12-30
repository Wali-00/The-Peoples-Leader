import * as THREE from "three";
import type { Game } from "../../engine/Game";
import type { Enemy } from "../../entities/Enemy";
import type { Player } from "../../entities/Player";
import type { CampFire } from "../../world/props/CampFire";
import type { RiceVan } from "../../world/props/RiceVan";
import type { TiedChair } from "../../world/props/TiedChair";
import { Brawl } from "./Brawl";
import type { Place } from "./Crew";
import type { EndCrew } from "./EndCrew";

export const HERO_START: Place = [57.4, -75.6, Math.PI];
export const MEN_START: Place[] = [
  [56.0, -79.6, 0.3],
  [59.0, -79.4, -0.35],
];
const MIDDLE = new THREE.Vector3(57.4, 0, -78);

/** Shanto against the two who guard Mitu, in the yard of the old house. */
export class EndFight extends Brawl {
  protected readonly heroStart = HERO_START;
  protected readonly middle = MIDDLE;
  private readonly crew: EndCrew;
  private readonly chair: TiedChair;
  private readonly fire: CampFire;
  private readonly van: RiceVan;

  constructor(game: Game, hero: Player, crew: EndCrew, chair: TiedChair, fire: CampFire, van: RiceVan) {
    super(game, hero);
    this.crew = crew;
    this.chair = chair;
    this.fire = fire;
    this.van = van;
  }

  protected get men(): Enemy[] {
    return this.crew.men;
  }

  protected lineUp(): void {
    this.men.forEach((man, i) => this.crew.stand(man, MEN_START[i]));
  }

  protected keepClear(at: THREE.Vector3): void {
    for (const thing of [this.chair, this.fire, this.van]) thing.pushOut(at, 0.36);
  }

  protected override get hazards(): THREE.Vector3[] {
    const { chair, fire, van } = this;
    return [chair.root.position.clone(), ...[0, 1, 2, 3].map((i) => fire.seat(i).at.setY(0)), fire.root.position.clone()]
      .concat([-1, 0, 1.4].map((z) => van.root.localToWorld(new THREE.Vector3(0, 0, z)).setY(0)));
  }
}
