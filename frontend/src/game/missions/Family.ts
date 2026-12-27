import * as THREE from "three";
import type { Character } from "../../entities/Character";
import type { Townsfolk } from "../Townsfolk";

/** Mitu and her mother wait here, in their living room. */
export const LIVING_ROOM = new THREE.Vector3(-43.6, 0.5, 26.3);
const YARD = new THREE.Vector3(-49.8, 0, 24.5);

/** Mitu and her mother: they stay in their house until a mission calls Mitu. */
export class Family {
  readonly mitu: Character;
  private readonly both: Character[];
  private readonly folk: Townsfolk;
  private indoors = false;

  constructor(folk: Townsfolk) {
    this.folk = folk;
    this.mitu = folk.find("mitu", YARD);
    this.both = [this.mitu, folk.find("apa1", YARD)];
  }

  /** Call this again and again: somebody may be on the way with Shanto just now. */
  stayIn(): void {
    if (this.indoors) return;
    this.indoors = this.both.map((body) => this.folk.goInside(body, LIVING_ROOM)).every(Boolean);
  }

  /** The mission does not need them any more. */
  goHome(): void {
    this.indoors = false;
    for (const body of this.both) this.folk.sendHome(body);
  }
}
