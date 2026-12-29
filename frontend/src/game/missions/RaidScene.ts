import type * as THREE from "three";
import { AudioManager } from "../../audio/AudioManager";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import type { Point } from "../../world/valopur/plan";
import type { Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { useMissions } from "../missionStore";
import { type Story, until, wait } from "../story";
import { type BazaarCrew, AT_SHOP } from "./BazaarCrew";
import { HERO_START } from "./BazaarFight";
import type { BazaarThings } from "./BazaarMission";
import type { Place } from "./Crew";
import type { Filming } from "./Filming";
import { MoneyGift } from "./MoneyGift";
import { TalkScene } from "./TalkScene";
import { SAYS } from "./bazaarLines";

const NORTH = Math.PI;
const WEST = -Math.PI / 2;
/** The old man stands before his fruit, and Kalu comes up to him. */
const FRUITERER: Point = [22.4, 12.4];
const KALU: Point = [22.45, 11.2];
/** Behind him, if they stand together. */
const HELPERS: { ironman: Place; druggist: Place } = {
  ironman: [21.6, 13.6, NORTH],
  druggist: [23.2, 13.65, NORTH],
};
/** Kalu's men: where they come from, and where they stop. The second one stands at the fruit. */
const FROM: Point[] = [[27.6, 9.5], [28.9, 10.3], [28.5, 8.6], [29.9, 9.5]];
const TO: Point[] = [KALU, [24.6, 12.05], [21.25, 10.75], [23.6, 10.3]];
/** Behind the corner of the shop: from there Mitu films. */
export const MITU: Place = [18.75, 13.35, 2.1];
const HERO_FROM: Point = [16.6, 9.2];
const HERO: Point = [19.7, 10.1];

/** Mission ঙ: in the afternoon Kalu collects the money, and Shanto steps in. */
export class RaidScene extends TalkScene {
  readonly name = "raid";
  private readonly crew: BazaarCrew;
  private readonly mitu: Character;
  private readonly filming: Filming;
  private readonly things: BazaarThings;
  private readonly gift: MoneyGift;
  /** The afternoon begins. */
  private readonly later: () => void;

  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    mark: THREE.Vector3,
    letter: string,
    folk: Townsfolk,
    crew: BazaarCrew,
    mitu: Character,
    filming: Filming,
    things: BazaarThings,
    later: () => void,
  ) {
    super(game, hero, screen, mark, letter, folk, [
      { body: mitu, seated: false, stays: true },
      ...[...crew.keepers, ...crew.everyMan].map((body) => ({ body, seated: false, stranger: true })),
    ]);
    this.crew = crew;
    this.mitu = mitu;
    this.filming = filming;
    this.things = things;
    this.gift = new MoneyGift(things.money);
    this.later = later;
    this.stage.at.set(22, 0, 9);
    this.stage.room = 9;
  }

  hint(at: THREE.Vector3): string | null {
    const near = this.tmp.subVectors(at, this.marker.root.position).length() < 8;
    return near && this.marker.shown ? "এখানে দাঁড়িয়ে বিকেলের অপেক্ষা করো। লাল চিহ্নের কাছে যাও" : null;
  }

  protected *visit(): Story {
    const { hero, mitu, film, screen, crew, filming, things } = this;
    const { fruiterer, ironman, druggist, kalu, men, united } = crew;
    const { crate } = things;
    yield* this.open();
    yield* this.pass("বিকেল বেলা", this.later);
    men.forEach((man, i) => {
      crew.show(man, [...FROM[i], WEST]);
      this.put(man, FROM[i], WEST);
      this.look(man, fruiterer);
    });
    this.put(fruiterer, FRUITERER, NORTH);
    if (united) {
      this.put(ironman, [HELPERS.ironman[0], HELPERS.ironman[1]], HELPERS.ironman[2]);
      this.put(druggist, [HELPERS.druggist[0], HELPERS.druggist[1]], HELPERS.druggist[2]);
      for (const who of [ironman, druggist]) this.look(who, kalu);
      this.feel("angry", ironman, druggist);
    }
    this.put(mitu, [MITU[0], MITU[1]], MITU[2]);
    filming.carried = true;
    filming.target = null;
    this.put(hero, HERO_FROM, -WEST);
    this.look(fruiterer, kalu);
    this.feel("scornful", ...men);
    this.feel("worried", fruiterer, mitu);
    crate.stand();

    // they come along the road
    film.shoot([18.6, 1.75, 9.0], [19.0, 1.7, 9.15], [25.6, 1.15, 10.6], 44, 6);
    men.forEach((man, i) => this.send(man, TO[i]));
    yield* wait(0.3);
    screen.set({ black: false });
    yield* wait(2.6);
    film.shoot([20.55, 1.6, 10.35], [20.65, 1.58, 10.45], [22.75, 1.25, 11.7], 42, 5);
    yield* until(() => !this.walks(kalu));
    this.face(kalu, fruiterer);
    this.face(fruiterer, kalu);
    yield* wait(0.35);
    yield* this.tell(kalu, fruiterer, SAYS.money, "angry");
    yield* this.tell(fruiterer, kalu, united ? SAYS.refuse : SAYS.tomorrow, united ? "calm" : "worried");

    // no money, no shop
    this.face(men[1], crate.root.position.clone().setY(0.4));
    for (const man of men.slice(2)) this.face(man, fruiterer);
    this.portrait(kalu, fruiterer, 4);
    yield* wait(0.2);
    film.speak(kalu, SAYS.smash);
    yield* wait(SAYS.smash.length - 0.35);

    screen.set({ records: true });
    film.shoot([19.3, 1.5, 12.2], [19.45, 1.5, 12.15], [23.0, 0.95, 11.8], 40, 5);
    this.perform(kalu, "push", 1.5);
    yield* wait(0.45);
    film.silence();
    AudioManager.get().playEffect("punch.mp3", 0.6);
    this.feel("surprised", fruiterer);
    this.perform(fruiterer, "hit_stomach", 0.9);
    yield* this.stagger(fruiterer);
    this.perform(men[1], "kick", 1.3);
    yield* wait(0.42);
    crate.kick();
    AudioManager.get().playEffect("kick.mp3", 0.8);
    yield* wait(1.7);
    screen.set({ records: false });

    // he has to pay after all
    this.feel("sad", fruiterer);
    this.send(kalu, [22.45, 11.5]);
    this.face(kalu, fruiterer);
    this.pair(fruiterer, kalu, 2.1, 36, 4);
    yield* until(() => !this.walks(kalu));
    this.face(kalu, fruiterer);
    yield* this.gift.pass();
    this.gift.stop(); // in Kalu's pocket

    // Mitu has seen everything
    filming.target = kalu;
    filming.atOnce();
    this.face(mitu, kalu);
    this.feel("angry", mitu);
    film.shoot([20.1, 1.42, 12.35], [20.05, 1.42, 12.4], [18.8, 1.3, 13.3], 36, 5);
    yield* wait(0.3);
    yield* film.say(mitu, SAYS.record);

    // and Shanto is there
    this.feel("angry", hero);
    this.look(hero, kalu);
    this.send(hero, HERO);
    film.shoot([23.9, 1.7, 10.5], [23.7, 1.68, 10.45], [19, 1.25, 9.95], 34, 5);
    yield* until(() => !this.walks(hero));
    this.face(hero, kalu);
    for (const man of men) this.face(man, hero);
    this.axis.set(0, 0, -1);
    yield* wait(0.2);
    this.portrait(hero, kalu, 4, 24);
    yield* film.say(hero, SAYS.back);
    this.portrait(kalu, hero, 5, 27);
    this.feel("surprised", kalu);
    yield* wait(0.6);
    this.feel("angry", ...men);
    yield* film.say(kalu, SAYS.again);
    useMissions.getState().decide(united);
    yield* this.close([HERO_START[0], HERO_START[1]], HERO_START[2]);
    this.axis.set(-1, 0, 0);
  }

  /** Two small steps back. */
  private *stagger(who: Character): Story {
    const { z } = who.root.position;
    for (let t = 0; t < 0.45; t += yield) who.root.position.z = z + 0.3 * Math.sin((t / 0.45) * (Math.PI / 2));
  }

  protected override tidy(): void {
    const { crew, gift, mitu, folk } = this;
    gift.stop();
    crew.arrange(AT_FIGHT(crew));
    folk.giveBack(mitu);
    folk.keep(mitu, true);
  }

  protected override hands(dt: number): void {
    this.gift.update(dt, this.crew.fruiterer, this.crew.kalu);
  }
}

/** During the fight the shopkeepers stand back; the men get their places from the fight itself. */
export const AT_FIGHT = (crew: BazaarCrew): [Character, Place][] => [
  [crew.druggist, AT_SHOP.druggist],
  [crew.fruiterer, [21.6, 13.6, NORTH]],
  [crew.ironman, [28.8, 13.6, NORTH]],
  ...crew.men.map((man): [Character, Place] => [man, [26, 9, WEST]]),
];
