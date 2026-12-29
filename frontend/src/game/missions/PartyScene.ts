import type * as THREE from "three";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import type { Point } from "../../world/valopur/plan";
import type { Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { type Story, until, wait } from "../story";
import { Action, FilmScene } from "./FilmScene";
import { SAYS } from "./bazaarLines";
import { greet } from "./gestures";

const FROM: Point = [6.35, 30.3];
const HERO: Point = [6.3, 32.5];

/** Mission ঙ, last step: the headman wants Shanto in his party. Here the first chapter ends. */
export class PartyScene extends FilmScene {
  readonly name = "party";
  private readonly headman: Character;
  private readonly guest: Character;
  private readonly salam = new Action();

  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    mark: THREE.Vector3,
    letter: string,
    folk: Townsfolk,
    headman: Character,
    guest: Character,
  ) {
    super(game, hero, screen, mark, letter, folk, [
      { body: headman, seated: true },
      { body: guest, seated: true },
    ]);
    this.headman = headman;
    this.guest = guest;
    this.stage.room = 3.5;
  }

  hint(at: THREE.Vector3): string | null {
    const near = this.tmp.subVectors(at, this.marker.root.position).length() < 9;
    return near && this.marker.shown ? "মাতব্বর চাচা অপেক্ষা করছেন। লাল চিহ্নের কাছে যাও" : null;
  }

  protected *visit(): Story {
    const { hero, headman, guest, film, screen } = this;
    yield* this.open();
    this.put(hero, FROM, 0);
    this.look(hero, headman);
    for (const who of [headman, guest]) this.look(who, hero);
    this.feel("happy", headman, guest);
    this.feel("calm", hero);

    film.shoot([6.45, 2.1, 35.0], [6.4, 2.08, 34.8], [5.95, 1.6, 32.0], 42, 3.5);
    this.send(hero, HERO);
    yield* wait(0.3);
    screen.set({ black: false });
    yield* until(() => !this.walks(hero));
    this.face(hero, headman);
    this.salam.on = true;
    yield* wait(1);
    this.salam.on = false;
    yield* wait(0.45);

    const old = () => film.shoot([6.6, 1.85, 31.6], [6.52, 1.85, 31.68], [5.2, 1.7, 32.65], 25, 5, 1.25);
    const young = () => film.shoot([5.3, 2.15, 33.75], [5.35, 2.15, 33.68], [6.28, 2.13, 32.55], 26, 5, 1.45);
    old();
    yield* wait(0.2);
    yield* film.say(headman, SAYS.talk);
    young();
    this.feel("happy", hero);
    yield* wait(1);

    this.feel("calm", headman);
    old();
    film.speak(headman, SAYS.party);
    yield* wait(2.3);
    this.feel("curious", hero);
    film.shoot([6.05, 2.1, 34.95], [6.0, 2.08, 34.85], [5.75, 1.72, 32.6], 41, 4);
    yield* wait(SAYS.party.length - 2.15);
    film.silence();

    young();
    this.feel("calm", hero);
    yield* wait(0.5);
    yield* film.say(hero, SAYS.join);
    this.feel("happy", headman, guest, hero);
    old();
    yield* wait(0.2);
    yield* film.say(headman, SAYS.meeting);
    young();
    yield* wait(1.3);
    yield* this.close(HERO, Math.PI);
  }

  protected tidy(): void {
    this.salam.stop();
  }

  protected hands(dt: number): void {
    greet(this.hero, this.salam.update(dt, 5));
  }
}
