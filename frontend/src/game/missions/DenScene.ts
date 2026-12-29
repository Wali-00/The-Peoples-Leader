import type * as THREE from "three";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import type { Point } from "../../world/valopur/plan";
import type { Cycling } from "../Cycling";
import type { Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { type Story, until, wait } from "../story";
import { ArrivalScene } from "./ArrivalScene";
import type { DenCrew } from "./DenCrew";
import { HERO_START, MEN_START } from "./DenFight";
import type { Filming } from "./Filming";
import { SAYS } from "./nightLines";

const WEST = -Math.PI / 2;
/** Shanto and Mitu come out of the lane and stop before the light of the fire. */
const HERO_FROM: Point = [18.7, -92.9];
const HERO: Point = [16.7, -93.4];
const MITU_FROM: Point = [19.2, -91.7];
/** Here she stays and films. */
export const MITU: Point = [16.9, -92.2];
/** Then he goes on alone. */
const BOLD: Point = [11.9, -95.1];

/** Mission ঘ, fourth step: behind the school four men sit at a fire. */
export class DenScene extends ArrivalScene {
  readonly name = "den";
  protected readonly parking: [number, number, number] = [20.3, -87.2, Math.PI + 0.12];
  private readonly crew: DenCrew;
  private readonly filming: Filming;

  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    mark: THREE.Vector3,
    letter: string,
    folk: Townsfolk,
    mitu: Character,
    cycling: Cycling,
    crew: DenCrew,
    filming: Filming,
  ) {
    super(
      game, hero, screen, mark, letter, folk, mitu, cycling,
      crew.men.map((body) => ({ body, seated: true, stranger: true })),
    );
    this.crew = crew;
    this.filming = filming;
    this.stage.at.set(13.5, 0, -94.5);
    this.stage.room = 6;
  }

  hint(at: THREE.Vector3): string | null {
    const far = this.tmp.subVectors(at, this.marker.root.position).length();
    if (far > 14 || !this.marker.shown) return null;
    return "স্কুলের পিছনে আগুন জ্বলছে। লাল চিহ্নের কাছে যাও";
  }

  protected *visit(): Story {
    const { hero, mitu, film, screen, crew, filming } = this;
    const { boss, second, men } = crew;
    yield* this.open();
    crew.sit();
    this.put(hero, HERO_FROM, WEST);
    this.put(mitu, MITU_FROM, WEST);
    for (const who of [hero, mitu]) this.look(who, boss);
    this.look(boss, second);
    this.look(second, boss);
    this.look(men[2], second);
    this.feel("angry", hero);
    this.feel("worried", mitu);
    this.fold(mitu, true);
    this.feel("laughing", boss, second);

    // out of the dark they see the fire
    film.shoot([20.6, 2.05, -91.4], [19.9, 1.95, -91.7], [9.2, 0.7, -95.2], 40, 7);
    this.send(hero, HERO);
    this.send(mitu, MITU);
    yield* wait(0.4);
    screen.set({ black: false });
    yield* until(() => !this.walks(hero) && !this.walks(mitu));
    film.speak(mitu, SAYS.there);
    yield* wait(1.7);

    // the four of them
    film.shoot([12.3, 1.35, -92.6], [11.8, 1.3, -92.9], [8.4, 0.75, -95.4], 42, 6);
    yield* wait(SAYS.there.length - 1.55);
    film.silence();
    yield* wait(1.2);

    // she stays here
    this.face(hero, mitu);
    this.face(mitu, hero);
    film.shoot([14.9, 1.55, -91.7], [15.0, 1.55, -91.85], [16.75, 1.42, -92.85], 34, 5);
    yield* wait(0.35);
    film.speak(hero, SAYS.film);
    yield* wait(1.9);
    this.face(mitu, boss);
    this.unfold(mitu);
    filming.target = hero;
    film.shoot([15.45, 1.45, -92.85], [15.5, 1.45, -92.8], [16.88, 1.27, -92.22], 38, 4);
    yield* wait(SAYS.film.length - 1.75);
    film.silence();

    // alone into the light
    this.put(hero, [15.4, -94.1], WEST);
    this.face(mitu, hero);
    this.look(hero, boss);
    this.send(hero, BOLD);
    this.feel("calm", second);
    film.shoot([6.5, 1.0, -96.9], [6.4, 1.05, -96.7], [12.0, 1.15, -94.95], 40, 5);
    yield* wait(1.9);
    this.feel("surprised", boss, second);
    for (const man of men) this.look(man, hero);
    yield* until(() => !this.walks(hero));
    this.face(hero, boss);
    this.feel("scornful", boss);
    film.shoot([9.6, 1.3, -93.7], [9.45, 1.28, -93.8], [7.15, 0.98, -94.68], 30, 4);
    yield* wait(0.2);
    yield* film.say(boss, SAYS.who);

    // what he has to say to them
    film.shoot([10.35, 1.48, -94.35], [10.5, 1.5, -94.45], [11.88, 1.52, -95.08], 30, 6);
    yield* wait(0.2);
    yield* film.say(hero, SAYS.stop);

    // they get up
    this.feel("angry", ...men);
    film.shoot([10.4, 1.5, -97.6], [10.7, 1.6, -97.9], [7.7, 1.05, -95.0], 42, 5);
    yield* wait(0.15);
    film.speak(boss, SAYS.teach);
    const risen = men.map((man, i) => crew.rise(man, 0.75 + i * 0.09));
    for (let t = 0; t < SAYS.teach.length; ) {
      const dt = yield;
      t += dt;
      if (t > 0.5) for (const one of risen) one.next(dt);
    }
    film.silence();
    yield* this.close([HERO_START[0], HERO_START[1]], WEST);
  }

  protected tidy(): void {
    this.crew.standUp(MEN_START);
  }

  protected hands(): void {
    // the camera and the smoke belong to the mission
  }
}
