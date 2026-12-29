import type * as THREE from "three";
import type { Game } from "../../engine/Game";
import type { Player } from "../../entities/Player";
import type { Point } from "../../world/valopur/plan";
import type { Cycling } from "../Cycling";
import type { Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { useMissions } from "../missionStore";
import { type Story, until, wait } from "../story";
import type { MoneyGift } from "./MoneyGift";
import type { RoofCrew } from "./RoofCrew";
import { TalkScene } from "./TalkScene";
import { wholeFund } from "./givers";
import { SAYS } from "./roofLines";
import { type Purchase, strengthOf } from "./roofWork";

const KEEPER: Point = [28.8, 12.5];
const HERO: Point = [28.8, 11.25];
const FROM: Point = [26.4, 9.9];
const NORTH = Math.PI;
/** Below the roof of the shop the picture is brighter. */
const SHADE = 1.6;
/** From here on the ironmonger praises what he has bought. */
const STURDY = 3;

/** Mission ঝ, third step: the money of the village is not enough for the best of everything. */
export class BudgetScene extends TalkScene {
  readonly name = "budget";
  override readonly ridesIn = true;
  private readonly crew: RoofCrew;
  private readonly money: MoneyGift;
  private readonly cycling: Cycling;
  private bought: Purchase | null = null;

  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    mark: THREE.Vector3,
    letter: string,
    folk: Townsfolk,
    cycling: Cycling,
    crew: RoofCrew,
    money: MoneyGift,
  ) {
    super(game, hero, screen, mark, letter, folk, [{ body: crew.ironman, seated: false, stranger: true }]);
    this.crew = crew;
    this.cycling = cycling;
    this.money = money;
    this.stage.room = 4;
    this.axis.set(-1, 0, -0.2).normalize();
  }

  hint(at: THREE.Vector3): string | null {
    const near = this.tmp.subVectors(at, this.marker.root.position).length() < 9;
    return near && this.marker.shown ? "টিন কিনতে লাল চিহ্নের কাছে যাও" : null;
  }

  protected override halt(): void {
    if (this.cycling.busy) this.cycling.halt();
    else super.halt();
  }

  protected override settle(): void {
    if (this.cycling.busy) this.cycling.parkAt(24.6, 8.9, 0.4);
  }

  override spend(bought: Purchase): void {
    if (this.screen.view.budget !== null) this.bought = bought;
  }

  protected *visit(): Story {
    const { hero, crew, film, screen, money } = this;
    const { ironman } = crew;
    yield* this.open();
    yield* until(() => crew.loaded);
    crew.show(ironman);
    this.folk.clearRoad(true);
    this.put(ironman, KEEPER, NORTH);
    this.put(hero, FROM, 1.2);
    this.look(ironman, hero);
    this.look(hero, ironman);
    this.fold(ironman);
    this.feel("happy", ironman, hero);
    film.shoot([25.9, 1.75, 8.2], [26.1, 1.72, 8.5], [28.9, 1.35, 12.2], 44, 5, 1.25);
    this.send(hero, HERO);
    yield* wait(0.4);
    screen.set({ black: false });
    yield* until(() => !this.walks(hero));
    this.face(hero, ironman);
    this.face(ironman, hero);
    yield* wait(0.3);
    yield* this.tell(ironman, hero, SAYS.shop, "happy");

    // the list of goods is on the right half of the picture
    this.bought = null;
    this.feel("curious", ironman, hero);
    film.shoot([27.35, 1.62, 9.75], [27.4, 1.62, 9.8], [31.35, 1.28, 12.2], 50, 40, SHADE);
    screen.set({ part: "menu", budget: wholeFund(useMissions.getState()) });
    yield* until(() => this.bought !== null);
    const bought = this.bought!;
    screen.set({ part: "busy", budget: null });
    useMissions.getState().build({ ...bought, fallen: 0, bent: 0 });

    this.unfold(ironman);
    this.still(ironman);
    this.still(hero);
    this.feel("happy", hero, ironman);
    this.pair(hero, ironman, 2.2, 38, 4, SHADE);
    yield* money.pass(0.4);
    const good = strengthOf(bought) >= STURDY;
    this.feel(good ? "happy" : "worried", hero);
    yield* this.tell(ironman, hero, good ? SAYS.sturdy : SAYS.cheap, good ? "happy" : "doubtful");
    yield* this.tell(ironman, hero, SAYS.slow, "worried");
    yield* wait(0.3);
    yield* this.close(HERO, 1.7);
  }

  protected override tidy(): void {
    this.money.stop();
    this.folk.clearRoad(false);
  }

  protected override hands(dt: number): void {
    if (this.running) this.money.update(dt, this.hero, this.crew.ironman);
  }
}
