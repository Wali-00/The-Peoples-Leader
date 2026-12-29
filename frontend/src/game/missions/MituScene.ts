import * as THREE from "three";
import { NAMES } from "../../cinematic/script";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import type { Side } from "../../entities/pose";
import type { ClothBag } from "../../world/props/ClothBag";
import type { Point } from "../../world/valopur/plan";
import { ShopVisit, type Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { useMissions } from "../missionStore";
import { turn, walk, wayTo } from "../steer";
import { type Story, wait } from "../story";
import { Film, type Line } from "./Film";
import { QuietHands } from "./QuietHands";
import { axes, eyesOf } from "./body";

const SAYS = {
  call: {
    file: "papers-call.mp3",
    shapes: "papersCall",
    name: NAMES.shanto,
    text: "মিতু! মিতু! একটু বাইরে আসো।",
    length: 3.37,
  },
  when: {
    file: "papers-when.mp3",
    shapes: "papersWhen",
    name: NAMES.mitu,
    text: "শান্ত! তুমি কবে মুক্তি পেয়েছ?",
    length: 3.45,
  },
  bag: {
    file: "papers-bag.mp3",
    shapes: "papersBag",
    name: NAMES.shanto,
    text: "গতকাল। এই ব্যাগটা রাখো। এর ভিতর সব আছে, পড়ে নিয়ো।",
    length: 5.15,
  },
  read: {
    file: "papers-read.mp3",
    shapes: "papersRead",
    name: NAMES.mitu,
    text: "আচ্ছা। আমি আজকেই পড়ে নেবো।",
    length: 2.69,
  },
} satisfies Record<string, Line>;

/** Shanto stands here and looks at the door of her house, which is in the east. */
const HERO: Point = [-50.95, 25.9];
const EAST = Math.PI / 2;
/** From the living room through the door, over the veranda and down the steps. */
const WAY: Point[] = [
  [-44.9, 26.3],
  [-46.1, 26.3],
  [-47.7, 26.0],
  [-48.9, 25.92],
  [-49.92, 25.9],
];
/** Where he stands when the film is over. */
const AFTER: Point = [-54, 26.1];
/** Metres per second. */
const PACE = 1.25;

const SIDES: Side[] = ["Left", "Right"];

/**
 * Mission ক, second step, a short film: Shanto calls Mitu out of her house and
 * gives her the bag with the papers of the professor.
 */
export class MituScene extends ShopVisit {
  readonly name = "mitu";
  private readonly mitu: Character;
  private readonly folk: Townsfolk;
  private readonly bag: ClothBag;
  private readonly film: Film;
  private readonly quiet: QuietHands;
  /** The points she still has to walk to. */
  private way: THREE.Vector3[] = [];
  /** 0..1: he calls with a hand beside his mouth. */
  private calling = 0;
  private calls = false;
  /** 0..1: how far each of them holds out a hand with the bag, and who has it. */
  private offer = 0;
  private offers = false;
  private take = 0;
  private takes = false;
  private given = 0;
  private gives = false;

  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    mark: THREE.Vector3,
    letter: string,
    folk: Townsfolk,
    mitu: Character,
    bag: ClothBag,
  ) {
    super(game, hero, screen, mark, letter);
    this.folk = folk;
    this.mitu = mitu;
    this.bag = bag;
    this.stage.at.set(-51.6, 0, 25.9); // the lane where he walks and the yard
    this.stage.room = 4.6;
    this.film = new Film(game, screen, [hero, mitu]);
    this.quiet = new QuietHands(mitu);
  }

  hint(at: THREE.Vector3): string | null {
    const near = this.tmp.subVectors(at, this.marker.root.position).length() < 9;
    return near && this.marker.shown ? "মিতুর বাড়ি। লাল চিহ্নের কাছে গিয়ে মিতুকে ডাকো" : null;
  }

  protected *visit(): Story {
    const { hero, mitu, game, screen, film, folk } = this;
    this.holdsHero = true;
    screen.set({ part: "busy", shop: this.name, hint: null, black: true });
    hero.stand(0, null, false);
    yield* wait(0.5);
    hero.compose();
    this.holdsCamera = true;
    screen.set({ film: true });
    this.reset();
    hero.root.position.set(HERO[0], hero.ground(...HERO), HERO[1]);
    hero.root.rotation.y = EAST;
    hero.play("idle", 0);
    folk.comeOut(mitu);
    mitu.root.position.set(WAY[0][0], 0.5, WAY[0][1]);
    mitu.root.rotation.y = -EAST;
    mitu.going = 0;
    walk(mitu, 0, 1);

    // he calls her
    film.shoot([-49.35, 1.6, 24.5], [-49.5, 1.6, 24.65], [-50.83, 1.5, 25.88], 28, 3.4);
    yield* wait(0.35);
    screen.set({ black: false });
    yield* wait(0.5);
    this.calls = true;
    film.feel(hero, "curious");
    film.speak(hero, SAYS.call);
    yield* wait(2.2);

    // over his shoulder: she comes out of the house
    film.shoot([-53.1, 1.95, 27.25], [-52.7, 1.85, 27.05], [-47.4, 0.95, 25.95], 40, 6);
    this.send(WAY.slice(1));
    yield* wait(1.3);
    film.silence();
    this.calls = false;
    film.feel(hero, "happy");
    yield* this.arrived(6);

    // she cannot believe it
    film.feel(mitu, "surprised");
    film.shoot([-51.25, 1.5, 24.75], [-51.15, 1.5, 24.85], [-49.95, 1.24, 25.86], 36, 4);
    yield* wait(0.25);
    film.speak(mitu, SAYS.when);
    yield* wait(1.55);
    film.feel(mitu, "happy");
    yield* wait(SAYS.when.length - 1.4);
    film.silence();

    // his answer
    film.shoot([-49.55, 1.55, 24.7], [-49.65, 1.55, 24.8], [-50.92, 1.52, 25.86], 24, 3);
    yield* wait(0.2);
    film.speak(hero, SAYS.bag);
    yield* wait(1.15);
    // both of them, and the bag from hand to hand
    film.shoot([-50.55, 1.4, 22.85], [-50.45, 1.38, 23.1], [-50.43, 1.05, 25.9], 35, 4.5);
    this.offers = true;
    yield* wait(0.7);
    this.takes = true;
    yield* wait(0.75);
    this.gives = true;
    yield* wait(0.7);
    this.offers = false;
    film.shoot([-49.55, 1.55, 24.7], [-49.6, 1.55, 24.75], [-50.92, 1.53, 25.86], 22, 3);
    yield* wait(SAYS.bag.length - 3.2);
    film.silence();

    // she keeps it
    this.takes = false;
    film.shoot([-51.3, 1.45, 24.45], [-51.2, 1.45, 24.55], [-49.95, 1.16, 25.88], 37, 4);
    yield* wait(0.3);
    yield* film.say(mitu, SAYS.read);

    // and goes in again
    film.shoot([-53.3, 2.0, 27.4], [-53.6, 2.15, 27.6], [-47.6, 0.95, 25.95], 40, 5);
    this.send([...WAY.slice(0, -1)].reverse());
    yield* wait(3.1);
    screen.set({ black: true });
    yield* wait(0.55);

    folk.sendHome(mitu, new THREE.Vector3(WAY[0][0], 0.5, WAY[0][1]));
    film.end();
    this.reset();
    this.bag.root.visible = false;
    // beside the red signal, so that he does not stand in front of her door
    hero.root.position.set(AFTER[0], hero.ground(...AFTER), AFTER[1]);
    this.holdsCamera = false;
    game.setLens(50);
    game.cameraBehindHero();
    useMissions.getState().advance();
    yield* wait(0.3);
    screen.set({ black: false, film: false, part: "walk", shop: null });
    this.holdsHero = false;
  }

  private reset(): void {
    this.way = [];
    this.calls = this.offers = this.takes = this.gives = false;
    this.calling = this.offer = this.take = this.given = 0;
  }

  // ---- her way ----

  private send(points: Point[]): void {
    this.way = points.map(([x, z]) => new THREE.Vector3(x, 0, z));
  }

  private *arrived(most: number): Story {
    while (this.way.length > 0 && most > 0) most -= yield;
  }

  override update(dt: number, free: boolean): boolean {
    const runs = super.update(dt, free);
    if (runs && this.holdsCamera) this.move(dt);
    return runs;
  }

  private move(dt: number): void {
    const { mitu, hero, way } = this;
    const { position } = mitu.root;
    const next = way[0];
    if (next) {
      const left = Math.hypot(next.x - position.x, next.z - position.z);
      turn(mitu, wayTo(position, next), dt, 7);
      walk(mitu, way.length === 1 ? Math.min(PACE, 0.3 + left * 2) : PACE, dt);
      if (left < (way.length === 1 ? 0.07 : 0.3)) way.shift();
    } else {
      walk(mitu, 0, dt);
      turn(mitu, wayTo(position, hero.root.position), dt, 6);
    }
    position.y = THREE.MathUtils.damp(
      position.y,
      mitu.ground(position.x, position.z),
      14,
      dt,
    );
  }

  turnCamera(): void {
    // the film has its own camera
  }

  // ---- hands, faces and the camera ----

  finish(dt: number): void {
    if (!this.running || !this.holdsCamera) return;
    const { hero, mitu, film } = this;
    const go = (now: number, on: boolean, quick: number) =>
      THREE.MathUtils.damp(now, on ? 1 : 0, quick, dt);
    this.calling = go(this.calling, this.calls, 7);
    this.offer = go(this.offer, this.offers, 5);
    this.take = go(this.take, this.takes, 5);
    this.given = go(this.given, this.gives, 7);
    const near = mitu.root.position.distanceTo(hero.root.position) < 4;
    const [his, hers] = [eyesOf(hero), eyesOf(mitu)];
    const bagLook = this.bag.root.position.clone().lerp(hers, 0.55);
    hero.pose.lookAt(near ? hers.clone().lerp(bagLook, this.offer * 0.8) : hers, hero.root.rotation.y, 0.75);
    if (near && this.way.length === 0)
      mitu.pose.lookAt(his.lerp(this.bag.root.position, this.take * 0.45), mitu.root.rotation.y, 0.8);
    this.call();
    // while she waits for his answer; later she has the bag
    this.quiet.on = near && this.way.length === 0 && !this.takes && this.given < 0.1;
    this.quiet.update(dt, null);
    this.hands(dt);
    film.finish(dt);
  }

  /** His right hand beside his mouth. */
  private call(): void {
    if (this.calling < 0.02) return;
    const { pose, root } = this.hero;
    const { ahead, right } = axes(root.rotation.y);
    const hand = pose
      .worldPosition("Head")
      .addScaledVector(ahead, 0.055)
      .addScaledVector(right, 0.115);
    hand.y -= 0.06;
    const elbow = right.clone().multiplyScalar(0.8).setY(-0.7).normalize();
    pose.reach("Right", hand, elbow, this.calling);
    pose.aimHand(
      "Right",
      {
        fingers: ahead.clone().multiplyScalar(0.4).setY(0.9),
        palm: right.clone().multiplyScalar(-1).addScaledVector(ahead, 0.25),
      },
      this.calling,
    );
    pose.curlFingers("Right", 0.16, this.calling);
  }

  /** The bag goes from his left hand into her right one. */
  private hands(dt: number): void {
    const { hero, mitu, bag, offer, take, given } = this;
    const middle = new THREE.Vector3()
      .addVectors(hero.root.position, mitu.root.position)
      .multiplyScalar(0.5);
    const { ahead, right } = axes(hero.root.rotation.y);
    middle.addScaledVector(right, -0.14).y += 1.02;
    const hold = (who: Character, side: Side, away: number, weight: number) => {
      if (weight < 0.02) return;
      const line = axes(who.root.rotation.y);
      const out = line.right.clone().multiplyScalar(side === "Left" ? -1 : 1);
      const wrist = middle.clone().addScaledVector(ahead, away);
      who.pose.reach(side, wrist, out.clone().multiplyScalar(0.6).setY(-0.8).normalize(), weight);
      who.pose.aimHand(
        side,
        { fingers: line.ahead, palm: out.clone().multiplyScalar(-0.9).setY(-0.45) },
        weight,
      );
    };
    hold(hero, SIDES[0], -0.13, offer);
    hold(mitu, SIDES[1], 0.15, take);
    // the hand that has it is closed
    if (given < 0.5) hero.pose.curlFingers("Left", 0.8);
    if (given > 0.5) mitu.pose.curlFingers("Right", 0.8);
    else if (take > 0.05) mitu.pose.curlFingers("Right", 0.35, take);
    const from = this.at(hero, "Left", offer);
    const to = this.at(mitu, "Right", take);
    const along = given < 0.5 ? hero.root.rotation.y : mitu.root.rotation.y;
    bag.hang(from.lerp(to, given), along, dt);
  }

  /** Where the bag hangs in a hand: beside the leg, or freely in front of him. */
  private at(who: Character, side: Side, held: number): THREE.Vector3 {
    const { right } = axes(who.root.rotation.y);
    const out = (side === "Left" ? -0.035 : 0.035) * (1 - held);
    return this.bag.grip(who, side).addScaledVector(right, out);
  }
}
