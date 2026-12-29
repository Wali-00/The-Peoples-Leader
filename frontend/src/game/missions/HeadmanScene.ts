import * as THREE from "three";
import { NAMES } from "../../cinematic/script";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import { type LetterAndMoney, PAGE } from "../../world/props/LetterAndMoney";
import type { Point } from "../../world/valopur/plan";
import { ShopVisit, type Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { useMissions } from "../missionStore";
import { turn, wayTo } from "../steer";
import { type Story, wait } from "../story";
import { Film, type Line } from "./Film";
import { axes, eyesOf } from "./body";
import { greet, readPage } from "./gestures";
import { HandOver } from "./holding";

const SAYS = {
  who: {
    file: "fresh-who.mp3",
    shapes: "freshWho",
    name: NAMES.matbor,
    text: "আরে শান্ত! তোমাকে তো চেনাই যায় না।",
    length: 3.66,
  },
  help: {
    file: "fresh-help.mp3",
    shapes: "freshHelp",
    name: NAMES.shanto,
    text: "চাচা, গ্রামের জন্য কিছু করতে চাই।",
    length: 2.93,
  },
  land: {
    file: "fresh-land.mp3",
    shapes: "freshLand",
    name: NAMES.matbor,
    text: "তাহলে আগে রহিমের জমির ঝামেলাটা দেখো।",
    length: 2.72,
  },
} satisfies Record<string, Line>;

/** He comes along the veranda and stops in front of the bench. */
const FROM: Point = [6.35, 30.1];
const HERO: Point = [6.3, 32.55];
const BENCH = new THREE.Vector3(5.14, 0.6, 32.65);
const UP = new THREE.Vector3(0, 1, 0);
/** Metres per second. */
const PACE = 1.25;

/**
 * Mission খ, last step, a short film: the headman hardly knows Shanto again. He reads
 * Mitu's letter and tells him where the village needs him first.
 */
export class HeadmanScene extends ShopVisit {
  readonly name = "headman";
  private readonly folk: Townsfolk;
  private readonly headman: Character;
  /** The guest beside him on the bench: he listens. */
  private readonly guest: Character;
  private readonly things: LetterAndMoney;
  private readonly handOver: HandOver;
  private readonly film: Film;
  private goal: THREE.Vector3 | null = null;
  private time = 0;
  /** What they do (on or off), and how far each is, 0..1. */
  private readonly does = {
    greet: false,
    offer: false,
    take: false,
    given: false,
    read: false,
    nod: false,
  };
  private readonly far = { greet: 0, offer: 0, take: 0, read: 0, nod: 0 };

  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    mark: THREE.Vector3,
    letter: string,
    folk: Townsfolk,
    things: LetterAndMoney,
  ) {
    super(game, hero, screen, mark, letter);
    this.folk = folk;
    this.headman = folk.find("matbor", BENCH);
    this.guest = folk.find("henna_dada", BENCH);
    this.things = things;
    this.handOver = new HandOver(things);
    this.stage.room = 3.5; // the whole veranda
    this.film = new Film(game, screen, [hero, this.headman, this.guest]);
  }

  hint(at: THREE.Vector3): string | null {
    const near = this.tmp.subVectors(at, this.marker.root.position).length() < 9;
    return near && this.marker.shown
      ? "মাতব্বর চাচা বারান্দায় বসে আছেন। লাল চিহ্নের কাছে যাও"
      : null;
  }

  protected *visit(): Story {
    const { hero, headman, guest, game, screen, film, folk, does, things } = this;
    this.holdsHero = true;
    screen.set({ part: "busy", shop: this.name, hint: null, black: true });
    hero.stand(0, null, false);
    yield* wait(0.5);
    hero.compose();
    this.holdsCamera = true;
    screen.set({ film: true });
    this.reset();
    folk.act(headman, true);
    folk.act(guest, true);
    hero.root.position.copy(this.on(FROM));
    hero.root.rotation.y = 0;

    // he comes along the veranda
    film.shoot([6.45, 2.1, 35.0], [6.4, 2.08, 34.8], [5.95, 1.6, 32.0], 42, 3.5);
    this.goal = this.on(HERO);
    yield* wait(0.3);
    screen.set({ black: false });
    film.feel(hero, "happy");
    while (this.goal) yield;
    does.greet = true;
    yield* wait(1);
    does.greet = false;
    yield* wait(0.45);

    // the headman looks twice
    film.feel(headman, "surprised");
    film.shoot([6.6, 1.85, 31.6], [6.52, 1.85, 31.68], [5.2, 1.7, 32.65], 25, 3);
    yield* wait(0.3);
    film.speak(headman, SAYS.who);
    yield* wait(1.7);
    film.feel(headman, "laughing");
    film.feel(guest, "happy");
    yield* wait(SAYS.who.length - 1.55);
    film.silence();

    // what he has come for
    film.shoot([5.3, 2.15, 33.75], [5.35, 2.15, 33.68], [6.28, 2.13, 32.55], 26, 3);
    film.feel(hero, "calm");
    film.feel(headman, "curious");
    yield* wait(0.2);
    yield* film.say(hero, SAYS.help);

    // the letter, out of his pocket
    film.shoot([6.05, 2.1, 34.95], [6.0, 2.08, 34.85], [5.75, 1.72, 32.6], 41, 4);
    does.offer = true;
    things.show("letter");
    yield* wait(0.75);
    does.take = true;
    yield* wait(0.8);
    does.given = true;
    yield* wait(0.75);
    does.offer = false;
    yield* wait(0.6);

    // he reads it
    does.take = false;
    does.read = true;
    this.far.read = 1;
    things.show("page");
    film.feel(headman, "doubtful");
    film.shoot([6.2, 1.95, 33.55], [6.1, 1.93, 33.45], [5.3, 1.6, 32.65], 32, 4);
    yield* wait(2.1);
    film.feel(headman, "happy");
    does.nod = true;
    yield* wait(1.1);
    does.nod = false;

    // and knows what comes first
    does.read = false;
    things.hide();
    film.feel(headman, "worried");
    film.feel(guest, "worried");
    film.shoot([6.4, 1.9, 31.85], [6.32, 1.9, 31.9], [5.2, 1.7, 32.65], 26, 4);
    yield* wait(0.35);
    yield* film.say(headman, SAYS.land);
    film.shoot([5.3, 2.12, 33.7], [5.4, 2.12, 33.6], [6.28, 2.13, 32.55], 24, 3);
    film.feel(hero, "angry");
    yield* wait(1.5);
    screen.set({ black: true });
    yield* wait(0.55);

    folk.act(headman, false);
    folk.act(guest, false);
    film.end();
    this.reset();
    hero.root.position.copy(this.on(HERO));
    hero.root.rotation.y = Math.PI; // back along the veranda
    hero.compose();
    this.holdsCamera = false;
    game.setLens(50);
    game.cameraBehindHero();
    useMissions.getState().advance();
    yield* wait(0.3);
    screen.set({ black: false, film: false, part: "walk", shop: null });
    this.holdsHero = false;
  }

  private on([x, z]: Point): THREE.Vector3 {
    return new THREE.Vector3(x, this.hero.ground(x, z), z);
  }

  private reset(): void {
    this.goal = null;
    this.things.hide();
    const { does, far } = this;
    for (const key of Object.keys(does) as (keyof typeof does)[]) does[key] = false;
    for (const key of Object.keys(far) as (keyof typeof far)[]) far[key] = 0;
  }

  override update(dt: number, free: boolean): boolean {
    const runs = super.update(dt, free);
    if (runs && this.holdsCamera) this.walkHero(dt);
    return runs;
  }

  private walkHero(dt: number): void {
    const { hero, goal } = this;
    const { position } = hero.root;
    if (!goal) {
      hero.play("idle", 0.3);
      hero.setAnimationSpeed(1);
      return turn(hero, wayTo(position, this.headman.root.position), dt, 6);
    }
    hero.play("walk", 0.25);
    hero.setAnimationSpeed(0.75);
    turn(hero, wayTo(position, goal), dt, 6);
    const left = goal.clone().sub(position).setY(0);
    const metres = Math.min(PACE * dt, left.length());
    position.addScaledVector(left.normalize(), metres);
    position.y = goal.y;
    if (metres < PACE * dt) this.goal = null;
  }

  turnCamera(): void {
    // the film has its own camera
  }

  // ---- hands, faces and the camera ----

  finish(dt: number): void {
    if (!this.running || !this.holdsCamera) return;
    const { hero, headman, film, far, does, things } = this;
    this.time += dt;
    for (const key of Object.keys(far) as (keyof typeof far)[])
      far[key] = THREE.MathUtils.damp(far[key], does[key] ? 1 : 0, 5, dt);
    // a young man bows a little when he gives something to an old one
    hero.pose.bow(far.offer * 0.3);
    const [his, old] = [eyesOf(hero), eyesOf(headman)];
    if (this.goal === null) hero.pose.lookAt(old, hero.root.rotation.y, 0.8);
    greet(hero, far.greet);
    const middle = this.hands();
    // the guest listens to both of them, and peeps at the letter
    const heard = his.clone().lerp(old, 0.25);
    const look = his.lerp(middle, far.take * 0.6);
    if (far.read > 0.02) {
      const page = readPage(headman, things.page, PAGE, old, far.read);
      look.lerp(page, far.read);
      heard.lerp(page, far.read);
    }
    this.guest.pose.lookAt(heard, this.guest.root.rotation.y, 0.65);
    headman.pose.lookAt(look, headman.root.rotation.y, 0.9);
    if (far.nod > 0.02) headman.pose.nod(Math.sin(this.time * 7) * 0.07 * far.nod);
    film.finish(dt);
  }

  /** The letter goes from hand to hand, over the knees of the headman. Gives back where. */
  private hands(): THREE.Vector3 {
    const { hero, headman, far, does, things } = this;
    const { ahead } = axes(hero.root.rotation.y);
    const middle = headman.root.position.clone().lerp(hero.root.position, 0.5);
    middle.y += 0.9;
    if (!things.root.visible) return middle;
    const at = middle.clone().addScaledVector(ahead, -0.1);
    this.handOver.update(hero, headman, { at, into: ahead, front: UP }, far, does.given);
    return middle;
  }
}
