import type * as THREE from "three";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Mood } from "../../entities/Face";
import type { Player } from "../../entities/Player";
import type { Point } from "../../world/valopur/plan";
import type { Cycling } from "../Cycling";
import type { Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { wayTo } from "../steer";
import { type Story, until, wait } from "../story";
import { TalkScene } from "./TalkScene";
import type { TraitorCrew } from "./TraitorCrew";
import { SAYS } from "./traitorLines";

/** Those of the party who know what the roof has cost. */
export interface Party {
  mitu: Character;
  kalu: Character;
  teaman: Character;
  crew: TraitorCrew;
}

/** They stand in a ring in his yard; Shanto comes from the house. */
const FROM: Point = [-3.4, 49.8];
const HERO: Point = [-5.3, 51.5];
const MITU: Point = [-6.9, 51.6];
const KALU: Point = [-4.2, 53.1];
const TEAMAN: Point = [-5.3, 54.3];
const IRONMAN: Point = [-7.2, 53.5];
const MIDDLE: Point = [-5.8, 52.8];

/** Mission ট, first step: somebody of the party has told Moti Sardar everything. */
export class SuspectScene extends TalkScene {
  readonly name = "suspect";
  override readonly ridesIn = true;
  private readonly party: Party;
  private readonly cycling: Cycling;
  /** Somebody who usually stands here. */
  private readonly neighbour: Character;

  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    mark: THREE.Vector3,
    letter: string,
    folk: Townsfolk,
    cycling: Cycling,
    party: Party,
    neighbour: Character,
  ) {
    super(game, hero, screen, mark, letter, folk, [
      { body: party.mitu, seated: false },
      { body: party.kalu, seated: false },
      { body: party.teaman, seated: false },
      { body: party.crew.ironman, seated: false, stranger: true },
    ]);
    this.party = party;
    this.cycling = cycling;
    this.neighbour = neighbour;
    this.stage.room = 6;
    this.axis.set(1, 0, 0.1).normalize();
  }

  hint(at: THREE.Vector3): string | null {
    const near = this.tmp.subVectors(at, this.marker.root.position).length() < 12;
    return near && this.marker.shown ? "দলের সভা শুরু করতে লাল চিহ্নের কাছে যাও" : null;
  }

  protected override halt(): void {
    if (this.cycling.busy) this.cycling.halt();
    else super.halt();
  }

  protected override settle(): void {
    if (this.cycling.busy) this.cycling.parkAt(-1.6, 49.4, 0.6);
  }

  protected *visit(): Story {
    const { hero, film, screen, party } = this;
    const { mitu, kalu, teaman, crew } = party;
    const { ironman } = crew;
    yield* this.open();
    void crew.load();
    yield* until(() => crew.loaded);
    crew.show(ironman);
    this.folk.hide(this.neighbour);
    const middle = this.on(MIDDLE);
    const ring: [Character, Point, Mood][] = [
      [mitu, MITU, "worried"],
      [kalu, KALU, "calm"],
      [teaman, TEAMAN, "worried"],
      [ironman, IRONMAN, "doubtful"],
    ];
    for (const [who, at, mood] of ring) {
      this.put(who, at, wayTo(this.on(at), middle));
      this.fold(who);
      this.feel(mood, who);
    }
    this.put(hero, FROM, wayTo(this.on(FROM), this.on(HERO)));
    this.feel("calm", hero);
    this.all(hero);
    this.look(hero, mitu);

    const y = middle.y;
    film.shoot([-3.9, y + 2.1, 57.9], [-4.1, y + 1.95, 57.3], [-5.7, y + 1.15, 52], 46, 6);
    this.send(hero, HERO);
    yield* wait(0.3);
    screen.set({ black: false });
    yield* until(() => !this.walks(hero));
    this.face(hero, mitu);
    yield* wait(0.5);

    this.all(mitu);
    yield* this.tell(mitu, hero, SAYS.price, "worried");
    this.all(teaman);
    this.feel("surprised", mitu, kalu);
    yield* this.tell(teaman, hero, SAYS.foe, "angry");
    // everybody looks at Kalu
    this.all(ironman);
    yield* this.tell(ironman, kalu, SAYS.blame, "doubtful");
    this.all(kalu);
    this.feel("doubtful", teaman, mitu);
    film.shoot([-1.7, y + 1.75, 51.2], [-1.9, y + 1.72, 51.4], [-5.6, y + 1.35, 53.3], 40, 3);
    yield* wait(1.3);
    this.face(kalu, hero);
    yield* this.tell(kalu, hero, SAYS.left, "sad");
    this.all(hero);
    this.face(hero, kalu);
    this.feel("calm", mitu, teaman);
    yield* this.tell(hero, kalu, SAYS.proof, "calm");
    film.shoot([-4.1, y + 1.95, 57.3], [-3.9, y + 2.1, 57.9], [-5.7, y + 1.15, 52], 46, 4);
    yield* wait(1.6);
    yield* this.close(HERO, 1.2);
  }

  /** All the others turn their heads to him. */
  private all(speaker: Character): void {
    const { mitu, kalu, teaman, crew } = this.party;
    for (const who of [this.hero, mitu, kalu, teaman, crew.ironman]) if (who !== speaker) this.look(who, speaker);
  }

  protected override tidy(): void {
    this.folk.bringHome(this.neighbour);
  }
}
