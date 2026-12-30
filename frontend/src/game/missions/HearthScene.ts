import type * as THREE from "three";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import type { CampFire } from "../../world/props/CampFire";
import type { Point } from "../../world/valopur/plan";
import type { Cycling } from "../Cycling";
import type { Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { type Story, until, wait } from "../story";
import { EAST, WEST } from "../villagers";
import { FireTalk } from "./FireTalk";
import type { MpCrew } from "./MpCrew";
import { FIRE } from "./mp";
import { SAYS } from "./mpLines";

/** Who sits on which trunk. */
const [HERO, KALU, RAJU, MITU] = [0, 1, 2, 3];
/** Mitu says good night at the edge of the yard, and goes home along the lane. */
const GOODBYE: { hero: Point; mitu: Point } = { hero: [-8.6, 48.6], mitu: [-9.75, 48.75] };
const HOMEWARD: { from: Point; to: Point } = { from: [-22.4, 52.6], to: [-29.5, 53.1] };
/** Two men come out of the dark behind her. */
const LURK: { from: Point; to: Point }[] = [
  { from: [-15.8, 50.0], to: [-24.2, 51.9] },
  { from: [-14.4, 49.9], to: [-23.2, 51.0] },
];
/** So much brighter the picture is where only the moon shines. */
const MOONLIGHT = 1.5;

/** Mission ন, the end: the last good evening of four friends, and a cry in the night. */
export class HearthScene extends FireTalk {
  readonly name = "hearth";
  override readonly ridesIn = true;
  private readonly cycling: Cycling;
  private readonly crew: MpCrew;
  private readonly kalu: Character;
  private readonly mitu: Character;

  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    mark: THREE.Vector3,
    letter: string,
    folk: Townsfolk,
    cycling: Cycling,
    crew: MpCrew,
    kalu: Character,
    mitu: Character,
    fire: CampFire,
  ) {
    super(game, hero, screen, mark, letter, folk, fire, [
      { body: kalu, seated: false },
      { body: mitu, seated: false },
      ...[crew.raju, ...crew.men].map((body) => ({ body, seated: false, stranger: true })),
    ]);
    this.cycling = cycling;
    this.crew = crew;
    this.kalu = kalu;
    this.mitu = mitu;
    this.stage.room = 6;
    this.axis.set(0, 0, 1);
  }

  hint(at: THREE.Vector3): string | null {
    const near = this.tmp.subVectors(at, this.marker.root.position).length() < 10;
    return near && this.marker.shown ? "আগুনের পাশে বন্ধুদের কাছে যাও" : null;
  }

  protected override halt(): void {
    if (this.cycling.busy) this.cycling.halt();
    else super.halt();
  }

  protected override settle(): void {
    if (this.cycling.busy) this.cycling.parkAt(3.4, 49.6, 0.6);
  }

  protected *visit(): Story {
    const { hero, screen, film, crew, kalu, mitu } = this;
    const { raju } = crew;
    const [x, z] = FIRE;
    yield* this.open();
    yield* until(() => crew.loaded);
    crew.show(raju);
    this.sits(hero, HERO, 0);
    this.sits(kalu, KALU, 1.3);
    this.sits(raju, RAJU, 2.9);
    this.sits(mitu, MITU, 4.1);
    for (const who of [hero, raju, mitu]) this.look(who, kalu);
    this.look(kalu, hero);
    this.feel("happy", raju, mitu, hero);
    this.feel("calm", kalu);
    film.shoot([x + 4.3, 1.9, z + 1.6], [x + 3.9, 1.75, z + 1.3], [x - 0.3, 0.75, z], 44, 5);
    yield* wait(0.3);
    screen.set({ black: false });
    yield* wait(1.9);
    this.closeUp(kalu, hero, 6);
    this.feel("sad", kalu);
    yield* wait(0.4);
    yield* film.say(kalu, SAYS.mother);
    this.feel("sad", hero);
    this.closeUp(hero, kalu, 3);
    yield* wait(1.6);
    for (const who of [hero, kalu, mitu]) this.look(who, raju);
    this.look(raju, hero);
    this.closeUp(raju, hero, 6);
    yield* wait(0.3);
    yield* film.say(raju, SAYS.front);
    this.feel("happy", hero, kalu);
    film.shoot([x + 3.8, 1.5, z + 0.9], [x + 4.2, 1.65, z + 1.1], [x - 0.3, 0.8, z], 42, 4);
    yield* wait(1.6);
    yield* this.goodbye();
    yield* this.cry();
    yield* this.close([-10.2, 50.6], WEST);
  }

  /** Both of them alone, for the last time. */
  private *goodbye(): Story {
    const { hero, mitu, film, screen } = this;
    screen.set({ black: true });
    yield* wait(0.5);
    for (const who of [hero, mitu]) {
      this.stands(who);
      who.play("idle", 0);
    }
    this.put(hero, GOODBYE.hero, WEST);
    this.put(mitu, GOODBYE.mitu, EAST);
    this.face(hero, mitu);
    this.face(mitu, hero);
    this.feel("happy", hero, mitu);
    this.pair(hero, mitu, 2.4, 36, 4, MOONLIGHT);
    screen.set({ black: false });
    yield* wait(1.3);
    this.portrait(mitu, hero, SAYS.sir.length + 1, 30, MOONLIGHT);
    yield* wait(0.2);
    yield* film.say(mitu, SAYS.sir);
    this.portrait(hero, mitu, SAYS.only.length + 2, 30, MOONLIGHT);
    yield* wait(0.3);
    yield* film.say(hero, SAYS.only);
    this.portrait(mitu, hero, 3, 30, MOONLIGHT);
    yield* wait(1.5);
  }

  /** She walks home alone, and somebody is behind her. */
  private *cry(): Story {
    const { hero, mitu, crew, film, screen } = this;
    crew.show(crew.raju, ...crew.men);
    // the kitchen hides him from the lane
    this.put(hero, [-8, 53.4], WEST);
    this.put(mitu, HOMEWARD.from, WEST);
    this.look(mitu, null);
    this.feel("calm", mitu);
    this.send(mitu, HOMEWARD.to, 1.15);
    film.shoot([-29.2, 1.6, 50.9], [-29.4, 1.6, 50.9], [-21.5, 1.0, 52.7], 34, 7, MOONLIGHT);
    crew.men.forEach((man, i) => {
      this.put(man, LURK[i].from, WEST);
      this.look(man, mitu);
      this.feel("angry", man);
      this.send(man, LURK[i].to, 1.9);
    });
    yield* wait(3.5);
    // by the fire Shanto hears it
    this.put(hero, [-10.4, 50.4], EAST);
    this.look(hero, null);
    this.feel("happy", hero);
    film.shoot([-8.8, 1.72, 51.2], [-8.95, 1.71, 51.12], [-10.4, 1.55, 50.4], 32, 6, MOONLIGHT);
    yield* wait(1.2);
    film.speak(mitu, SAYS.scream);
    yield* wait(0.35);
    this.feel("surprised", hero);
    this.face(hero, this.on([-24, 52.6]));
    yield* wait(SAYS.scream.length);
    film.silence();
    screen.set({ black: true });
    yield* wait(0.6);
  }

  protected override tidy(): void {
    this.crew.show(this.crew.raju);
    for (const who of [this.hero, this.kalu, this.mitu, this.crew.raju]) {
      this.stands(who);
      who.play("idle", 0);
    }
  }
}
