import type * as THREE from "three";
import type { Game } from "../../engine/Game";
import type { Player } from "../../entities/Player";
import { ACCOUNT, type DamFile } from "../../world/props/DamFile";
import type { Point } from "../../world/valopur/plan";
import type { Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { type Story, wait } from "../story";
import type { FileFight } from "./FileFight";
import { TalkScene } from "./TalkScene";
import { eyesOf } from "./body";
import { SAYS } from "./fileLines";
import { readPage } from "./gestures";

const HERO: Point = [58.0, -83.0];
const TURNED = 0.25;

/** Mission ধ, third step: the thieves lie on the ground, and Shanto reads who has taken the money. */
export class EatenScene extends TalkScene {
  readonly name = "eaten";
  private readonly fight: FileFight;
  private readonly file: DamFile;
  /** Behind the black picture: the two have run away. */
  private readonly alone: () => void;

  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    mark: THREE.Vector3,
    letter: string,
    folk: Townsfolk,
    fight: FileFight,
    file: DamFile,
    alone: () => void,
  ) {
    super(game, hero, screen, mark, letter, folk, []);
    this.fight = fight;
    this.file = file;
    this.alone = alone;
    this.stage.room = 5;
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
    const { hero, film, screen, file } = this;
    yield* this.open();
    this.fight.end();
    hero.health.refill();
    this.alone();
    const [x, z] = HERO;
    this.put(hero, HERO, TURNED);
    file.unfold();
    this.look(hero, file.page.position);
    this.feel("doubtful", hero);
    // over his shoulder: what stands in it
    film.shoot([x + 0.2, 1.8, z - 0.24], [x + 0.17, 1.76, z - 0.16], [x + 0.09, 1.34, z + 0.37], 46, 5);
    yield* wait(0.3);
    screen.set({ black: false });
    yield* wait(2.9);
    this.feel("angry", hero);
    film.shoot([x + 0.95, 1.66, z + 1.35], [x + 0.9, 1.65, z + 1.28], [x + 0.02, 1.5, z + 0.05], 32, 5);
    yield* wait(0.3);
    yield* film.say(hero, SAYS.eaten);
    yield* wait(0.3);
    yield* this.close([57.0, -80.6], -0.3);
  }

  protected override hands(): void {
    const { hero, file } = this;
    if (file.page.visible) readPage(hero, file.page, ACCOUNT, eyesOf(hero), 1);
  }

  protected override tidy(): void {
    this.file.hide();
  }
}
