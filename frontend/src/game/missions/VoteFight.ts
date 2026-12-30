import * as THREE from "three";
import { away } from "../../engine/Collision";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Enemy } from "../../entities/Enemy";
import type { Player } from "../../entities/Player";
import type { VotePlace } from "../../world/props/VotePlace";
import type { Point } from "../../world/valopur/plan";
import { Brawl } from "./Brawl";
import type { Place } from "./Crew";
import type { VoteCrew } from "./VoteCrew";

/** Where the fight for the ballot box begins. */
export const HERO_START: Place = [-1.4, -57.6, Math.PI / 2];
export const MEN_START: Place[] = [
  [2.9, -57.8, -1.55],
  [4.1, -56.2, -1.75],
  [4.2, -59, -1.35],
];
/** Kalu and Raju keep the box safe behind him. */
export const GUARDS: { kalu: Point; raju: Point } = { kalu: [-3.1, -60.4], raju: [-3.1, -64.1] };
const MIDDLE = new THREE.Vector3(1, 0, -56);

/** Shanto against the men who want to throw the ballot box into the river. */
export class VoteFight extends Brawl {
  protected readonly heroStart = HERO_START;
  protected readonly middle = MIDDLE;
  private readonly crew: VoteCrew;
  private readonly ground: VotePlace;
  private readonly guards: Character[];

  constructor(game: Game, hero: Player, crew: VoteCrew, ground: VotePlace, guards: Character[]) {
    super(game, hero);
    this.crew = crew;
    this.ground = ground;
    this.guards = guards;
  }

  protected get men(): Enemy[] {
    return this.crew.men;
  }

  protected lineUp(): void {
    this.men.forEach((man, i) => this.crew.stand(man, MEN_START[i]));
  }

  protected keepClear(at: THREE.Vector3): void {
    this.ground.pushOut(at, 0.3);
    for (const { root } of this.guards) away(at, root.position.x, root.position.z, 0.6);
  }

  protected override get hazards(): THREE.Vector3[] {
    return [...this.ground.corners, ...this.guards.map(({ root }) => root.position.clone())];
  }
}
