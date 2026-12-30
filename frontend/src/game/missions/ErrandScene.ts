import type * as THREE from "three";
import { AudioManager } from "../../audio/AudioManager";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import type { Cycling } from "../Cycling";
import type { Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { useMissions } from "../missionStore";
import { wayTo } from "../steer";
import { type Story, until, wait } from "../story";
import { CallScene } from "./CallScene";
import type { MoneyGift } from "./MoneyGift";
import type { SirCrew } from "./SirCrew";
import type { Signer } from "./nomination";
import { ERRANDS, RAJU } from "./sir";
import { SAYS } from "./sirLines";

/** So long one looks at the form when something new stands on it. */
const SHOWS = 2.6;

/** Mission ড, second step: somebody puts his thumb on the form, or brings the money that belongs to it. */
export class ErrandScene extends CallScene {
  readonly name = "errand";
  private readonly signer: Signer;
  private readonly crew: SirCrew;
  private readonly money: MoneyGift;
  private readonly wanted: () => boolean;
  private readonly done: () => void;

  /** wanted = his part of the form is still empty; done = now it is not. */
  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    mark: THREE.Vector3,
    letter: string,
    folk: Townsfolk,
    cycling: Cycling,
    signer: Signer,
    body: Character,
    crew: SirCrew,
    money: MoneyGift,
    wanted: () => boolean,
    done: () => void,
  ) {
    const friends = signer === "money" ? [{ body: crew.raju, seated: false, stranger: true }] : [];
    super(game, hero, screen, mark, letter, folk, cycling, body, ERRANDS[signer].call, friends);
    this.signer = signer;
    this.crew = crew;
    this.money = money;
    this.wanted = wanted;
    this.done = done;
  }

  override get called(): boolean {
    return this.wanted();
  }

  protected override *visit(): Story {
    if (!this.crew.loaded) {
      this.holdsHero = true;
      this.screen.set({ part: "busy", shop: this.name, hint: null, black: true });
      yield* until(() => this.crew.loaded);
    }
    yield* super.visit();
  }

  protected override begins(): void {
    if (this.signer !== "money") return;
    const { raju } = this.crew;
    const { hero, guest } = this.plan;
    this.put(raju, RAJU, wayTo(this.on(RAJU), this.on([hero[0] + 0.4, hero[1]])));
    this.face(raju, this.hero);
    this.look(raju, this.on([guest[0], guest[1]]).setY(this.on(guest).y + 1.6));
    this.fold(raju);
    this.feel("calm", raju);
  }

  protected override *more(): Story {
    if (this.signer === "money") yield* this.pays();
    // the picture stays on the one who has just helped, behind the paper
    this.feel("happy", this.hero, this.body);
    if (this.signer !== "money") this.portrait(this.body, this.hero, 5, 31);
    yield* wait(0.3);
    AudioManager.get().playEffect("paper.mp3", 0.6);
    const { signed = [], symbol = null } = useMissions.getState();
    this.screen.set({ form: { signed: [...signed, this.signer], symbol, choosing: false } });
    yield* wait(SHOWS);
    this.screen.set({ form: null });
  }

  /** The first money that Raju has earned himself. */
  private *pays(): Story {
    const { hero, body, crew } = this;
    const { raju } = crew;
    this.unfold(body);
    this.still(body);
    this.still(hero);
    this.pair(hero, body, 2.5, 40, 4);
    yield* this.money.pass(0.4);
    this.look(raju, hero);
    this.look(hero, raju);
    this.look(body, raju);
    this.unfold(raju);
    yield* this.tell(raju, hero, SAYS.earned, "calm");
    this.feel("happy", raju, hero);
  }

  protected override goOn(): void {
    this.done();
  }

  protected override tidy(): void {
    super.tidy();
    this.money.stop();
    this.screen.set({ form: null });
  }

  protected override hands(dt: number): void {
    super.hands(dt);
    if (this.running && this.signer === "money") this.money.update(dt, this.body, this.hero);
  }
}
