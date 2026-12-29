import type * as THREE from "three";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import type { Point } from "../../world/valopur/plan";
import type { Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { type Story, until, wait } from "../story";
import { FilmScene } from "./FilmScene";
import { SAYS } from "./nightLines";

/** He comes from the lane; she stands before the steps of her house. */
const FROM: Point = [-53.6, 26.2];
const HERO: Point = [-51.05, 25.9];
const MITU: Point = [-49.95, 25.9];
const EAST = Math.PI / 2;

/** Mission ঘ, first step: Shanto tells Mitu what they have to do tonight. */
export class PlanScene extends FilmScene {
  readonly name = "plan";
  private readonly mitu: Character;
  /** She usually stands where the film plays. */
  private readonly mother: Character;

  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    mark: THREE.Vector3,
    letter: string,
    folk: Townsfolk,
    mitu: Character,
  ) {
    super(game, hero, screen, mark, letter, folk, [{ body: mitu, seated: false }]);
    this.mitu = mitu;
    this.mother = folk.find("apa1", this.on(MITU));
    this.stage.at.set(-51.4, 0, 25.9);
    this.stage.room = 4.6;
  }

  hint(at: THREE.Vector3): string | null {
    const near = this.tmp.subVectors(at, this.marker.root.position).length() < 9;
    return near && this.marker.shown ? "মিতুর সাথে কথা বলতে লাল চিহ্নের কাছে যাও" : null;
  }

  protected *visit(): Story {
    const { hero, mitu, film, screen } = this;
    yield* this.open();
    this.folk.hide(this.mother);
    this.put(hero, FROM, EAST);
    this.put(mitu, MITU, -EAST);
    this.face(mitu, hero);
    this.look(hero, mitu);
    this.fold(mitu);
    this.feel("happy", mitu);
    this.feel("calm", hero);

    // he comes up to her
    film.shoot([-54.3, 1.95, 27.9], [-53.8, 1.85, 27.6], [-50.4, 1.1, 25.9], 38, 4.5);
    this.send(hero, HERO);
    yield* wait(0.4);
    screen.set({ black: false });
    yield* until(() => !this.walks(hero));
    this.face(hero, mitu);

    // tonight
    film.shoot([-49.55, 1.55, 24.75], [-49.65, 1.55, 24.85], [-51.0, 1.53, 25.88], 25, 6);
    yield* wait(0.3);
    film.speak(hero, SAYS.ready);
    yield* wait(2.5);
    this.feel("curious", mitu);
    film.shoot([-50.55, 1.42, 23.0], [-50.5, 1.4, 23.2], [-50.5, 1.12, 25.9], 34, 5);
    yield* wait(SAYS.ready.length - 2.35);
    film.silence();

    // why at night?
    this.feel("surprised", mitu);
    film.shoot([-51.35, 1.5, 24.75], [-51.25, 1.5, 24.85], [-49.97, 1.24, 25.86], 36, 4);
    yield* wait(0.2);
    yield* film.say(mitu, SAYS.what);

    // he is serious now
    this.feel("angry", hero);
    film.shoot([-49.75, 1.52, 24.95], [-49.95, 1.52, 25.1], [-51.03, 1.54, 25.88], 24, 7);
    yield* wait(0.25);
    film.speak(hero, SAYS.den);
    yield* wait(2.7);
    this.feel("worried", mitu);
    yield* wait(SAYS.den.length - 2.55);
    film.silence();

    // she comes along
    film.shoot([-51.15, 1.48, 24.95], [-51.1, 1.48, 25.05], [-49.97, 1.24, 25.86], 36, 5);
    yield* wait(0.5);
    this.feel("calm", mitu);
    yield* film.say(mitu, SAYS.okay);
    this.feel("happy", hero);
    film.shoot([-52.6, 1.65, 27.7], [-52.8, 1.7, 27.9], [-50.5, 1.25, 25.9], 36, 3);
    yield* wait(1.1);
    yield* this.close([-54, 26.1], -EAST);
  }

  protected tidy(): void {
    this.folk.bringHome(this.mother);
  }

  protected hands(): void {
    // they only talk
  }
}
