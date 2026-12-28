import type * as THREE from "three";
import type { Point } from "../../world/valopur/plan";
import { type Story, until, wait } from "../story";
import { ArrivalScene } from "./ArrivalScene";
import { LIVING_ROOM } from "./Family";
import { SAYS } from "./nightLines";

const EAST = Math.PI / 2;
const HERO: Point = [-53.7, 25.8];
const MITU: Point = [-52.55, 25.75];
/** To the steps of her veranda. */
const STEPS: Point = [-49.95, 25.9];

/** Mission ঘ, sixth step: Mitu is at home again. */
export class FarewellScene extends ArrivalScene {
  readonly name = "farewell";
  protected readonly parking: [number, number, number] = [-55.5, 27.4, -0.12];

  hint(at: THREE.Vector3): string | null {
    const near = this.tmp.subVectors(at, this.marker.root.position).length() < 12;
    return near && this.marker.shown ? "মিতুর বাড়ি এসে গেছে। লাল চিহ্নে থামো" : null;
  }

  protected *visit(): Story {
    const { hero, mitu, film, screen } = this;
    yield* this.open();
    this.put(hero, HERO, EAST);
    this.put(mitu, MITU, -EAST);
    this.face(hero, mitu);
    this.face(mitu, hero);
    this.fold(mitu, true);
    this.feel("happy", hero, mitu);

    film.shoot([-54.6, 1.6, 23.9], [-54.5, 1.58, 24.05], [-52.9, 1.3, 25.75], 36, 6);
    yield* wait(0.4);
    screen.set({ black: false });
    yield* wait(0.8);
    film.shoot([-53.85, 1.5, 24.75], [-53.8, 1.5, 24.8], [-52.57, 1.24, 25.74], 38, 5);
    yield* film.say(mitu, SAYS.night);

    // she goes in, and he looks after her
    this.send(mitu, STEPS);
    this.look(mitu, null);
    film.shoot([-55.4, 1.95, 27.0], [-55.6, 2.0, 27.2], [-50.6, 1.0, 25.8], 38, 5);
    yield* until(() => !this.walks(mitu));
    yield* wait(0.2);
    yield* this.close([-54.3, 26.3], -EAST);
  }

  protected tidy(): void {
    this.folk.sendHome(this.mitu, LIVING_ROOM);
  }

  protected hands(): void {
    // they only talk
  }
}
