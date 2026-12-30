import * as THREE from "three";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import type { CampFire } from "../../world/props/CampFire";
import type { Cycling } from "../Cycling";
import type { Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { type Story, until, wait } from "../story";
import type { DamCrew } from "./DamCrew";
import { FireTalk } from "./FireTalk";
import { FIRE } from "./dam";
import { SAYS } from "./damLines";

/** Who sits on which trunk. */
const [HERO, KALU, RAJU, MITU] = [0, 1, 2, 3];
const PARKING = [50.4, -97.6, 0.5] as const;

/** Mission দ, the evening after the flood: four friends at a fire, and a word that Kalu has never said before. */
export class FiresideScene extends FireTalk {
  readonly name = "fireside";
  override readonly ridesIn = true;
  private readonly cycling: Cycling;
  private readonly crew: DamCrew;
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
    crew: DamCrew,
    kalu: Character,
    mitu: Character,
    fire: CampFire,
  ) {
    super(game, hero, screen, mark, letter, folk, fire, [
      { body: kalu, seated: false },
      { body: mitu, seated: false },
      { body: crew.raju, seated: false, stranger: true },
    ]);
    this.cycling = cycling;
    this.crew = crew;
    this.kalu = kalu;
    this.mitu = mitu;
    this.stage.room = 5;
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
    if (this.cycling.busy) this.cycling.parkAt(...PARKING);
  }

  protected *visit(): Story {
    const { hero, screen, film, crew, kalu, mitu } = this;
    const { raju } = crew;
    const [x, z] = FIRE;
    yield* this.open();
    yield* until(() => crew.loaded);
    crew.show(true);
    this.sits(hero, HERO, 0);
    this.sits(kalu, KALU, 1.3);
    this.sits(raju, RAJU, 2.9);
    this.sits(mitu, MITU, 4.1);
    this.look(hero, kalu);
    this.look(kalu, hero);
    this.look(raju, kalu);
    this.look(mitu, hero);
    this.feel("happy", raju, mitu, hero);
    this.feel("calm", kalu);
    film.shoot([x + 5.2, 1.9, z + 1.6], [x + 4.7, 1.75, z + 1.3], [x - 0.3, 0.75, z], 38, 6);
    yield* wait(0.3);
    screen.set({ black: false });
    yield* wait(2.4);
    this.closeUp(kalu, hero, 5);
    yield* wait(0.5);
    yield* film.say(kalu, SAYS.brother);
    film.silence();
    this.feel("happy", kalu);
    this.closeUp(hero, kalu, 3);
    yield* wait(1.7);
    this.look(raju, mitu);
    this.look(kalu, mitu);
    this.look(hero, mitu);
    this.closeUp(mitu, hero, 5);
    yield* wait(0.2);
    yield* film.say(mitu, SAYS.vote);
    film.silence();
    for (const who of [raju, kalu]) this.look(who, hero);
    this.feel("calm", hero);
    this.closeUp(hero, mitu, 6);
    yield* wait(0.9);
    yield* film.say(hero, SAYS.fight);
    film.silence();
    this.feel("happy", hero);
    film.shoot([x + 4.2, 1.5, z + 0.9], [x + 6.4, 2.6, z + 1.8], [x - 0.3, 0.8, z], 38, 4.5);
    yield* wait(3.2);
    yield* this.close([x + 2.6, z + 1.4], 0.9);
  }

  protected override tidy(): void {
    for (const who of [this.hero, this.kalu, this.mitu, this.crew.raju]) {
      this.stands(who);
      who.play("idle", 0);
    }
  }
}
