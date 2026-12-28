import * as THREE from "three";
import type { Game } from "../../engine/Game";
import type { Enemy } from "../../entities/Enemy";
import type { Player } from "../../entities/Player";
import type { CampFire } from "../../world/props/CampFire";
import { wayTo } from "../steer";
import { Brawl } from "./Brawl";
import type { Place } from "./Crew";
import type { DenCrew } from "./DenCrew";

/** Where the fight begins: Shanto before the fire, and the four men with their backs to it. */
export const HERO_START: Place = [14.2, -95.1, -Math.PI / 2];
export const MEN_START: Place[] = [
  [11.5, -95.2, 1.55],
  [11.9, -93.2, 2.3],
  [11.7, -97.1, 0.85],
  [12.7, -91.9, 2.7],
];

/** Nobody fights between the seats round the fire. */
const HEARTH = 2.35;

/** The fight behind the school: one against four, round a camp fire. */
export class DenFight extends Brawl {
  protected readonly heroStart = HERO_START;
  private readonly crew: DenCrew;
  private readonly fire: CampFire;

  constructor(game: Game, hero: Player, crew: DenCrew, fire: CampFire) {
    super(game, hero);
    this.crew = crew;
    this.fire = fire;
  }

  protected get men(): Enemy[] {
    return this.crew.men;
  }

  protected get middle(): THREE.Vector3 {
    return this.fire.root.position;
  }

  protected lineUp(): void {
    this.crew.standUp(MEN_START);
  }

  protected override get hazards(): THREE.Vector3[] {
    return [0, 1, 2, 3, 4, 5].map((i) =>
      this.middle.clone().add(new THREE.Vector3(Math.sin(i) * 1.2, 0, Math.cos(i) * 1.2)),
    );
  }

  /** The fire is between them: the next point of the way round it. */
  protected override round(from: THREE.Vector3, to: THREE.Vector3): THREE.Vector3 | null {
    const fire = this.middle;
    const [dx, dz] = [to.x - from.x, to.z - from.z];
    const long = dx * dx + dz * dz;
    const k = ((fire.x - from.x) * dx + (fire.z - from.z) * dz) / Math.max(long, 1e-3);
    if (k <= 0 || k >= 1) return null;
    if (Math.hypot(from.x + dx * k - fire.x, from.z + dz * k - fire.z) > HEARTH - 0.15) return null;
    const [now, goal] = [wayTo(fire, from), wayTo(fire, to)];
    const turned = now + (Math.sin(goal - now) < 0 ? -0.8 : 0.8);
    const far = HEARTH + 0.35;
    return new THREE.Vector3(fire.x + Math.sin(turned) * far, from.y, fire.z + Math.cos(turned) * far);
  }

  protected keepClear(at: THREE.Vector3): void {
    const { x, z } = this.middle;
    const [dx, dz] = [at.x - x, at.z - z];
    const far = Math.hypot(dx, dz);
    if (far >= HEARTH || far < 1e-3) return;
    at.x = x + (dx / far) * HEARTH;
    at.z = z + (dz / far) * HEARTH;
  }
}
