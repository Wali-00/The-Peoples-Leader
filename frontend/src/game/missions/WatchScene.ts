import * as THREE from "three";
import { AudioManager } from "../../audio/AudioManager";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import { POSTER, POSTER_SIZE, type PosterSheet } from "../../world/props/FalsePoster";
import type { Point } from "../../world/valopur/plan";
import type { Cycling } from "../Cycling";
import type { Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { wayTo } from "../steer";
import { type Story, until, wait } from "../story";
import { NORTH } from "../villagers";
import { Action } from "./FilmScene";
import type { Filming } from "./Filming";
import type { PosterCrew } from "./PosterCrew";
import { TalkScene } from "./TalkScene";
import { axes } from "./body";
import { SAYS } from "./posterLines";

/** Behind the trunk of the big tree, on one knee; from there one sees the wall of the school. */
const HERO: Point = [-25.35, -23.75];
const MITU: Point = [-26.45, -23.65];
/** Then they come nearer. */
const NEAR: { hero: Point; mitu: Point } = { hero: [-24.6, -30.4], mitu: [-25.75, -31.2] };
const BABU: { from: Point; at: Point; away: Point } = { from: [-18.6, -36.4], at: [-25.4, -42.36], away: [-29.6, -37.4] };
/** Where the player runs off. */
export const CHASE_START: { at: Point; turned: number } = { at: [-27.2, -37.2], turned: -0.34 };

/** Mission ঞ, fourth step: at night they wait behind the tree until somebody pastes posters again. */
export class WatchScene extends TalkScene {
  readonly name = "watch";
  override readonly ridesIn = true;
  private readonly mitu: Character;
  private readonly crew: PosterCrew;
  private readonly cycling: Cycling;
  private readonly filming: Filming;
  private readonly sheet: PosterSheet;
  private readonly nightFalls: () => Promise<void>;
  private readonly pastes = new Action();
  private time = 0;

  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    mark: THREE.Vector3,
    letter: string,
    folk: Townsfolk,
    cycling: Cycling,
    mitu: Character,
    crew: PosterCrew,
    filming: Filming,
    sheet: PosterSheet,
    nightFalls: () => Promise<void>,
  ) {
    super(game, hero, screen, mark, letter, folk, [
      { body: mitu, seated: false, stays: true },
      { body: crew.babu, seated: false, stranger: true },
    ]);
    this.mitu = mitu;
    this.crew = crew;
    this.cycling = cycling;
    this.filming = filming;
    this.sheet = sheet;
    this.nightFalls = nightFalls;
    this.stage.room = 5;
    this.axis.set(1, 0, 0);
  }

  hint(at: THREE.Vector3): string | null {
    const near = this.tmp.subVectors(at, this.marker.root.position).length() < 14;
    return near && this.marker.shown ? "বড় গাছটার আড়ালে লাল চিহ্নের কাছে যাও" : null;
  }

  protected override halt(): void {
    if (this.cycling.busy) this.cycling.halt();
    else super.halt();
  }

  protected override settle(): void {
    if (this.cycling.busy) this.cycling.parkAt(-31.6, -21.4, 0.4);
  }

  protected *visit(): Story {
    const { crew } = this;
    yield* this.open();
    void crew.load();
    yield* until(() => crew.loaded);
    yield* this.pass("রাত ১০টা", async () => {
      await this.nightFalls();
      this.prepare();
    });
    yield* this.waits();
    yield* this.films();
    yield* this.close(CHASE_START.at, CHASE_START.turned);
  }

  private prepare(): void {
    const { hero, mitu, crew, filming, sheet } = this;
    const { babu } = crew;
    crew.show(babu);
    sheet.set("torn");
    this.put(hero, HERO, NORTH + 0.15);
    this.put(mitu, MITU, NORTH - 0.2);
    for (const who of [hero, mitu]) {
      this.lies(who);
      who.play("crouch", 0);
    }
    this.put(babu, BABU.from, wayTo(this.on(BABU.from), this.on(BABU.at)));
    this.look(hero, POSTER);
    this.look(mitu, POSTER);
    this.fold(mitu, true);
    filming.carried = true;
    filming.target = null;
    filming.atOnce();
    this.feel("angry", hero);
    this.feel("worried", mitu, babu);
  }

  /** Behind the tree: somebody comes. */
  private *waits(): Story {
    const { film, screen, hero, mitu, crew } = this;
    const { babu } = crew;
    film.shoot([-27.6, 1.75, -20.2], [-27.3, 1.6, -20.8], [-24.2, 0.95, -33], 46, 7, 1.7);
    yield* wait(0.3);
    screen.set({ black: false });
    yield* wait(1.4);
    this.send(babu, BABU.at, 1.5);
    this.look(mitu, babu);
    this.look(hero, babu);
    yield* wait(0.8);
    film.shoot([-25.2, 1.15, -25.9], [-25.35, 1.14, -25.8], [-26.1, 1.0, -23.6], 38, 5, 2.1);
    yield* wait(0.2);
    yield* film.say(mitu, SAYS.hush);
    // he looks round, and goes to the wall
    film.shoot([-20.6, 1.6, -42.0], [-21.0, 1.55, -41.8], [-24.2, 1.2, -40.6], 44, 4, 1.7);
    yield* until(() => !this.walks(babu));
    this.face(babu, POSTER);
    yield* wait(0.5);
    // the paper hangs already; he strokes it smooth
    this.sheet.set("hangs");
    this.still(babu);
    this.pastes.on = true;
    this.pastes.far = 1;
    AudioManager.get().playEffect("paper.mp3", 0.9);
    film.shoot([-23.9, 1.75, -41.6], [-24.0, 1.72, -41.65], [-25.5, 1.6, -42.6], 42, 4, 1.8);
    yield* wait(2.4);
  }

  /** They come nearer, Mitu films, and he runs. */
  private *films(): Story {
    const { film, screen, hero, mitu, crew, filming, pastes } = this;
    const { babu } = crew;
    for (const who of [hero, mitu]) {
      this.stands(who);
      who.play("idle", 0);
    }
    this.put(hero, NEAR.hero, NORTH);
    this.put(mitu, NEAR.mitu, NORTH);
    this.face(hero, babu);
    this.face(mitu, babu);
    film.shoot([-23.0, 1.65, -33.4], [-23.1, 1.63, -33.3], [-25.0, 1.5, -30.5], 32, 5, 2.1);
    yield* wait(0.25);
    filming.target = babu;
    yield* film.say(hero, SAYS.film);
    // what her camera sees: the small lamp shines on him, and he turns round
    screen.set({ records: true });
    film.shoot([-25.6, 1.55, -34.6], [-25.55, 1.55, -35.6], [-25.4, 1.45, -42.4], 20, 6, 1.6);
    yield* wait(1.5);
    pastes.on = false;
    this.face(babu, mitu);
    this.feel("surprised", babu);
    yield* wait(0.55);
    yield* film.say(babu, SAYS.who);
    screen.set({ records: false });
    film.shoot([-23.4, 1.6, -33.2], [-23.6, 1.6, -33.0], [-24.7, 1.55, -30.4], 28, 4, 2.1);
    this.feel("angry", hero);
    yield* wait(0.15);
    film.speak(hero, SAYS.stop);
    yield* wait(1.2);
    this.send(babu, BABU.away, 4.2);
    film.shoot([-22.6, 1.9, -36.6], [-23.2, 1.8, -36.8], [-27.6, 1.0, -40.6], 46, 4, 1.6);
    yield* wait(SAYS.stop.length - 1.0);
    film.silence();
  }

  protected override tidy(): void {
    this.pastes.stop();
    this.filming.target = null;
    for (const who of [this.hero, this.mitu]) this.stands(who);
    this.mitu.play("idle", 0);
    this.face(this.mitu, this.crew.babu);
  }

  protected override hands(dt: number): void {
    this.time += dt;
    const weight = this.pastes.update(dt, 6);
    if (weight < 0.02) return;
    const { babu } = this.crew;
    const { ahead, right } = axes(babu.root.rotation.y);
    const { pose } = babu;
    // both flat hands go over the paper, one high, one low
    for (const [side, s] of [["Right", 1], ["Left", -1]] as const) {
      const rub = Math.sin(this.time * 4.2 + s) * 0.11;
      const at = POSTER.clone().addScaledVector(right, s * POSTER_SIZE.wide * 0.27 + rub * 0.4);
      at.y += (s > 0 ? 0.16 : -0.1) + rub;
      at.addScaledVector(ahead, -0.07).addScaledVector(new THREE.Vector3(0, 1, 0), -0.1);
      pose.reach(side, at, right.clone().multiplyScalar(s * 0.8).setY(-0.6).normalize(), weight);
      pose.aimHand(side, { fingers: new THREE.Vector3(0, 1, 0).addScaledVector(right, -s * 0.25), palm: ahead }, weight);
      pose.curlFingers(side, 0.05, weight);
    }
  }
}
