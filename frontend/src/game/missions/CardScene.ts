import * as THREE from "three";
import type { Game } from "../../engine/Game";
import type { Player } from "../../entities/Player";
import { CARD, type ReliefCard } from "../../world/props/ReliefCard";
import { STOVE } from "../../world/props/ReliefGround";
import type { Point } from "../../world/valopur/plan";
import type { Cycling } from "../Cycling";
import type { Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { type Story, until, wait } from "../story";
import { Action } from "./FilmScene";
import type { ReliefCrew } from "./ReliefCrew";
import { TalkScene } from "./TalkScene";
import { axes, eyesOf } from "./body";
import { greet, readPage } from "./gestures";
import { HandOver } from "./holding";
import { SAYS } from "./reliefLines";

/** She waits before her house. */
export const GRANNY: Point = [-27.1, 63.7];
const FROM: Point = [-31.3, 62.4];
const HERO: Point = [-28.25, 63.7];
/** Her stove of clay in the yard; there is no fire in it today. */
const COLD = new THREE.Vector3(STOVE[0], 0.28, STOVE[1]);
const UP = new THREE.Vector3(0, 1, 0);

/** Mission ছ, first step: the card says that the old woman has got her rice, but there is none in the house. */
export class CardScene extends TalkScene {
  readonly name = "card";
  override readonly ridesIn = true;
  private readonly crew: ReliefCrew;
  private readonly card: ReliefCard;
  private readonly cycling: Cycling;
  private readonly handOver: HandOver;
  private readonly salam = new Action();
  private readonly offers = new Action();
  private readonly takes = new Action();
  private readonly reads = new Action();
  private given = false;

  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    mark: THREE.Vector3,
    letter: string,
    folk: Townsfolk,
    cycling: Cycling,
    crew: ReliefCrew,
    card: ReliefCard,
  ) {
    super(game, hero, screen, mark, letter, folk, [{ body: crew.granny, seated: false, stranger: true }]);
    this.crew = crew;
    this.card = card;
    this.cycling = cycling;
    this.handOver = new HandOver(card);
    this.stage.room = 5;
    this.marker.reach = 1.3;
    // the sun is in the south, so from there one sees their faces best
    this.axis.set(0, 0, 1);
  }

  hint(at: THREE.Vector3): string | null {
    const near = this.tmp.subVectors(at, this.marker.root.position).length() < 10;
    return near && this.marker.shown ? "দাদির সাথে কথা বলতে লাল চিহ্নে দাঁড়াও" : null;
  }

  protected override halt(): void {
    if (this.cycling.busy) this.cycling.halt();
    else super.halt();
  }

  protected override settle(): void {
    if (this.cycling.busy) this.cycling.parkAt(-33.2, 61.4, 1.9);
  }

  protected *visit(): Story {
    const { hero, film, screen, crew, card } = this;
    const { granny } = crew;
    yield* this.open();
    void crew.load();
    yield* until(() => crew.loaded);
    crew.show(granny);
    this.put(granny, GRANNY, -Math.PI / 2);
    this.put(hero, FROM, 1.2);
    this.face(granny, hero);
    this.look(hero, granny);
    this.fold(granny);
    this.feel("sad", granny);
    this.feel("calm", hero);
    // her house, the cold stove in front, and Shanto comes across the yard
    film.shoot([-23.1, 1.15, 63.3], [-23.4, 1.2, 63.0], [-27.6, 0.95, 64.4], 44, 5);
    this.send(hero, HERO);
    yield* wait(0.4);
    screen.set({ black: false });
    yield* wait(0.9);
    this.salam.on = true;
    yield* until(() => !this.walks(hero));
    this.face(hero, granny);
    this.salam.on = false;
    yield* wait(0.5);

    yield* this.tell(hero, granny, SAYS.card, "calm");
    // she takes it out of the end of her veil and gives it to him
    this.pair(granny, hero, 2.1, 33, 6);
    this.unfold(granny);
    card.fold();
    this.offers.on = true;
    yield* wait(0.8);
    film.speak(granny, SAYS.look);
    this.takes.on = true;
    yield* wait(0.8);
    this.given = true;
    yield* wait(0.7);
    this.offers.on = false;
    yield* wait(0.5);
    this.takes.on = false;
    this.fold(granny);
    // he reads it: one sees the card itself
    this.reads.on = true;
    this.reads.far = 1;
    card.unfold();
    this.lookAtCard();
    yield* wait(SAYS.look.length - 1.7);
    film.silence();
    yield* wait(0.7);

    this.portrait(hero, granny, 5, 30);
    this.feel("surprised", hero);
    yield* wait(0.5);
    this.reads.on = false;
    this.feel("angry", hero);
    yield* film.say(hero, SAYS.fake);
    card.hide();
    this.feel("sad", granny);
    this.portrait(granny, hero, 4, 28);
    this.look(granny, COLD);
    yield* wait(0.5);
    film.speak(granny, SAYS.hungry);
    yield* wait(1.3);
    // the empty pot on the stove
    film.shoot([-26.45, 1.15, 63.75], [-26.35, 1.08, 63.85], COLD.toArray(), 36, 3, 1.15);
    yield* wait(SAYS.hungry.length - 1.1);
    film.silence();
    yield* wait(0.5);
    this.look(granny, hero);
    yield* this.tell(hero, granny, SAYS.office, "calm");
    this.feel("calm", granny);
    yield* wait(0.4);
    yield* this.close([-28.6, 62.4], Math.PI);
  }

  /** The camera looks over his hands down to the card. */
  private lookAtCard(): void {
    const { ahead } = axes(this.hero.root.rotation.y);
    const eyes = eyesOf(this.hero);
    const card = eyes.clone().addScaledVector(ahead, 0.36);
    card.y -= 0.3;
    const from = eyes.clone().addScaledVector(ahead, 0.13);
    from.y += 0.02;
    const to = from.clone().lerp(card, 0.12);
    this.film.shoot(from.toArray(), to.toArray(), card.toArray(), 34, 6, 1.15);
  }

  protected override tidy(): void {
    for (const action of [this.salam, this.offers, this.takes, this.reads]) action.stop();
    this.given = false;
    this.card.hide();
    this.crew.show();
  }

  protected override hands(dt: number): void {
    const { hero, card, crew } = this;
    greet(hero, this.salam.update(dt, 5));
    const far = { offer: this.offers.update(dt), take: this.takes.update(dt) };
    const reads = this.reads.update(dt, 4);
    if (card.root.visible) {
      const { ahead } = axes(crew.granny.root.rotation.y);
      const at = crew.granny.root.position.clone().lerp(hero.root.position, 0.45);
      at.y += 1.02;
      this.handOver.update(crew.granny, hero, { at, into: ahead, front: UP }, far, this.given);
    }
    if (card.page.visible) readPage(hero, card.page, CARD, eyesOf(hero), Math.max(reads, 0.02));
    if (reads > 0.3) hero.pose.lookAt(card.page.position, hero.root.rotation.y, 0.7 * reads);
  }
}
