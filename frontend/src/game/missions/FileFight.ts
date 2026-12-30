import * as THREE from "three";
import type { Game } from "../../engine/Game";
import type { Enemy } from "../../entities/Enemy";
import type { Player } from "../../entities/Player";
import type { LockedTrunk } from "../../world/props/LockedTrunk";
import type { RiceVan } from "../../world/props/RiceVan";
import { Brawl } from "./Brawl";
import type { Place } from "./Crew";
import type { FileCrew } from "./FileCrew";

export const HERO_START: Place = [58.2, -81.8, 0];
export const MEN_START: Place[] = [
  [56.6, -77.6, 2.75],
  [60.3, -77.8, -2.65],
];
const MIDDLE = new THREE.Vector3(58, 0, -79);

/** Shanto against the two who have stolen the file, in the yard of the old house. */
export class FileFight extends Brawl {
  protected readonly heroStart = HERO_START;
  protected readonly middle = MIDDLE;
  private readonly crew: FileCrew;
  private readonly trunk: LockedTrunk;
  private readonly van: RiceVan;

  constructor(game: Game, hero: Player, crew: FileCrew, trunk: LockedTrunk, van: RiceVan) {
    super(game, hero);
    this.crew = crew;
    this.trunk = trunk;
    this.van = van;
  }

  protected get men(): Enemy[] {
    return this.crew.men;
  }

  protected lineUp(): void {
    this.men.forEach((man, i) => this.crew.stand(man, MEN_START[i]));
  }

  protected keepClear(at: THREE.Vector3): void {
    this.trunk.pushOut(at, 0.32);
    this.van.pushOut(at, 0.32);
  }

  protected override get hazards(): THREE.Vector3[] {
    const { trunk, van } = this;
    return [-0.4, 0.4].map((x) => trunk.root.position.clone().setX(trunk.root.position.x + x))
      .concat([-1, 0, 1.4].map((z) => van.root.localToWorld(new THREE.Vector3(0, 0, z)).setY(0)));
  }
}
