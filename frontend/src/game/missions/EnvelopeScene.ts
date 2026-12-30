import * as THREE from "three";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import type { Envelope } from "../../world/props/Envelope";
import type { Point } from "../../world/valopur/plan";
import type { Cycling } from "../Cycling";
import type { Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { useMissions } from "../missionStore";
import { type Story, until, wait } from "../story";
import type { BribeCrew } from "./BribeCrew";
import type { Filming } from "./Filming";
import { Action } from "./FilmScene";
import { TalkScene } from "./TalkScene";
import { axes } from "./body";
import type { Refusal } from "./bribe";
import { SAYS } from "./bribeLines";
import { HandOver } from "./holding";

const [NORTH, EAST, WEST] = [Math.PI, Math.PI / 2, -Math.PI / 2];
const UP = new THREE.Vector3(0, 1, 0);
/** In the yard before his house. */
const HERO: Point = [-4.6, 51.6];
const CONTRACTOR: { from: Point; at: Point; away: Point } = { from: [-9.4, 53.2], at: [-5.6, 51.6], away: [-12.6, 55.4] };
/** Mitu stands behind the corner of the house and films; he does not see her. */
const MITU: Point = [-2.0, 44.5];
const NEARER: Point = [-3.6, 50.6];
const AFTER: Point = [-4.8, 50.4];

const [OUT, PROOF, TAKES] = [0, 1, 2];
const ANSWERS = ["মুখের উপর না বলে বের করে দাও", "খামটা প্রমাণ হিসেবে রাখো, মিতু সব ভিডিও করছে", "টাকাটা চুপচাপ নিয়ে নাও"];

/** Mission থ, second step: the contractor offers two lakh taka, and Mitu films it. */
export class EnvelopeScene extends TalkScene {
  readonly name = "envelope";
  override readonly ridesIn = true;
  private readonly cycling: Cycling;
  private readonly crew: BribeCrew;
  private readonly mitu: Character;
  private readonly filming: Filming;
  private readonly envelope: Envelope;
  private readonly handOver: HandOver;
  /** He usually stands in this yard. */
  private readonly neighbour: Character;
  private readonly monthLater: () => Promise<void>;
  private readonly offers = new Action();
  private readonly takes = new Action();
  private given = false;
  private answered: number | null = null;

  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    mark: THREE.Vector3,
    letter: string,
    folk: Townsfolk,
    cycling: Cycling,
    crew: BribeCrew,
    mitu: Character,
    filming: Filming,
    envelope: Envelope,
    neighbour: Character,
    monthLater: () => Promise<void>,
  ) {
    super(game, hero, screen, mark, letter, folk, [
      { body: mitu, seated: false },
      { body: crew.contractor, seated: false, stranger: true },
    ]);
    this.cycling = cycling;
    this.crew = crew;
    this.mitu = mitu;
    this.filming = filming;
    this.envelope = envelope;
    this.handOver = new HandOver(envelope);
    this.neighbour = neighbour;
    this.monthLater = monthLater;
    this.stage.room = 6;
    this.axis.set(0, 0, 1);
  }

  hint(at: THREE.Vector3): string | null {
    const near = this.tmp.subVectors(at, this.marker.root.position).length() < 12;
    return near && this.marker.shown ? "ঠিকাদার দেখা করতে এসেছে। লাল চিহ্নের কাছে যাও" : null;
  }

  override answer(i: number): void {
    if (this.screen.view.part === "menu") this.answered = i;
  }

  protected override halt(): void {
    if (this.cycling.busy) this.cycling.halt();
    else super.halt();
  }

  protected override settle(): void {
    if (this.cycling.busy) this.cycling.parkAt(-1.6, 49.4, 0.6);
  }

  // ---- the story ----

  protected *visit(): Story {
    const { crew } = this;
    yield* this.open();
    yield* until(() => crew.loaded);
    yield* this.offer();
    const does = yield* this.decide();
    useMissions.getState().refuse(does);
    if (does === "proof") yield* this.keeps();
    else yield* this.throwsOut();
    yield* this.flees();
    yield* this.pass("এক মাস পরে", () => this.monthLater());
    yield* this.close(AFTER, WEST);
  }

  private *offer(): Story {
    const { hero, mitu, crew, filming, film, screen, envelope } = this;
    const { contractor } = crew;
    crew.show(contractor);
    this.folk.hide(this.neighbour);
    this.put(hero, HERO, WEST);
    this.put(contractor, CONTRACTOR.from, EAST);
    this.put(mitu, MITU, -0.5);
    this.face(hero, contractor);
    this.look(contractor, hero);
    this.face(mitu, contractor);
    filming.carried = true;
    filming.target = contractor;
    filming.atOnce();
    this.fold(mitu, true);
    this.feel("calm", hero);
    this.feel("happy", contractor);
    this.feel("worried", mitu);
    const { y } = this.on(HERO);
    film.shoot([-3.0, y + 2.3, 57.2], [-3.2, y + 2.15, 56.6], [-5.4, y + 1.05, 51.6], 44, 6);
    this.send(contractor, CONTRACTOR.at);
    yield* wait(0.3);
    screen.set({ black: false });
    yield* until(() => !this.walks(contractor));
    this.face(contractor, hero);
    yield* wait(0.4);
    // the envelope comes out of his pocket
    envelope.show();
    this.offers.on = true;
    this.pair(contractor, hero, 2.3, 34, 6, 1.15);
    yield* wait(0.8);
    this.feel("surprised", hero);
    film.speak(contractor, SAYS.offer);
    yield* wait(1.3);
    // somebody sees it, and he does not know
    film.shoot([-3.1, y + 1.7, 48.6], [-3.05, y + 1.68, 48.4], [-2.15, y + 1.15, 44.6], 32, 4, 1.15);
    yield* wait(1.4);
    screen.set({ records: true });
    film.shoot([-2.05, y + 1.45, 45.1], [-2.05, y + 1.45, 45.1], [-5.2, y + 1.2, 51.55], 19, 4, 1.2);
    yield* wait(SAYS.offer.length - 1.9);
    film.silence();
    yield* wait(0.6);
    screen.set({ records: false });
  }

  /** Taking it is no way out: Mitu would leave him. */
  private *decide(): Generator<void, Refusal, number> {
    const { hero, mitu, crew, screen } = this;
    let warned = false;
    for (;;) {
      this.feel("doubtful", hero);
      this.portrait(hero, crew.contractor, 60, 31, 1.15);
      this.answered = null;
      screen.set({
        part: "menu",
        ask: "দুই লাখ টাকার খাম। শান্ত কী করবে?",
        answers: ANSWERS.map((text, i) => ({ text, used: warned && i === TAKES })),
      });
      yield* until(() => this.answered !== null);
      screen.set({ part: "busy", ask: null, answers: null });
      if (this.answered === OUT) return "refused";
      if (this.answered === PROOF) return "proof";
      warned = true;
      this.look(hero, mitu);
      yield* this.tell(mitu, hero, SAYS.never, "sad");
      this.look(hero, crew.contractor);
    }
  }

  private *throwsOut(): Story {
    const { hero, crew } = this;
    yield* this.tell(hero, crew.contractor, SAYS.out, "angry");
    this.offers.on = false;
    yield* wait(0.3);
  }

  /** He takes it in his hand, and only then the man hears of the camera. */
  private *keeps(): Story {
    const { hero, mitu, crew, film } = this;
    this.feel("calm", hero);
    this.feel("happy", crew.contractor);
    this.pair(crew.contractor, hero, 2.3, 34, 6, 1.15);
    this.takes.on = true;
    yield* wait(0.8);
    this.given = true;
    yield* wait(0.5);
    this.offers.on = false;
    film.speak(hero, SAYS.keep);
    yield* wait(1.1);
    this.look(hero, mitu);
    this.portrait(hero, crew.contractor, 4, 31, 1.15);
    yield* wait(SAYS.keep.length - 0.95);
    film.silence();
    this.put(mitu, NEARER, NORTH);
    yield* this.tell(mitu, crew.contractor, SAYS.all, "happy");
    this.takes.on = false;
    yield* wait(0.2);
  }

  /** Now he knows that he is caught, and who has sent him comes out, too. */
  private *flees(): Story {
    const { hero, mitu, crew, film } = this;
    const { contractor } = crew;
    this.look(contractor, mitu);
    this.feel("angry", hero);
    yield* this.tell(contractor, hero, SAYS.moti, "worried");
    if (!this.given) this.envelope.hide();
    const { y } = this.on(HERO);
    film.shoot([-1.9, y + 1.9, 54.4], [-2.2, y + 1.85, 54.2], [-7.2, y + 1.0, 52.6], 46, 4, 1.1);
    this.send(contractor, CONTRACTOR.away, 3.6);
    yield* wait(1.9);
  }

  // ---- small things ----

  protected override tidy(): void {
    this.offers.stop();
    this.takes.stop();
    this.given = false;
    this.envelope.hide();
    this.filming.carried = false;
    this.crew.show();
    this.folk.bringHome(this.neighbour);
    this.screen.set({ records: false, ask: null, answers: null });
    this.mitu.root.rotation.y = NORTH;
  }

  protected override hands(dt: number): void {
    const { hero, crew, envelope } = this;
    const far = { offer: this.offers.update(dt), take: this.takes.update(dt) };
    if (envelope.root.visible) {
      const { contractor } = crew;
      const { ahead } = axes(contractor.root.rotation.y);
      const at = contractor.root.position.clone().addScaledVector(ahead, 0.38);
      at.y += 1.08;
      // it is in his pocket again as soon as his hand is down
      if (!this.given && !this.offers.on && far.offer < 0.25) envelope.hide();
      else this.handOver.update(contractor, hero, { at, into: ahead, front: UP }, far, this.given);
    }
    this.filming.finish(dt);
  }
}
