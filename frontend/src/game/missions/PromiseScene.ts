import type * as THREE from "three";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import type { Point } from "../../world/valopur/plan";
import type { Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { type Story, until, wait } from "../story";
import { Action, FilmScene } from "./FilmScene";
import { touchShoulder } from "./gestures";
import { SAYS } from "./landLines";

/** Shanto comes back from the field; Rahim waits before his veranda. */
const FROM: Point = [28.4, -124.0];
const HERO: Point = [31.75, -125.55];
const NEARER: Point = [32.4, -125.6];
const RAHIM: Point = [32.95, -125.45];

/** Mission গ, fourth step: he tells Rahim about the old posts and gives him courage. */
export class PromiseScene extends FilmScene {
  readonly name = "promise";
  private readonly rahim: Character;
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
    return near && this.marker.shown ? "রহিম চাচা খবরের অপেক্ষায় আছেন। লাল চিহ্নের কাছে যাও" : null;
  }

  protected *visit(): Story {
    const { hero, rahim, film, screen } = this;
    yield* this.open();
    this.put(rahim, RAHIM, -1.5);
    this.put(hero, FROM, 2);
    this.face(rahim, hero);
    this.look(hero, rahim);
    this.feel("worried", rahim);
    this.feel("happy", hero);

    // he comes back with good news
    film.shoot([34.3, 1.85, -123.6], [34.1, 1.8, -123.8], [31.3, 1.3, -125.1], 44, 4);
    this.send(hero, HERO);
    yield* wait(0.4);
    screen.set({ black: false });
    yield* until(() => !this.walks(hero));
    this.face(hero, rahim);
    film.shoot([33.35, 1.62, -124.55], [33.3, 1.62, -124.6], [31.8, 1.52, -125.5], 32, 6);
    yield* wait(0.2);
    yield* film.say(hero, SAYS.found);

    // the old man is glad, and then afraid again
    this.feel("surprised", rahim);
    film.shoot([31.4, 1.52, -124.85], [31.5, 1.52, -124.9], [32.95, 1.45, -125.45], 27, 6);
    yield* wait(0.25);
    film.speak(rahim, SAYS.again);
    yield* wait(1.5);
    this.feel("worried", rahim, hero);
    yield* wait(SAYS.again.length - 1.35);
    film.silence();

    // a hand on his shoulder, and a promise
    this.send(hero, NEARER);
    film.shoot([33.5, 1.66, -124.6], [33.45, 1.66, -124.65], [32.4, 1.5, -125.6], 36, 7);
    this.feel("calm", hero);
    yield* until(() => !this.walks(hero));
    this.face(hero, rahim);
    this.comforts.on = true;
    yield* wait(0.45);
    film.speak(hero, SAYS.promise);
    yield* wait(2.6);
    this.feel("happy", rahim);
    film.shoot([31.75, 1.6, -124.85], [31.8, 1.6, -124.9], [32.93, 1.47, -125.47], 30, 5);
    yield* wait(SAYS.promise.length - 2.45);
    film.silence();
    this.comforts.on = false;

    // somebody may have seen it
    this.feel("curious", rahim);
    yield* wait(0.35);
    yield* film.say(rahim, SAYS.boatman);
    film.shoot([33.35, 1.62, -124.75], [33.3, 1.62, -124.8], [32.4, 1.52, -125.6], 30, 5);
    this.feel("happy", hero);
    yield* wait(0.2);
    yield* film.say(hero, SAYS.go);
    yield* wait(0.4);
    yield* this.close([32.6, -124.2], 0.9);
  }

  protected tidy(): void {
    this.comforts.stop();
  }

  protected hands(dt: number): void {
    touchShoulder(this.hero, "Right", this.rahim, this.comforts.update(dt, 4));
  }
}
