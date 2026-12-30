import type * as THREE from "three";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import type { Cycling } from "../Cycling";
import type { Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { type Story, until, wait } from "../story";
import type { EndCrew } from "./EndCrew";
import { HERO_START, MEN_START } from "./EndFight";
import { TalkScene } from "./TalkScene";
import { CAMP, CAPTIVE } from "./end";

/** Mission প, second step: at the old house beside the river Mitu is tied to a chair. */
export class CaptiveScene extends TalkScene {
  readonly name = "captive";
  override readonly ridesIn = true;
  private readonly cycling: Cycling;
  private readonly crew: EndCrew;
  private readonly mitu: Character;

  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    mark: THREE.Vector3,
    letter: string,
    folk: Townsfolk,
    cycling: Cycling,
    crew: EndCrew,
    mitu: Character,
  ) {
    super(game, hero, screen, mark, letter, folk, [
      { body: mitu, seated: true, stays: true },
      ...crew.men.map((body) => ({ body, seated: false, stranger: true })),
    ]);
    this.cycling = cycling;
    this.crew = crew;
    this.mitu = mitu;
    this.stage.room = 5;
  }

  hint(at: THREE.Vector3): string | null {
    const near = this.tmp.subVectors(at, this.marker.root.position).length() < 22;
    return near && this.marker.shown ? "ঘরের সামনে আগুন জ্বলছে। কেউ ওখানে আছে" : null;
  }

  protected override halt(): void {
    if (this.cycling.busy) this.cycling.halt();
    else super.halt();
  }

  protected override settle(): void {
    if (this.cycling.busy) this.cycling.parkAt(52.6, -72.4, 0.4);
  }

  protected *visit(): Story {
    const { hero, crew, mitu, film, screen } = this;
    const [x, z] = CAPTIVE;
    yield* this.open();
    yield* until(() => crew.loaded);
    crew.show(...crew.men);
    this.lies(mitu);
    crew.men.forEach((man, i) => {
      const [mx, mz] = [[56.3, -82.2], [59.2, -81.0]][i];
      crew.line(man, [mx, mz, i ? 2.4 : 2.9]);
      this.look(man, mitu);
      this.feel("scornful", man);
    });
    this.put(hero, [57.2, -73.4], Math.PI);
    this.feel("worried", mitu);
    this.feel("angry", hero);
    this.look(mitu, crew.men[1]);
    // past the fire to the veranda
    film.shoot([CAMP[0] + 2.6, 1.9, CAMP[1] + 4.4], [CAMP[0] + 2.2, 1.75, CAMP[1] + 3.9], [x + 0.6, 0.9, z + 0.4], 42, 5, 1.25);
    yield* wait(0.3);
    screen.set({ black: false });
    yield* wait(2.3);
    film.shoot([x + 0.75, 1.3, z + 1.55], [x + 0.68, 1.28, z + 1.42], [x, 1.1, z + 0.05], 34, 5, 1.2);
    yield* wait(1.6);
    // she sees him before the others do
    this.look(mitu, hero);
    this.feel("surprised", mitu);
    yield* wait(1.5);
    this.send(hero, [HERO_START[0], HERO_START[1]], 1.7);
    this.look(hero, crew.men[0]);
    crew.men.forEach((man, i) => {
      this.put(man, [MEN_START[i][0], MEN_START[i][1]], MEN_START[i][2]);
      this.face(man, hero);
      this.feel("angry", man);
    });
    film.shoot([55.2, 1.75, -81.0], [55.3, 1.72, -80.7], [57.4, 1.2, -76.6], 42, 4, 1.65);
    yield* wait(2.2);
    yield* this.close([HERO_START[0], HERO_START[1]], HERO_START[2]);
  }
}
