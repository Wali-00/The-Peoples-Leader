import * as THREE from "three";
import type { Character } from "../../entities/Character";
import type { CargoVan } from "../../world/props/CargoVan";
import { PLATFORM } from "../../world/bazaar/vehicles";

/** A body sits so far below the point where it is put. */
const LAP = 0.5;
/** One on each edge in front, and one behind; their legs hang down there. */
const SEATS: { at: [x: number, y: number, z: number]; turned: number }[] = [
  { at: [-0.42, PLATFORM.high, 0.01], turned: -Math.PI / 2 },
  { at: [0.42, PLATFORM.high, 0.01], turned: Math.PI / 2 },
  { at: [0, PLATFORM.high, PLATFORM.middle - PLATFORM.long / 2 + 0.13], turned: Math.PI },
];

/** People who sit on the edges of a flat van while Shanto drives it: not more than three. */
export class Passengers {
  protected people: Character[] = [];
  protected readonly van: CargoVan;
  /** Whoever sits on the van does not feel the ground below it: how he felt it before. */
  private readonly afoot = new Map<Character, Pick<Character, "ground" | "level">>();

  constructor(van: CargoVan) {
    this.van = van;
  }

  get aboard(): boolean {
    return this.people.length > 0;
  }

  /** Behind a black picture: he takes the next free seat. */
  take(who: Character): void {
    this.people.push(who);
    this.afoot.set(who, { ground: who.ground, level: who.level });
    who.ground = who.level = () => 0;
    who.going = 0;
    who.play("sit", 0);
    who.setAnimationSpeed(1);
    this.place();
  }

  /** Behind a black picture, too: all of them get off. */
  alight(): void {
    for (const who of this.people) {
      Object.assign(who, this.afoot.get(who)!);
      who.going = 0;
      who.play("idle", 0);
    }
    this.people = [];
    this.afoot.clear();
  }

  /** The van has moved: they sit on it. */
  private place(): void {
    const { root } = this.van;
    this.people.forEach((who, i) => {
      const { at, turned } = SEATS[i];
      root.localToWorld(who.root.position.set(at[0], at[1] - LAP, at[2]));
      who.root.rotation.y = root.rotation.y + turned;
      who.root.updateMatrixWorld(true);
    });
  }

  /** After the animations, with every picture: they look at the road before them. */
  finish(_dt: number): void {
    if (!this.aboard) return;
    this.place();
    this.people.forEach((who, i) => {
      const { turned } = SEATS[i];
      const road = new THREE.Vector3(Math.sin(turned) * 5, 1.5, i < 2 ? 4 : -6);
      who.pose.lookAt(this.van.root.localToWorld(road), who.root.rotation.y, 0.75);
    });
  }
}
