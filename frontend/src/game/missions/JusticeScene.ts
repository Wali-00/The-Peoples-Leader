import type * as THREE from "three";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import type { Point } from "../../world/valopur/plan";
import type { Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { type Story, until, wait } from "../story";
import type { BazaarCrew } from "./BazaarCrew";
import type { BazaarFight } from "./BazaarFight";
import type { BazaarThings } from "./BazaarMission";
import type { Place } from "./Crew";
import type { Filming } from "./Filming";
import { MoneyGift } from "./MoneyGift";
import { TalkScene } from "./TalkScene";
import { SAYS } from "./bazaarLines";

const NORTH = Math.PI;
const EAST = Math.PI / 2;
const WEST = -Math.PI / 2;
/** Kalu and his men lie on the road. */
const LYING: Place[] = [
  [23.9, 9.2, -1.1],
  [22.4, 7.4, 2.4],
  [25.3, 10.6, -2],
  [25.8, 7.9, 0.5],
];
const PAYS: { hero: Point; fruiterer: Point } = { hero: [22.4, 11.65], fruiterer: [22.4, 12.75] };
const MITU: Point = [20.4, 12.7];
/** Moti Sardar comes from the east; his men are on their feet again behind him. */
const SARDAR = { from: [31.2, 8.7] as Point, at: [24.75, 9.2] as Point, away: [36, 8.4] as Point };
const BEATEN: Place[] = [
  [26.4, 10.4, WEST],
  [26.7, 8.1, WEST],
  [27.7, 9.6, WEST],
  [28.1, 8.0, WEST],
];
const HERO: Point = [22.2, 9.1];
/** The whole bazaar comes up behind Shanto: from, to. */
const KEEPERS: [Point, Point][] = [
  [[18.6, 7.2], [21.35, 7.95]], // medicines
  [[18.6, 12.6], [20.9, 11.3]], // fruit
  [[18.3, 10.6], [21.5, 10.2]], // iron
];
const CROWD: [Point, Point][] = [
  [[16.6, 8.6], [20.1, 9.0]],
  [[16.4, 10.4], [19.9, 10.35]],
  [[16.6, 6.6], [19.9, 7.4]],
  [[15.6, 9.6], [18.9, 9.7]],
  [[15.4, 7.6], [18.7, 8.2]],
];
/** The next morning in front of his house. */
const YARD: { at: Point; turned: number } = { at: [-4.8, 45.9], turned: 2.6 };

/** Mission ঙ, after the fight: the money goes back, and Moti Sardar meets a whole bazaar. */
export class JusticeScene extends TalkScene {
  readonly name = "justice";
  private readonly crew: BazaarCrew;
  private readonly crowd: Character[];
  private readonly mitu: Character;
  private readonly fight: BazaarFight;
  private readonly filming: Filming;
  private readonly gift: MoneyGift;
  /** The next morning begins. */
  private readonly morning: () => void;

  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    mark: THREE.Vector3,
    letter: string,
    folk: Townsfolk,
    crew: BazaarCrew,
    crowd: Character[],
    mitu: Character,
    fight: BazaarFight,
    filming: Filming,
    things: BazaarThings,
    morning: () => void,
  ) {
    super(game, hero, screen, mark, letter, folk, [
      { body: mitu, seated: false },
      ...crowd.map((body) => ({ body, seated: false })),
      ...[...crew.keepers, crew.sardar].map((body) => ({ body, seated: false, stranger: true })),
      ...crew.everyMan.map((body) => ({ body, seated: false, stranger: true })),
    ]);
    this.crew = crew;
    this.crowd = crowd;
    this.mitu = mitu;
    this.fight = fight;
    this.filming = filming;
    this.gift = new MoneyGift(things.money);
    this.morning = morning;
    this.stage.at.set(22, 0, 9);
    this.stage.room = 9;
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
    yield* this.open();
    this.fight.end();
    this.hero.health.refill();
    yield* this.giveBack();
    yield* this.together();
    yield* this.pass("পরদিন সকালে", this.morning);
    yield* this.close(YARD.at, YARD.turned);
  }

  /** The old man gets his money. */
  private *giveBack(): Story {
    const { hero, mitu, screen, film, crew, filming } = this;
    const { fruiterer, men } = crew;
    men.forEach((man, i) => {
      const [x, z, turned] = LYING[i];
      this.lies(man);
      crew.lay(man, [x, z], turned);
    });
    this.put(hero, PAYS.hero, 0);
    this.put(fruiterer, PAYS.fruiterer, NORTH);
    this.put(mitu, MITU, EAST);
    this.fold(mitu, true);
    filming.target = null;
    filming.atOnce();
    this.face(mitu, hero);
    this.face(hero, fruiterer);
    this.face(fruiterer, hero);
    this.feel("calm", hero);
    this.feel("happy", mitu);
    this.feel("surprised", fruiterer);

    film.shoot([25.6, 1.75, 6.3], [25.3, 1.7, 6.6], [22.7, 0.75, 11.2], 48, 4);
    yield* wait(0.3);
    screen.set({ black: false });
    yield* wait(1.9);
    this.pair(hero, fruiterer, 2.3, 36, 5);
    film.speak(hero, SAYS.gives);
    yield* this.gift.pass(0.8);
    film.silence();
    this.feel("happy", hero);
    yield* this.tell(fruiterer, hero, SAYS.bless, "happy");
    yield* wait(0.3);
    this.gift.stop();
    screen.set({ black: true });
    yield* wait(0.55);
  }

  /** Moti Sardar comes himself, but nobody is alone any more. */
  private *together(): Story {
    const { hero, mitu, screen, film, crew, crowd, filming } = this;
    const { sardar, men, keepers, ironman } = crew;
    men.forEach((man, i) => {
      this.stands(man);
      crew.show(man, BEATEN[i]);
      this.look(man, sardar);
    });
    crew.show(sardar, [...SARDAR.from, WEST]);
    this.put(sardar, SARDAR.from, WEST);
    this.look(sardar, hero);
    this.put(hero, HERO, EAST);
    this.face(hero, sardar);
    keepers.forEach((who, i) => {
      this.put(who, KEEPERS[i][0], EAST);
      this.look(who, sardar);
    });
    crowd.forEach((who, i) => {
      this.put(who, CROWD[i][0], EAST);
      this.look(who, sardar);
    });
    this.put(mitu, [20.6, 12.3], 2);
    filming.target = sardar;
    filming.atOnce();
    this.feel("angry", sardar, hero, ...keepers, ...crowd);
    this.feel("sad", ...men);
    this.feel("calm", mitu);
    this.axis.set(0, 0, 1);

    film.shoot([20.4, 1.85, 8.0], [20.6, 1.8, 8.05], [26.5, 1.2, 9.2], 40, 6);
    this.send(sardar, SARDAR.at);
    yield* wait(0.3);
    screen.set({ black: false });
    yield* wait(2.9);
    this.portrait(hero, sardar, 4);
    yield* until(() => !this.walks(sardar));
    this.face(sardar, hero);
    yield* wait(0.2);
    yield* this.tell(sardar, hero, SAYS.mine);

    // one after the other comes and stands behind Shanto
    keepers.forEach((who, i) => this.send(who, KEEPERS[i][1]));
    crowd.forEach((who, i) => this.send(who, CROWD[i][1]));
    film.shoot([25.5, 1.95, 6.9], [25.2, 1.9, 7.1], [20.9, 1.15, 9.4], 48, 5);
    yield* wait(2.6);
    yield* until(() => !this.walks(ironman));
    for (const who of keepers) this.face(who, sardar);
    this.portrait(ironman, sardar, 5);
    yield* wait(0.2);
    yield* film.say(ironman, SAYS.ours);
    this.feel("surprised", sardar);
    this.portrait(sardar, hero, 3);
    this.look(sardar, ironman);
    yield* wait(1.1);
    this.look(sardar, hero);
    this.feel("calm", hero);
    film.shoot([25.1, 1.62, 8.2], [24.95, 1.62, 8.25], [21.7, 1.4, 9.2], 34, 5);
    yield* wait(0.2);
    yield* film.say(hero, SAYS.heard);
    yield* this.tell(sardar, hero, SAYS.remember, "scornful");

    // and he goes
    this.send(sardar, SARDAR.away);
    men.forEach((man, i) => this.send(man, [SARDAR.away[0] + 1 + i * 0.8, BEATEN[i][1]]));
    this.feel("happy", ...keepers, ...crowd, mitu);
    film.shoot([18.4, 2.5, 6.4], [18.2, 2.6, 6.2], [25.5, 0.9, 9.5], 46, 4);
    yield* wait(2.6);
    this.feel("happy", hero);
    film.shoot([24.9, 1.75, 7.6], [25.1, 1.8, 7.4], [21, 1.25, 9.6], 42, 4);
    yield* wait(1.9);
  }

  protected override tidy(): void {
    this.gift.stop();
    this.axis.set(-1, 0, 0);
  }

  protected override hands(dt: number): void {
    this.gift.update(dt, this.hero, this.crew.fruiterer);
  }
}
