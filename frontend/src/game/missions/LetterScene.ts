import * as THREE from "three";
import { NAMES } from "../../cinematic/script";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import type { LetterAndMoney } from "../../world/props/LetterAndMoney";
import type { Point } from "../../world/valopur/plan";
import { ShopVisit, type Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { useHero } from "../heroStore";
import { useMissions } from "../missionStore";
import { turn, walk, wayTo } from "../steer";
import { type Story, wait } from "../story";
import { Film, type Line } from "./Film";
import { QuietHands } from "./QuietHands";
import { axes, eyesOf } from "./body";
import { HandOver } from "./holding";
import { dressed, groomed } from "./looks";

const SAYS = {
  read: {
    file: "fresh-read.mp3",
    shapes: "freshRead",
    name: NAMES.mitu,
    text: "সব পড়েছি। কাজটা কঠিন, কিন্তু পারবে। আগে মাতব্বর চাচার সাথে দেখা করো।",
    length: 6.69,
  },
  look: {
    file: "fresh-look.mp3",
    shapes: "freshLook",
    name: NAMES.mitu,
    text: "তবে এই চেহারায় না! আগে চুল কাটাও, একটা ভালো কাপড় পরো।",
    length: 4.99,
  },
  letter: {
    file: "fresh-letter.mp3",
    shapes: "freshLetter",
    name: NAMES.mitu,
    text: "এই চিঠিটা চাচাকে দিয়ো। আর এই এক হাজার টাকা রাখো, কাজে লাগবে।",
    length: 5.41,
  },
  going: {
    file: "fresh-going.mp3",
    shapes: "freshGoing",
    name: NAMES.shanto,
    text: "ঠিক আছে, আজই যাচ্ছি।",
    length: 2.12,
  },
} satisfies Record<string, Line>;

/** Mitu's present, in taka. */
const MONEY = 1000;

/** He comes along the lane; she waits in front of her house in the east. */
const FROM: Point = [-53.7, 26.2];
const HERO: Point = [-50.95, 25.9];
const MITU: Point = [-49.92, 25.9];
const AWAY: Point = [-55.2, 26.3];
const ROOM = new THREE.Vector3(-44.9, 0.5, 26.3);
const EAST = Math.PI / 2;
const UP = new THREE.Vector3(0, 1, 0);
/** Metres per second. */
const PACE = 1.3;

/**
 * Mission খ, second step, a short film: Mitu has read the papers. She gives Shanto a
 * letter to the headman and some money, and laughs about his long hair.
 */
export class LetterScene extends ShopVisit {
  readonly name = "letter";
  private readonly folk: Townsfolk;
  private readonly mitu: Character;
  private readonly things: LetterAndMoney;
  private readonly handOver: HandOver;
  private readonly film: Film;
  private readonly quiet: QuietHands;
  /** Where he walks to. */
  private goal: THREE.Vector3 | null = null;
  private time = 0;
  /** What they do with their hands and heads (on or off), and how far each is, 0..1. */
  private readonly does = {
    stroke: false,
    shake: false,
    inspect: false,
    offer: false,
    take: false,
    given: false,
  };
  private readonly far = { stroke: 0, shake: 0, inspect: 0, offer: 0, take: 0 };

  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    mark: THREE.Vector3,
    letter: string,
    folk: Townsfolk,
    mitu: Character,
    things: LetterAndMoney,
  ) {
    super(game, hero, screen, mark, letter);
    this.folk = folk;
    this.mitu = mitu;
    this.things = things;
    this.handOver = new HandOver(things);
    this.stage.at.set(-51.6, 0, 25.9); // the lane where he walks and the yard
    this.stage.room = 4.6;
    this.film = new Film(game, screen, [hero, mitu]);
    this.quiet = new QuietHands(mitu);
    this.quiet.on = true;
  }

  hint(at: THREE.Vector3): string | null {
    const near = this.tmp.subVectors(at, this.marker.root.position).length() < 9;
    return near && this.marker.shown ? "মিতুর বাড়ি। লাল চিহ্নের কাছে যাও" : null;
  }

  protected *visit(): Story {
    const { hero, mitu, game, screen, film, folk, does, things } = this;
    this.holdsHero = true;
    screen.set({ part: "busy", shop: this.name, hint: null, black: true });
    hero.stand(0, null, false);
    yield* wait(0.5);
    hero.compose();
    this.holdsCamera = true;
    screen.set({ film: true });
    this.reset();
    this.place(hero, FROM, EAST);
    folk.comeOut(mitu);
    this.place(mitu, MITU, -EAST);
    mitu.going = 0;
    walk(mitu, 0, 1);
    things.show("both");
    film.shoot([-48.7, 1.75, 27.1], [-48.8, 1.7, 26.95], [-51.3, 1.12, 25.9], 38, 3);
    yield* wait(0.3);

    // he comes along the lane
    this.goal = this.on(HERO);
    screen.set({ black: false });
    film.feel(mitu, "happy");
    film.feel(hero, "happy");
    while (this.goal) yield;
    yield* wait(0.35);

    // she has read everything
    film.shoot([-51.25, 1.5, 24.75], [-51.17, 1.5, 24.83], [-49.95, 1.22, 25.86], 37, 3);
    yield* wait(0.2);
    film.speak(mitu, SAYS.read);
    film.feel(mitu, "worried");
    yield* wait(2.8);
    film.shoot([-49.55, 1.55, 24.7], [-49.6, 1.55, 24.76], [-50.92, 1.52, 25.86], 24, 2);
    film.feel(hero, "curious");
    film.feel(mitu, "happy");
    yield* wait(1.35);
    film.shoot([-51.3, 1.5, 24.65], [-51.25, 1.5, 24.7], [-49.95, 1.22, 25.86], 38, 3);
    yield* wait(SAYS.read.length - 4);
    film.silence();

    if (!groomed() || !dressed()) yield* this.tease();

    // the letter, and the money on it
    film.feel(mitu, "happy");
    film.shoot([-51.75, 1.55, 24.35], [-51.65, 1.52, 24.45], [-50.1, 1.2, 25.88], 33, 4);
    film.speak(mitu, SAYS.letter);
    yield* wait(0.25);
    does.offer = true;
    yield* wait(1.9);
    film.shoot([-50.3, 1.62, 23.75], [-50.35, 1.6, 23.85], [-50.43, 1.22, 25.9], 34, 4);
    does.take = true;
    yield* wait(0.95);
    does.given = true;
    yield* wait(0.75);
    does.offer = false;
    yield* wait(0.55);
    does.take = false;
    yield* wait(SAYS.letter.length - 4.3);
    film.silence();

    // he is sure of himself
    film.feel(hero, "calm");
    film.shoot([-49.35, 1.52, 25.05], [-49.45, 1.52, 25.1], [-50.92, 1.53, 25.86], 25, 3);
    yield* wait(0.25);
    yield* film.say(hero, SAYS.going);
    things.hide(); // in his pocket

    // and goes; she looks after him
    film.shoot([-47.9, 1.85, 27.0], [-47.7, 1.95, 27.1], [-52.0, 1.05, 25.95], 38, 4);
    this.goal = this.on(AWAY);
    yield* wait(2.4);
    screen.set({ black: true });
    yield* wait(0.55);

    folk.sendHome(mitu, ROOM);
    film.end();
    this.reset();
    this.place(hero, AWAY, -EAST);
    hero.compose();
    this.holdsCamera = false;
    game.setLens(50);
    game.cameraBehindHero();
    useMissions.getState().advance();
    yield* wait(0.3);
    screen.set({ black: false, film: false, part: "walk", shop: null });
    this.holdsHero = false;
    // now he sees how his money grows
    yield* wait(0.5);
    useHero.getState().earn(MONEY, "mitu");
  }

  /** But not with this face! He strokes his beard. */
  private *tease(): Story {
    const { film, hero, mitu, does } = this;
    film.shoot([-50.55, 1.45, 22.95], [-50.5, 1.45, 23.1], [-50.43, 1.2, 25.9], 33, 3);
    does.inspect = true;
    film.feel(mitu, "laughing");
    yield* wait(0.3);
    film.speak(mitu, SAYS.look);
    does.shake = true;
    yield* wait(1.9);
    does.inspect = does.shake = false;
    does.stroke = true;
    film.feel(hero, "worried");
    film.shoot([-49.6, 1.58, 24.75], [-49.65, 1.58, 24.8], [-50.92, 1.5, 25.86], 25, 3);
    yield* wait(1.7);
    film.feel(hero, "laughing");
    yield* wait(SAYS.look.length - 3.4);
    film.silence();
    does.stroke = false;
  }

  private on([x, z]: Point): THREE.Vector3 {
    return new THREE.Vector3(x, this.hero.ground(x, z), z);
  }

  private place(who: Character, at: Point, facing: number): void {
    who.root.position.copy(this.on(at));
    who.root.rotation.y = facing;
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
    if (runs && this.holdsCamera) {
      this.walkHero(dt);
      walk(this.mitu, 0, dt);
    }
    return runs;
  }

  private walkHero(dt: number): void {
    const { hero, goal } = this;
    const { position } = hero.root;
    if (!goal) {
      hero.play("idle", 0.3);
      hero.setAnimationSpeed(1);
      return turn(hero, wayTo(position, this.mitu.root.position), dt, 6);
    }
    hero.play("walk", 0.25);
    hero.setAnimationSpeed(0.78);
    turn(hero, wayTo(position, goal), dt, 6);
    const left = goal.clone().sub(position).setY(0);
    const metres = Math.min(PACE * dt, left.length());
    position.addScaledVector(left.normalize(), metres);
    position.y = hero.ground(position.x, position.z);
    if (metres < PACE * dt) this.goal = null;
  }

  turnCamera(): void {
    // the film has its own camera
  }

  // ---- hands, faces and the camera ----

  finish(dt: number): void {
    if (!this.running || !this.holdsCamera) return;
    const { hero, mitu, film, far, does } = this;
    this.time += dt;
    for (const key of Object.keys(far) as (keyof typeof far)[])
      far[key] = THREE.MathUtils.damp(far[key], does[key] ? 1 : 0, 5, dt);
    const [his, hers] = [eyesOf(hero), eyesOf(mitu)];
    const between = his.clone().lerp(hers, 0.5).setY(his.y - 0.5);
    const hands = Math.max(far.offer, far.take);
    if (this.goal === null)
      hero.pose.lookAt(hers.clone().lerp(between, far.take * 0.6), hero.root.rotation.y, 0.75);
    // she looks him over from head to foot
    const down = far.inspect * (0.5 - 0.5 * Math.cos(this.time * 2.6)) * 0.9;
    const at = his.clone().lerp(between, hands * 0.35);
    at.y -= down;
    mitu.pose.lookAt(at, mitu.root.rotation.y, 0.8);
    if (far.shake > 0.02) mitu.pose.turnHead(Math.sin(this.time * 8) * 0.13 * far.shake);
    this.stroke(far.stroke);
    this.quiet.update(dt, null);
    this.hands();
    film.finish(dt);
  }

  /** His right hand goes over his wild beard. */
  private stroke(weight: number): void {
    if (weight < 0.02) return;
    const { pose, root } = this.hero;
    const { ahead, right } = axes(root.rotation.y);
    const hand = pose
      .worldPosition("Head", new THREE.Vector3())
      .addScaledVector(ahead, 0.135)
      .addScaledVector(right, 0.075);
    hand.y -= 0.135 + 0.025 * Math.sin(this.time * 5);
    pose.reach("Right", hand, right.clone().multiplyScalar(0.55).setY(-0.85).normalize(), weight);
    pose.aimHand(
      "Right",
      {
        fingers: right.clone().multiplyScalar(-0.55).setY(0.8),
        palm: ahead.clone().multiplyScalar(-1).addScaledVector(right, -0.35),
      },
      weight,
    );
    pose.curlFingers("Right", 0.35, weight);
  }

  /** The letter goes from her right hand into his: he takes it at its other end. */
  private hands(): void {
    const { hero, mitu, far, does, things } = this;
    if (!things.root.visible) return;
    const { ahead } = axes(mitu.root.rotation.y);
    const at = hero.root.position.clone().lerp(mitu.root.position, 0.5);
    at.addScaledVector(ahead, -0.05).y += 1;
    this.handOver.update(mitu, hero, { at, into: ahead, front: UP }, far, does.given);
  }
}
