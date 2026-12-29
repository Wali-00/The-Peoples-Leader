import * as THREE from "three";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import type { Point } from "../../world/valopur/plan";
import type { Cycling } from "../Cycling";
import type { Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { useMissions } from "../missionStore";
import { type Story, wait } from "../story";
import { EAST, WEST } from "../villagers";
import { Action } from "./FilmScene";
import type { Filming } from "./Filming";
import type { PosterCrew } from "./PosterCrew";
import { TalkScene } from "./TalkScene";
import { holdArm } from "./gestures";
import { SAYS } from "./posterLines";

/** Under the street lamp at the bend of the road. */
const HERO: Point = [-36.9, 11.0];
const BABU: Point = [-36.0, 11.0];
const KALU: Point = [-35.35, 11.9];
const MITU: { from: Point; at: Point } = { from: [-40.4, 9.4], at: [-37.45, 12.0] };
/** In the light of one lamp a face needs a little more. */
const LAMP = 1.45;
/** But Babu stands right below it. */
const BELOW = 0.7;

/** Mission ঞ, fifth step: Babu is caught and tells who has sent him; Mitu's camera hears it all. */
export class CatchScene extends TalkScene {
  readonly name = "catch";
  override readonly ridesIn = true;
  /** Shanto has caught him; the film begins. */
  caught = false;
  private readonly mitu: Character;
  private readonly kalu: Character;
  private readonly crew: PosterCrew;
  private readonly cycling: Cycling;
  private readonly filming: Filming;
  private readonly daybreak: () => Promise<void>;
  private readonly grips = new Action();
  /** Where he is the next morning. */
  private readonly home: { at: Point; turned: number };

  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    mark: THREE.Vector3,
    letter: string,
    folk: Townsfolk,
    cycling: Cycling,
    mitu: Character,
    kalu: Character,
    crew: PosterCrew,
    filming: Filming,
    home: { at: Point; turned: number },
    daybreak: () => Promise<void>,
  ) {
    super(game, hero, screen, mark, letter, folk, [
      { body: mitu, seated: false },
      { body: kalu, seated: false },
      { body: crew.babu, seated: false, stranger: true },
    ]);
    this.mitu = mitu;
    this.kalu = kalu;
    this.crew = crew;
    this.cycling = cycling;
    this.filming = filming;
    this.home = home;
    this.daybreak = daybreak;
    this.stage.at.set(HERO[0], 0, HERO[1]);
    this.stage.room = 5;
    this.axis.set(0, 0, -1);
  }

  /** It begins by itself. */
  override get called(): boolean {
    return false;
  }

  protected override starts(): boolean {
    return this.caught;
  }

  hint(): string | null {
    return null;
  }

  protected override halt(): void {
    if (this.cycling.busy) this.cycling.halt();
    else super.halt();
  }

  protected override settle(): void {
    if (this.cycling.busy) this.cycling.parkAt(-41.2, 8.2, 0.3);
  }

  protected override portrait(...[who, other, seconds, fov]: Parameters<TalkScene["portrait"]>): void {
    super.portrait(who, other, seconds, fov, who === this.crew.babu ? BELOW : LAMP);
  }

  protected *visit(): Story {
    const { hero, mitu, kalu, crew, screen, film, filming } = this;
    const { babu } = crew;
    const friend = useMissions.getState().kalu === "first";
    this.caught = false;
    yield* this.open();
    this.folk.clearRoad(true);
    crew.show(babu);
    this.put(hero, HERO, EAST);
    this.put(babu, BABU, WEST);
    this.put(mitu, MITU.from, EAST);
    this.face(hero, babu);
    this.face(babu, hero);
    if (friend) {
      this.put(kalu, KALU, -2.4);
      this.face(kalu, babu);
      this.feel("calm", kalu);
    } else this.folk.hide(kalu);
    filming.carried = true;
    filming.target = babu;
    filming.atOnce();
    this.look(mitu, babu);
    this.feel("angry", hero);
    this.feel("worried", babu, mitu);
    this.grips.on = true;
    film.shoot([-38.7, 1.95, 7.6], [-38.4, 1.9, 7.9], [-36.3, 1.15, 11.1], 42, 5, LAMP);
    this.send(mitu, MITU.at, 2.4);
    yield* wait(0.3);
    screen.set({ black: false });
    yield* wait(1.2);
    this.face(mitu, babu);
    yield* this.tell(hero, babu, SAYS.caught, "surprised");
    yield* this.tell(babu, hero, SAYS.sent, "sad");
    this.feel("angry", hero);
    yield* this.tell(babu, hero, SAYS.paid, "worried");
    this.grips.on = false;
    if (friend) {
      this.look(babu, kalu);
      this.look(hero, kalu);
      this.feel("sad", babu);
      this.feel("calm", hero);
      yield* this.tell(kalu, babu, SAYS.lighter, "calm");
      this.look(babu, hero);
      this.look(hero, babu);
    }
    filming.target = null;
    this.look(hero, mitu);
    this.face(mitu, hero);
    this.feel("happy", mitu);
    this.feel("calm", hero);
    yield* wait(0.25);
    yield* this.tell(mitu, hero, SAYS.taped, "happy");
    yield* this.pass("পরদিন সকালে", async () => {
      this.crew.show();
      filming.carried = false;
      await this.daybreak();
    });
    yield* this.close(this.home.at, this.home.turned);
  }

  protected override tidy(): void {
    this.grips.stop();
    this.filming.target = null;
    this.filming.carried = false;
    this.crew.show();
    this.folk.clearRoad(false);
  }

  protected override hands(dt: number): void {
    holdArm(this.hero, this.crew.babu, this.grips.update(dt, 6));
  }
}
