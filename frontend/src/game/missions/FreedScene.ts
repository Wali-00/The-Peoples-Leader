import type * as THREE from "three";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import type { TiedChair } from "../../world/props/TiedChair";
import type { Point } from "../../world/valopur/plan";
import type { Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { type Story, wait } from "../story";
import { NORTH, SOUTH } from "../villagers";
import type { EndFight } from "./EndFight";
import { TalkScene } from "./TalkScene";
import { CAPTIVE } from "./end";
import { SAYS } from "./endLines";

/** One behind the other, so that the fire beside them shines on both faces. */
const MITU: Point = [57.0, -83.2];
const HERO: Point = [57.0, -81.9];

/** Mission প, third step: Mitu is free, but she has heard where Moti Sardar goes now. */
export class FreedScene extends TalkScene {
  readonly name = "freed";
  private readonly fight: EndFight;
  private readonly mitu: Character;
  private readonly chair: TiedChair;
  /** Behind the black picture: the two have run away. */
  private readonly alone: () => void;

  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    mark: THREE.Vector3,
    letter: string,
    folk: Townsfolk,
    fight: EndFight,
    mitu: Character,
    chair: TiedChair,
    alone: () => void,
  ) {
    super(game, hero, screen, mark, letter, folk, [{ body: mitu, seated: false }]);
    this.fight = fight;
    this.mitu = mitu;
    this.chair = chair;
    this.alone = alone;
    this.stage.room = 5;
    this.axis.set(1, 0, 0);
  }

  /** It begins by itself when the last one has fallen. */
  override get called(): boolean {
    return false;
  }

  protected override starts(): boolean {
    return this.fight.won;
  }

  hint(): string | null {
    return null;
  }

  protected *visit(): Story {
    const { hero, mitu, film, screen, chair } = this;
    const [x, z] = CAPTIVE;
    yield* this.open();
    this.fight.end();
    hero.health.refill();
    this.alone();
    // he runs to her
    this.lies(mitu);
    this.put(hero, [x + 0.5, z + 4.4], Math.PI);
    this.send(hero, [x + 0.35, z + 1.0], 2.2);
    this.look(hero, mitu);
    this.look(mitu, hero);
    this.feel("worried", hero, mitu);
    film.shoot([x - 2.3, 1.55, z + 2.3], [x - 2.1, 1.5, z + 2.1], [x + 0.15, 1.05, z + 0.5], 42, 4, 1.25);
    yield* wait(0.3);
    screen.set({ black: false });
    yield* wait(2.2);
    screen.set({ black: true });
    yield* wait(0.55);
    chair.loosen();
    this.stands(mitu);
    mitu.play("idle", 0);
    this.put(mitu, MITU, SOUTH);
    this.put(hero, HERO, NORTH);
    this.face(mitu, hero);
    this.face(hero, mitu);
    this.fold(mitu);
    this.pair(hero, mitu, 2.3, 38, 4, 1.35);
    screen.set({ black: false });
    yield* wait(1.4);
    this.portrait(mitu, hero, SAYS.home.length + 1, 30, 1.2);
    yield* wait(0.2);
    yield* film.say(mitu, SAYS.home);
    this.feel("surprised", hero);
    this.portrait(hero, mitu, 3, 30, 1.35);
    yield* wait(1.3);
    yield* this.close([57.4, -78.6], 0);
  }
}
