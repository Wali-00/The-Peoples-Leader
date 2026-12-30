import * as THREE from "three";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import type { DamFile } from "../../world/props/DamFile";
import type { Point } from "../../world/valopur/plan";
import type { Cycling } from "../Cycling";
import type { Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { type Story, until, wait } from "../story";
import { EAST, WEST } from "../villagers";
import type { FileCrew } from "./FileCrew";
import { Action } from "./FilmScene";
import { TalkScene } from "./TalkScene";
import { axes } from "./body";
import { SAYS } from "./fileLines";
import { HandOver } from "./holding";

const UP = new THREE.Vector3(0, 1, 0);
/** In the yard before his house. */
const HERO: Point = [-4.5, 51.5];
const MITU: Point = [-3.45, 51.15];
const SARDAR: { from: Point; at: Point; away: Point } = { from: [-10.2, 53.6], at: [-6.0, 51.75], away: [-12.6, 55.4] };
/** The evening is dark for a face. */
const DUSK = 1.15;

/** Mission ধ, last step: Mitu gets the file, and Moti Sardar says what he will do. */
export class ThreatScene extends TalkScene {
  readonly name = "threat";
  override readonly ridesIn = true;
  private readonly cycling: Cycling;
  private readonly crew: FileCrew;
  private readonly mitu: Character;
  private readonly file: DamFile;
  private readonly handOver: HandOver;
  /** He usually stands in this yard. */
  private readonly neighbour: Character;
  private readonly offers = new Action();
  private readonly takes = new Action();
  private given = false;

  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    mark: THREE.Vector3,
    letter: string,
    folk: Townsfolk,
    cycling: Cycling,
    crew: FileCrew,
    mitu: Character,
    file: DamFile,
    neighbour: Character,
  ) {
    super(game, hero, screen, mark, letter, folk, [
      { body: mitu, seated: false },
      { body: crew.sardar, seated: false, stranger: true },
    ]);
    this.cycling = cycling;
    this.crew = crew;
    this.mitu = mitu;
    this.file = file;
    this.handOver = new HandOver(file);
    this.neighbour = neighbour;
    this.stage.room = 6;
    this.axis.set(0, 0, 1);
  }

  hint(at: THREE.Vector3): string | null {
    const near = this.tmp.subVectors(at, this.marker.root.position).length() < 12;
    return near && this.marker.shown ? "মিতু উঠানে অপেক্ষা করছে। লাল চিহ্নের কাছে যাও" : null;
  }

  protected override halt(): void {
    if (this.cycling.busy) this.cycling.halt();
    else super.halt();
  }

  protected override settle(): void {
    if (this.cycling.busy) this.cycling.parkAt(-1.6, 49.4, 0.6);
  }

  protected *visit(): Story {
    const { hero, mitu, crew, film, screen } = this;
    yield* this.open();
    yield* until(() => crew.loaded);
    this.folk.hide(this.neighbour);
    this.put(hero, HERO, EAST);
    this.put(mitu, MITU, WEST);
    this.face(hero, mitu);
    this.face(mitu, hero);
    this.still(mitu);
    this.feel("calm", hero);
    this.feel("happy", mitu);
    this.file.fold();
    this.offers.on = true;
    this.pair(hero, mitu, 2.3, 36, 5, DUSK);
    yield* wait(0.4);
    screen.set({ black: false });
    yield* wait(0.6);
    this.takes.on = true;
    yield* wait(0.7);
    this.given = true;
    yield* wait(0.35);
    this.offers.on = false;
    yield* wait(0.3);
    this.portrait(mitu, hero, SAYS.papers.length + 1, 31, DUSK);
    yield* wait(0.15);
    yield* film.say(mitu, SAYS.papers);
    yield* this.threatens();
    yield* this.close([-4.6, 50.6], WEST);
  }

  /** He has heard it already. */
  private *threatens(): Story {
    const { hero, mitu, crew, film } = this;
    const { sardar } = crew;
    crew.show(sardar);
    this.put(sardar, SARDAR.from, EAST);
    this.look(sardar, hero);
    this.feel("scornful", sardar);
    this.look(mitu, sardar);
    this.look(hero, sardar);
    film.shoot([-2.6, 2.1, 53.6], [-2.8, 2.05, 53.5], [-7.4, 1.15, 52.2], 44, 5, DUSK);
    this.send(sardar, SARDAR.at, 1.5);
    yield* wait(0.5);
    this.face(hero, sardar);
    this.feel("surprised", mitu);
    this.feel("angry", hero);
    yield* until(() => !this.walks(sardar));
    this.face(sardar, hero);
    yield* wait(0.2);
    this.feel("angry", sardar);
    this.portrait(sardar, hero, SAYS.threat.length + 1, 30, DUSK);
    yield* wait(0.2);
    yield* film.say(sardar, SAYS.threat);
    this.feel("worried", mitu);
    this.portrait(hero, sardar, SAYS.stand.length + 1, 30, DUSK);
    yield* wait(0.2);
    yield* film.say(hero, SAYS.stand);
    this.look(sardar, null);
    this.send(sardar, SARDAR.away, 1.4);
    film.shoot([-1.5, 2.0, 54.1], [-1.3, 2.05, 54.3], [-5.5, 1.1, 51.8], 44, 4, DUSK);
    yield* wait(2.1);
  }

  protected override hands(dt: number): void {
    const { hero, mitu, file } = this;
    const far = { offer: this.offers.update(dt), take: this.takes.update(dt) };
    if (!file.root.visible) return;
    const { ahead } = axes(hero.root.rotation.y);
    const at = hero.root.position.clone().addScaledVector(ahead, 0.34);
    at.y += 1.08;
    this.handOver.update(hero, mitu, { at, into: ahead, front: UP }, far, this.given);
  }

  protected override tidy(): void {
    this.offers.stop();
    this.takes.stop();
    this.given = false;
    this.file.hide();
    this.crew.show();
    this.folk.bringHome(this.neighbour);
  }
}
