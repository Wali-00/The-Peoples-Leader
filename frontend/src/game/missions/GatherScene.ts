import type * as THREE from "three";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import type { Cycling } from "../Cycling";
import type { Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { type Story, until, wait } from "../story";
import type { March } from "./March";
import type { PeaceCrew } from "./PeaceCrew";
import { TalkScene } from "./TalkScene";
import { SAYS } from "./peaceLines";

/** Shanto stands so far before the first row. */
const LEADS = 1.9;

/** Mission ঠ, third step: both hamlets have come to the school, and the march begins. */
export class GatherScene extends TalkScene {
  readonly name = "gather";
  override readonly ridesIn = true;
  private readonly mitu: Character;
  private readonly cycling: Cycling;
  private readonly crew: PeaceCrew;
  private readonly march: March;
  /** Puts everybody into the rows, behind the black picture. */
  private readonly gathers: () => void;
  /** The crowd answers aloud. */
  private readonly answers: () => void;

  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    mark: THREE.Vector3,
    letter: string,
    folk: Townsfolk,
    cycling: Cycling,
    mitu: Character,
    crew: PeaceCrew,
    march: March,
    gathers: () => void,
    answers: () => void,
  ) {
    super(game, hero, screen, mark, letter, folk, [{ body: mitu, seated: false, stays: true }]);
    this.mitu = mitu;
    this.cycling = cycling;
    this.crew = crew;
    this.march = march;
    this.gathers = gathers;
    this.answers = answers;
    this.stage.room = 6;
  }

  hint(at: THREE.Vector3): string | null {
    const near = this.tmp.subVectors(at, this.marker.root.position).length() < 9;
    return near && this.marker.shown ? "সবাই তোমার অপেক্ষায়। মিছিল শুরু করতে লাল চিহ্নের কাছে যাও" : null;
  }

  protected override halt(): void {
    if (this.cycling.busy) this.cycling.halt();
    else super.halt();
  }

  protected override settle(): void {
    if (this.cycling.busy) this.cycling.parkAt(16.6, -56.6, -2);
  }

  protected *visit(): Story {
    const { hero, mitu, film, screen, crew, march } = this;
    yield* this.open();
    void crew.load();
    yield* until(() => crew.loaded);
    this.gathers();
    const front = march.route.at(LEADS);
    const along = { x: Math.sin(front.turned), z: Math.cos(front.turned) };
    this.put(hero, [front.x, front.z], front.turned + Math.PI);
    // Mitu has come forward to him
    const near = march.route.at(LEADS - 0.35, 1.15);
    this.put(mitu, [near.x, near.z], front.turned + Math.PI / 2);
    this.face(mitu, hero);
    this.look(hero, mitu);
    this.still(mitu);
    this.feel("worried", mitu);
    this.feel("calm", hero);
    const { y } = this.on([front.x, front.z]);
    const eye = (far: number, aside: number, up: number): [number, number, number] => {
      const p = march.route.at(0, aside);
      return [p.x + along.x * far, y + up, p.z + along.z * far];
    };
    film.shoot(eye(6.4, -2.4, 2.5), eye(5.7, -2, 2.3), eye(-1.2, 0, 1.15), 44, 5);
    yield* wait(0.35);
    screen.set({ black: false });
    yield* wait(1.4);
    this.axis.set(along.x, 0, along.z);
    yield* this.tell(mitu, hero, SAYS.nobody, "worried");
    // now he speaks to all of them
    this.look(hero, this.on([march.route.at(-3).x, march.route.at(-3).z]).setY(y + 1.5));
    film.shoot(eye(-0.5, -1.95, 1.72), eye(-0.3, -1.85, 1.7), eye(1.9, 0.2, 1.42), 38, 5);
    this.feel("happy", mitu);
    this.feel("calm", hero);
    yield* wait(0.15);
    yield* film.say(hero, SAYS.go);
    film.shoot(eye(6, 1.3, 2.1), eye(5.6, 1.2, 2.05), eye(-1, 0, 1.55), 42, 4);
    yield* wait(0.1);
    this.answers();
    march.shout(true);
    yield* wait(1.5);
    march.shout(false);
    yield* wait(0.4);
    yield* this.close([front.x, front.z], front.turned);
  }
}
