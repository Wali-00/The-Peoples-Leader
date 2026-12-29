import type * as THREE from "three";
import type { Game } from "../../engine/Game";
import type { Player } from "../../entities/Player";
import type { Point } from "../../world/valopur/plan";
import type { Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { type Story, until, wait } from "../story";
import { type BazaarCrew, TOGETHER } from "./BazaarCrew";
import { TalkScene } from "./TalkScene";
import { SAYS } from "./bazaarLines";

const FROM: Point = [29.2, 6.3];
const HERO: Point = [31.4, 4.75];

/** Mission ঙ, if Shanto wants it: all shopkeepers promise to stand together. */
export class UniteScene extends TalkScene {
  readonly name = "unite";
  private readonly crew: BazaarCrew;

  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    mark: THREE.Vector3,
    letter: string,
    folk: Townsfolk,
    crew: BazaarCrew,
  ) {
    super(
      game, hero, screen, mark, letter, folk,
      crew.keepers.map((body) => ({ body, seated: false, stranger: true })),
    );
    this.crew = crew;
    this.axis.set(1, 0, 0);
    this.stage.room = 3.6;
  }

  hint(at: THREE.Vector3): string | null {
    const near = this.tmp.subVectors(at, this.marker.root.position).length() < 8;
    return near && this.marker.shown ? "দোকানদাররা একসাথে দাঁড়িয়ে আছে। লাল চিহ্নের কাছে যাও" : null;
  }

  protected *visit(): Story {
    const { hero, film, screen, crew } = this;
    const { druggist, fruiterer, ironman, keepers } = crew;
    yield* this.open();
    for (const [who, [x, z, turned]] of [
      [druggist, TOGETHER.druggist],
      [ironman, TOGETHER.ironman],
      [fruiterer, TOGETHER.fruiterer],
    ] as const)
      this.put(who, [x, z], turned);
    this.put(hero, FROM, 2.2);
    this.look(hero, ironman);
    for (const who of keepers) this.look(who, hero);
    this.feel("worried", ...keepers);
    this.feel("calm", hero);

    film.shoot([33.7, 1.95, 7.6], [33.45, 1.9, 7.3], [31.2, 1.2, 3.9], 42, 4);
    this.send(hero, HERO);
    yield* wait(0.3);
    screen.set({ black: false });
    yield* until(() => !this.walks(hero));
    this.face(hero, ironman);
    for (const who of keepers) this.face(who, hero);
    yield* wait(0.2);
    yield* this.tell(hero, ironman, SAYS.none);

    // the old man is afraid, the others are not
    this.axis.set(-1, 0, 0);
    this.face(hero, fruiterer);
    yield* this.tell(fruiterer, hero, SAYS.blows, "worried");
    this.axis.set(1, 0, 0);
    this.face(hero, ironman);
    for (const who of [druggist, fruiterer]) this.look(who, ironman);
    yield* this.tell(ironman, hero, SAYS.me, "angry");
    this.look(fruiterer, druggist);
    this.face(hero, druggist);
    this.feel("happy", hero);
    yield* this.tell(druggist, hero, SAYS.too, "calm");
    this.look(druggist, fruiterer);
    this.look(ironman, fruiterer);
    this.face(hero, fruiterer);
    this.axis.set(-1, 0, 0);
    yield* this.tell(fruiterer, hero, SAYS.brave, "happy");

    // all together
    this.feel("happy", ...keepers);
    for (const who of keepers) this.look(who, hero);
    film.shoot([30.2, 1.7, 6.7], [30.35, 1.68, 6.5], [31.45, 1.3, 3.7], 40, 3);
    yield* wait(1.6);
    yield* this.close(HERO, 0);
  }
}
