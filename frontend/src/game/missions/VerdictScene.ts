import * as THREE from "three";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import { DEED, type Deed } from "../../world/props/Deed";
import type { Point } from "../../world/valopur/plan";
import type { Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { type Story, until, wait } from "../story";
import { Action, FilmScene } from "./FilmScene";
import { axes, eyesOf } from "./body";
import { greet, holdArm, readPage } from "./gestures";
import { HandOver } from "./holding";
import { SAYS } from "./landLines";

/** On the veranda of the headman, who sits on his bench and looks east. */
const FROM: Point = [6.35, 30.1];
const HERO: Point = [6.3, 32.55];
const RAHIM: Point = [6.45, 31.4];
const NEARER: Point = [6.34, 31.94];
const MAJHI: Point = [6.4, 33.6];
const GOON: Point = [6.1, 29.9];
/** Afterwards, in his yard. */
const YARD: { hero: Point; goon: Point; ear: Point } = {
  hero: [10.2, 29.6],
  goon: [7.9, 28.6],
  ear: [9.72, 29.28],
};
const UP = new THREE.Vector3(0, 1, 0);

/** Who takes part, besides Shanto. */
export interface Court {
  headman: Character;
  guest: Character;
  rahim: Character;
  majhi: Character;
  goon: Character;
}

/** Mission গ, last step: the headman sees the deed, hears the witness and decides. */
export class VerdictScene extends FilmScene {
  readonly name = "verdict";
  private readonly court: Court;
  private readonly deed: Deed;
  private readonly handOver: HandOver;
  private given = false;
  private readonly salam = new Action();
  private readonly offer = new Action();
  private readonly take = new Action();
  private readonly read = new Action();
  private readonly nod = new Action();
  private readonly blesses = new Action();
  private time = 0;

  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    mark: THREE.Vector3,
    letter: string,
    folk: Townsfolk,
    court: Court,
    deed: Deed,
  ) {
    super(game, hero, screen, mark, letter, folk, [
      { body: court.headman, seated: true },
      { body: court.guest, seated: true },
      { body: court.rahim, seated: false },
      { body: court.majhi, seated: false },
      { body: court.goon, seated: false },
    ]);
    this.court = court;
    this.deed = deed;
    this.handOver = new HandOver(deed);
    this.stage.room = 4;
  }

  hint(at: THREE.Vector3): string | null {
    const near = this.tmp.subVectors(at, this.marker.root.position).length() < 9;
    return near && this.marker.shown ? "সালিশ বসবে। লাল চিহ্নের কাছে যাও" : null;
  }

  protected *visit(): Story {
    const { hero, film, screen, folk, deed } = this;
    const { headman, guest, rahim, majhi, goon } = this.court;
    yield* this.open();
    this.put(rahim, RAHIM, -1.1);
    this.put(majhi, MAJHI, -2.2);
    this.put(goon, GOON, -0.3);
    this.put(hero, FROM, 0);
    hero.root.position.copy(this.on([6.35, 30.75]));
    for (const who of [rahim, majhi, goon]) this.face(who, headman);
    for (const who of [headman, guest]) this.look(who, hero);
    this.look(hero, headman);
    this.feel("worried", rahim, majhi);
    this.feel("scornful", goon);
    this.feel("calm", hero, headman, guest);

    // everybody has come
    film.shoot([5.65, 2.35, 34.75], [5.65, 2.32, 34.55], [5.85, 1.45, 31.6], 57, 5);
    this.send(hero, HERO);
    yield* wait(0.4);
    screen.set({ black: false });
    yield* until(() => !this.walks(hero));
    this.face(hero, headman);
    this.salam.on = true;
    yield* wait(1.1);
    this.salam.on = false;
    yield* wait(0.5);
    film.shoot([6.4, 1.9, 31.95], [6.32, 1.9, 32.0], [5.2, 1.7, 32.65], 27, 3.5);
    yield* wait(0.15);
    yield* film.say(headman, SAYS.tell);

    // the deed goes into his hands
    film.shoot([5.3, 2.15, 33.75], [5.35, 2.15, 33.68], [6.28, 2.13, 32.55], 28, 3);
    deed.fold();
    this.offer.on = true;
    yield* wait(0.15);
    film.speak(hero, SAYS.show);
    yield* wait(1.5);
    film.shoot([6.0, 2.15, 34.75], [5.97, 2.1, 34.65], [5.75, 1.72, 32.6], 38, 4);
    this.take.on = true;
    yield* wait(0.85);
    this.given = true;
    yield* wait(0.75);
    this.offer.on = false;
    yield* wait(SAYS.show.length - 2.95);
    film.silence();

    // he reads it, and the others wait
    this.take.on = false;
    this.read.on = true;
    this.read.far = 1;
    deed.unfold();
    this.feel("doubtful", headman);
    film.shoot([6.2, 1.98, 33.5], [6.1, 1.95, 33.42], [5.3, 1.62, 32.65], 33, 4);
    yield* wait(2.4);
    this.feel("angry", goon);
    film.shoot([5.5, 2.12, 31.2], [5.5, 2.12, 31.15], [6.1, 2.13, 29.9], 28, 3);
    this.look(goon, hero);
    yield* wait(1.4);

    // the witness
    this.look(goon, majhi);
    film.shoot([5.35, 2.12, 32.75], [5.45, 2.12, 32.85], [6.4, 2.07, 33.6], 29, 5);
    for (const who of [headman, guest, hero, rahim]) this.look(who, majhi);
    this.look(majhi, goon);
    yield* wait(0.7);
    this.look(majhi, headman);
    this.feel("calm", majhi);
    yield* wait(0.3);
    yield* film.say(majhi, SAYS.saw);

    // the verdict
    this.read.on = false;
    this.read.far = 0;
    deed.hide();
    this.feel("calm", headman);
    this.look(majhi, headman);
    this.look(headman, hero);
    for (const who of [guest, hero, rahim, goon]) this.look(who, headman);
    film.shoot([6.4, 1.92, 31.95], [6.25, 1.9, 32.05], [5.2, 1.7, 32.65], 25, 4.5);
    this.nod.on = true;
    yield* wait(0.6);
    this.nod.on = false;
    film.speak(headman, SAYS.verdict);
    yield* wait(1.9);
    this.look(headman, rahim);
    yield* wait(SAYS.verdict.length - 1.75);
    film.silence();
    this.feel("happy", rahim, hero, majhi, guest, headman);

    // an old man gets his land back
    this.face(rahim, hero);
    this.face(hero, rahim);
    this.send(rahim, NEARER);
    film.shoot([5.25, 2.15, 33.1], [5.3, 2.15, 33.0], [6.35, 2.02, 32.05], 36, 5);
    yield* until(() => !this.walks(rahim));
    this.blesses.on = true;
    yield* wait(0.3);
    yield* film.say(rahim, SAYS.bless);
    yield* wait(0.7);
    screen.set({ black: true });
    yield* wait(0.5);

    // somebody waits for Shanto outside
    this.blesses.stop();
    for (const who of [rahim, majhi]) folk.bringHome(who);
    this.put(hero, YARD.hero, 1.3);
    this.put(goon, YARD.goon, 1.2);
    this.look(hero, new THREE.Vector3(18, 1.5, 32));
    this.face(goon, hero);
    this.feel("scornful", goon);
    film.shoot([7.6, 1.8, 30.75], [7.75, 1.76, 30.6], [10.0, 1.45, 29.5], 34, 6);
    this.send(goon, YARD.ear);
    yield* wait(0.35);
    screen.set({ black: false });
    yield* until(() => !this.walks(goon));
    this.face(goon, hero);
    yield* wait(0.25);
    this.still(goon); // a low voice, without his hands
    film.speak(goon, SAYS.threat);
    yield* wait(1.2);
    this.feel("angry", hero);
    yield* wait(SAYS.threat.length - 1.05);
    film.silence();
    film.shoot([11.55, 1.66, 29.5], [11.4, 1.66, 29.52], [10.2, 1.6, 29.55], 27, 3);
    yield* wait(2);
    yield* this.close(YARD.hero, 1.3);
  }

  protected tidy(): void {
    const { salam, offer, take, read, nod, blesses } = this;
    for (const action of [salam, offer, take, read, nod, blesses]) action.stop();
    this.given = false;
    this.deed.hide();
    this.folk.hide(this.court.goon);
  }

  protected hands(dt: number): void {
    const { hero, deed } = this;
    const { headman, rahim } = this.court;
    this.time += dt;
    greet(hero, this.salam.update(dt));
    holdArm(rahim, hero, this.blesses.update(dt, 4));
    const nod = this.nod.update(dt);
    if (nod > 0.02) headman.pose.nod(Math.sin(this.time * 7) * 0.07 * nod);
    const read = this.read.update(dt);
    if (read > 0.02) {
      const at = readPage(headman, deed.page, DEED, eyesOf(headman), read);
      headman.pose.lookAt(at, headman.root.rotation.y, read * 0.6);
    }
    const [offer, take] = [this.offer.update(dt), this.take.update(dt)];
    if (!deed.root.visible) return;
    // over the knees of the headman; a young man bows when he gives something to an old one
    hero.pose.bow(offer * 0.3);
    const { ahead } = axes(hero.root.rotation.y);
    const at = headman.root.position.clone().lerp(hero.root.position, 0.5);
    at.addScaledVector(ahead, -0.1).y += 0.9;
    const edge = { at, into: ahead, front: UP };
    this.handOver.update(hero, headman, edge, { offer, take }, this.given);
  }
}
