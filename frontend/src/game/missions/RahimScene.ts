import * as THREE from "three";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import type { Point } from "../../world/valopur/plan";
import type { Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { type Story, until, wait } from "../story";
import { Action, FilmScene } from "./FilmScene";
import { greet, pointAt, touchShoulder } from "./gestures";
import { SAYS } from "./landLines";

/** Shanto comes over the yard; Rahim stands before his veranda. */
const FROM: Point = [28.6, -127.2];
const HERO: Point = [31.75, -125.95];
const NEARER: Point = [32.42, -125.67];
const RAHIM: Point = [32.95, -125.45];
/** The middle of the strip that was taken. */
const LAND = new THREE.Vector3(18.5, 0.3, -122.5);
const TRUNK = new THREE.Vector3(35.4, 0.7, -123);

/** Mission গ, first step: Rahim tells what has happened to his land. */
export class RahimScene extends FilmScene {
  readonly name = "rahim";
  private readonly rahim: Character;
  private readonly salam = new Action();
  private readonly points = new Action();
  private readonly comforts = new Action();

  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    mark: THREE.Vector3,
    letter: string,
    folk: Townsfolk,
    rahim: Character,
  ) {
    super(game, hero, screen, mark, letter, folk, [{ body: rahim, seated: false }]);
    this.rahim = rahim;
    this.stage.room = 4;
  }

  hint(at: THREE.Vector3): string | null {
    const near = this.tmp.subVectors(at, this.marker.root.position).length() < 12;
    return near && this.marker.shown ? "রহিম চাচা মন খারাপ করে আছেন। লাল চিহ্নের কাছে যাও" : null;
  }

  protected *visit(): Story {
    const { hero, rahim, film, screen } = this;
    yield* this.open();
    this.put(rahim, RAHIM, -1.9);
    this.put(hero, FROM, 1.2);
    this.look(rahim, LAND);
    this.feel("sad", rahim);
    this.feel("happy", hero);

    // he comes over the yard, and the old man does not see him at first
    film.shoot([31.5, 1.75, -120.9], [31.6, 1.7, -121.4], [31.9, 1.15, -125.8], 46, 4);
    this.send(hero, HERO);
    this.look(hero, rahim);
    yield* wait(0.4);
    screen.set({ black: false });
    yield* wait(1.4);
    this.face(rahim, hero);
    yield* until(() => !this.walks(hero));
    this.face(hero, rahim);
    this.salam.on = true;
    film.shoot([33.35, 1.62, -124.75], [33.3, 1.62, -124.8], [31.8, 1.5, -125.9], 34, 5);
    yield* wait(0.25);
    film.speak(hero, SAYS.hello);
    yield* wait(1.5);
    this.salam.on = false;
    this.feel("worried", hero);
    yield* wait(SAYS.hello.length - 1.4);
    film.silence();

    // he looks down first, then it comes out of him
    film.shoot([31.45, 1.5, -125.15], [31.55, 1.5, -125.18], [32.95, 1.45, -125.45], 27, 7);
    this.look(rahim, new THREE.Vector3(32.1, 0.6, -125.9));
    yield* wait(0.6);
    film.speak(rahim, SAYS.moved);
    yield* wait(0.5);
    this.look(rahim, hero);
    yield* wait(1.4);
    // over there: the posts, and the sign of the others
    this.look(rahim, LAND);
    this.look(hero, LAND);
    this.points.on = true;
    yield* wait(0.8);
    film.shoot([35.2, 2.45, -127.2], [34.9, 2.4, -127.0], [22, 0.1, -122.6], 42, 4);
    yield* wait(SAYS.moved.length - 2.4);
    film.silence();
    this.points.on = false;
    this.feel("angry", hero);
    film.shoot([22.2, 1.25, -118.6], [21.5, 1.2, -119.2], [17.6, 0.45, -123], 42, 3.2);
    yield* wait(2.3);

    // the deed
    this.look(rahim, hero);
    this.look(hero, rahim);
    this.feel("worried", hero);
    film.shoot([31.5, 1.52, -125.0], [31.6, 1.52, -125.05], [32.95, 1.45, -125.45], 28, 7);
    yield* wait(0.3);
    film.speak(rahim, SAYS.trunk);
    yield* wait(1.5);
    this.look(rahim, TRUNK);
    film.shoot([33.75, 1.45, -122.3], [33.9, 1.42, -122.4], [35.4, 0.62, -123.02], 40, 3);
    yield* wait(1.7);
    this.look(rahim, hero);
    this.feel("sad", rahim);
    film.shoot([31.5, 1.52, -125.0], [31.6, 1.52, -125.05], [32.95, 1.45, -125.45], 26, 4);
    yield* wait(SAYS.trunk.length - 3.1);
    film.silence();

    // he will help him
    this.send(hero, NEARER);
    film.shoot([33.5, 1.66, -124.6], [33.45, 1.66, -124.65], [32.4, 1.5, -125.7], 36, 5);
    this.feel("calm", hero);
    yield* until(() => !this.walks(hero));
    this.face(hero, rahim);
    this.comforts.on = true;
    yield* wait(0.45);
    film.speak(hero, SAYS.proof);
    yield* wait(1.9);
    // hope comes back into the old face
    this.feel("happy", rahim);
    film.shoot([31.95, 1.62, -125.0], [32.0, 1.62, -125.03], [32.93, 1.47, -125.47], 30, 4);
    yield* wait(SAYS.proof.length - 1.75);
    film.silence();
    yield* wait(0.9);
    yield* this.close([32.6, -124.4], 0.9);
  }

  protected tidy(): void {
    for (const action of [this.salam, this.points, this.comforts]) action.stop();
  }

  protected hands(dt: number): void {
    const { hero, rahim } = this;
    greet(hero, this.salam.update(dt));
    pointAt(rahim, "Left", LAND, this.points.update(dt, 4));
    touchShoulder(hero, "Right", rahim, this.comforts.update(dt, 4));
  }
}
