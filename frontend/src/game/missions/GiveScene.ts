import * as THREE from "three";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import type { Cycling } from "../Cycling";
import type { Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { useMissions } from "../missionStore";
import type { Story } from "../story";
import { CallScene } from "./CallScene";
import type { MoneyGift } from "./MoneyGift";
import type { Gift } from "./givers";
import { SAYS } from "./roofLines";

/** Mission ঝ, second step: Shanto asks somebody for money for the roof, and gets it. */
export class GiveScene extends CallScene {
  readonly name = "give";
  readonly gift: Gift;
  private readonly money: MoneyGift;
  private readonly wanted: () => boolean;
  private readonly onGift: () => void;

  /** wanted = he has not been asked yet; onGift = now he has given. */
  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    mark: THREE.Vector3,
    letter: string,
    folk: Townsfolk,
    cycling: Cycling,
    body: Character,
    gift: Gift,
    money: MoneyGift,
    wanted: () => boolean,
    onGift: () => void,
  ) {
    super(game, hero, screen, mark, letter, folk, cycling, body, gift.call);
    this.gift = gift;
    this.money = money;
    this.wanted = wanted;
    this.onGift = onGift;
  }

  override get called(): boolean {
    return this.wanted();
  }

  protected override *more(): Story {
    const { hero, body, gift } = this;
    if (gift.id === "teaman") {
      const { united } = useMissions.getState();
      this.feel(united ? "happy" : "calm", hero);
      yield* this.tell(body, hero, united ? SAYS.united : SAYS.alone, united ? "happy" : "sad");
    }
    this.unfold(body);
    this.still(body);
    this.still(hero);
    this.feel("happy", hero, body);
    this.pair(hero, body, 2.3, 36, 4);
    yield* this.money.pass(0.5);
  }

  protected override goOn(): void {
    this.onGift();
  }

  protected override tidy(): void {
    super.tidy();
    this.money.stop();
  }

  protected override hands(dt: number): void {
    super.hands(dt);
    if (this.running) this.money.update(dt, this.body, this.hero);
  }
}
