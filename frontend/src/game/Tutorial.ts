import * as THREE from "three";
import { COMBO } from "../combat/attacks";
import { Clicks } from "../combat/MouseFight";
import type { Game } from "../engine/Game";
import type { Enemy } from "../entities/Enemy";
import type { Player } from "../entities/Player";
import { EscapeScene } from "./EscapeScene";
import {
  BLOCK,
  HINTS,
  KICK,
  PUNCHES,
  type GoonId,
  type Prompt,
  type PunchLesson,
} from "./openingFight";
import { until, untilOr, wait, type Director, type Story } from "./story";

/** What the screen shows on top of the 3D picture. */
export interface TutorialView {
  /** Time stands still until the mouse is used like this. */
  prompt: Prompt | null;
  /** Short reminder; LMB and RMB in it are drawn as buttons of a mouse. */
  hint: string | null;
  /** Someone speaks. */
  line: { name: string; text: string } | null;
  /** A film scene: black bars, no life bar. */
  film: boolean;
  black: boolean;
  /** The player moves Shanto himself. */
  free: boolean;
}

const NOTHING: TutorialView = {
  prompt: null,
  hint: null,
  line: null,
  film: false,
  black: false,
  free: false,
};

/** Time stops this many seconds before the goon's fist lands. */
const FREEZE_BEFORE = 0.34;
/** Shanto's answer lands after this many seconds, or sooner if it must. */
const ANSWER_IN = 0.28;
/** How far from Shanto a goon stands when he strikes. */
const STRIKE_DISTANCE = 0.88;

type Part = "punches" | "first" | "pair" | "both";

/**
 * The first fight, which is also the tutorial.
 * 1. One goon attacks three times. Each time the world freezes until the
 *    player uses the left button: a click, two clicks, held. After that they fight for real.
 * 2. Two goons attack together: the right button blocks, a kick throws both, then a real fight.
 * 3. The other three run away (EscapeScene), and this part of the story ends.
 */
export class Tutorial implements Director {
  timeSpeed = 1;
  holdsHero = true;
  holdsCamera = false;

  private readonly game: Game;
  private readonly hero: Player;
  private readonly goons: Record<GoonId, Enemy>;
  private readonly show: (view: TutorialView) => void;
  private readonly onEnd: () => void;
  private view = NOTHING;
  private story: Story;
  /** Where "try again" starts. */
  private part: Part = "punches";
  /** What Shanto looks at while the story holds him. */
  private readonly lookAt = new THREE.Vector3();
  private readonly tmp = new THREE.Vector3();
  private scene: EscapeScene | null = null;

  constructor(
    game: Game,
    hero: Player,
    goons: Record<GoonId, Enemy>,
    show: (view: TutorialView) => void,
    onEnd: () => void,
  ) {
    this.game = game;
    this.hero = hero;
    this.goons = goons;
    this.show = show;
    this.onEnd = onEnd;
    this.lookAt.copy(goons.goon6.root.position);
    this.story = this.play();
  }

  /** Changes a part of what the screen shows. */
  private set(change: Partial<TutorialView>): void {
    this.view = { ...this.view, ...change };
    this.show(this.view);
  }

  update(dt: number): void {
    this.story.next(dt);
    if (this.holdsHero)
      this.hero.stand(dt * this.timeSpeed, this.lookAt, !this.view.film);
  }

  finish(dt: number): void {
    if (this.scene) this.scene.finish(dt);
    else if (this.holdsHero) this.guideCamera(dt);
  }

  /** Shanto lost: the same part again with full life. What he learned stays learned. */
  tryAgain(): void {
    const again: GoonId[] =
      this.part === "punches" || this.part === "first"
        ? ["goon6"]
        : ["goon3", "goon4"];
    for (const id of again) this.goons[id].reset();
    this.hero.reset();
    this.timeSpeed = 1;
    this.lookAt.copy(this.goons[again[0]].root.position);
    this.game.cameraBehindHero();
    this.view = NOTHING;
    this.story = this.play();
  }

  /** The whole part, from wherever it has come to. */
  private *play(): Story {
    const { goon3, goon4, goon6 } = this.goons;
    if (this.part === "punches") {
      this.holdHero(true);
      goon6.setOrders("obey");
      yield* wait(0.7);
      for (const lesson of PUNCHES) yield* this.punch(goon6, lesson);
      this.part = "first";
    }
    if (this.part === "first") {
      yield* this.fight([goon6], HINTS.first);
      this.part = "pair";
    }
    if (this.part === "pair") {
      yield* this.pair(goon3, goon4);
      this.part = "both";
    }
    yield* this.fight([goon3, goon4], HINTS.pair);
    yield* this.escape();
    this.onEnd();
  }

  private holdHero(on: boolean): void {
    this.holdsHero = on;
    this.set({ free: !on });
  }

  /** The world stands still until the player uses the mouse as he is told. */
  private *ask(prompt: Prompt): Story {
    this.timeSpeed = 0;
    this.set({ prompt });
    const { input } = this.game;
    const clicks = new Clicks();
    if (prompt.use === "block") yield* until(() => input.wasPressed("MouseRight"));
    else for (let dt = 0; clicks.update(dt, input) !== prompt.use; ) dt = yield;
    this.set({ prompt: null });
    this.timeSpeed = 1;
  }

  /** One goon comes and strikes; the player learns to be faster. */
  private *punch(goon: Enemy, lesson: PunchLesson): Story {
    const { hero } = this;
    goon.goTo(this.beside(goon.root.position, STRIKE_DISTANCE));
    yield* this.watching([goon], () => goon.hasArrived, 6);
    yield* wait(0.2);
    goon.startAttack("cross", hero);
    yield* until(() => goon.timeToHit <= FREEZE_BEFORE || !this.isHitting(goon));
    yield* this.ask(lesson);
    const [first, ...more] = lesson.blows;
    hero.startAttack(first, goon, this.answerTime([goon]), more.length ? COMBO.recover : undefined);
    yield* until(() => goon.timeToHit === Infinity);
    for (const blow of more) {
      yield* untilOr(() => hero.canAct, 2);
      hero.startAttack(blow, goon, COMBO.lands);
    }
    // after a kick he has to get up first
    yield* untilOr(() => hero.canAct && goon.canAct, 5);
    // he staggers back, and tries again
    goon.goTo(this.beside(goon.root.position, 1.75), 1.2, true);
    yield* this.watching([goon], () => goon.hasArrived, 2);
    yield* wait(0.35);
  }

  private isHitting(goon: Enemy): boolean {
    return goon.timeToHit !== Infinity;
  }

  /** Always a moment before the first of their fists. */
  private answerTime(goons: Enemy[]): number {
    const first = Math.min(...goons.map((g) => g.timeToHit));
    return Math.max(0.05, Math.min(ANSWER_IN, first * 0.85));
  }

  /** The player fights by himself until these goons are dead. */
  private *fight(goons: Enemy[], hint: string): Story {
    this.holdHero(false);
    this.set({ hint });
    for (const g of goons) if (!g.isDead) g.setOrders("fight");
    yield* until(() => goons.every((g) => g.isDead));
    this.set({ hint: null });
    yield* wait(1.2);
    // let him finish his last kick or jump
    yield* until(() => this.hero.canAct);
    this.hero.setBlocking(false);
    yield* wait(1);
  }

  /** Two at once: first block, then one kick for both. */
  private *pair(a: Enemy, b: Enemy): Story {
    const { hero } = this;
    const both = [a, b];
    this.lookAt.copy(this.between(both));
    this.holdHero(true);
    for (const g of both) g.setOrders("obey");
    const [spotA, spotB] = this.pairSpots(a, b);
    for (const [g, spot] of [
      [a, spotA],
      [b, spotB],
    ] as const)
      g.goTo(spot, g.root.position.distanceTo(spot) > 5 ? 4.7 : undefined);
    yield* this.watching(both, () => a.hasArrived && b.hasArrived, 9);
    // somebody was in the way: he is close enough, he starts from here
    a.goTo(a.root.position);
    b.goTo(b.root.position);
    yield* wait(0.35);

    a.startAttack("cross", hero);
    b.startAttack("cross", hero);
    yield* until(() => a.timeToHit <= FREEZE_BEFORE);
    yield* this.ask(BLOCK);
    hero.setBlocking(true);
    yield* until(() => !this.isHitting(a) && !this.isHitting(b));
    yield* untilOr(() => a.canAct && b.canAct, 2);
    yield* wait(0.45);

    // they do not give up
    a.startAttack("cross", hero);
    b.startAttack("cross", hero);
    yield* until(() => a.timeToHit <= FREEZE_BEFORE);
    yield* this.ask(KICK);
    hero.setBlocking(false);
    hero.startAttack("kick", null, this.answerTime(both));
    yield* untilOr(() => hero.canAct, 3);
    yield* wait(0.5);
  }

  /** Lets them walk while Shanto keeps his eyes on them. */
  private *watching(goons: Enemy[], done: () => boolean, most: number): Story {
    while (!done() && most > 0) {
      this.lookAt.copy(this.between(goons));
      most -= yield;
    }
  }

  private between(goons: Enemy[]): THREE.Vector3 {
    this.tmp.set(0, 0, 0);
    for (const g of goons) this.tmp.addScaledVector(g.root.position, 1);
    return this.tmp.divideScalar(goons.length);
  }

  /** The point at a distance from Shanto, on the line to somewhere. */
  private beside(to: THREE.Vector3, distance: number): THREE.Vector3 {
    const from = this.hero.root.position;
    return new THREE.Vector3()
      .subVectors(to, from)
      .setY(0)
      .normalize()
      .multiplyScalar(distance)
      .add(from);
  }

  /** Two free places in front of Shanto, as near as possible to where they come from. */
  private pairSpots(a: Enemy, b: Enemy): [THREE.Vector3, THREE.Vector3] {
    const from = this.hero.root.position;
    const middle = this.between([a, b]);
    const toThem = Math.atan2(middle.x - from.x, middle.z - from.z);
    const spot = (angle: number) =>
      new THREE.Vector3(
        from.x + Math.sin(angle) * STRIKE_DISTANCE,
        0,
        from.z + Math.cos(angle) * STRIKE_DISTANCE,
      );
    let best = [spot(toThem + HALF_PAIR), spot(toThem - HALF_PAIR)];
    let bestCost = Infinity;
    const bodies = this.game.fallenBodies();
    for (let i = 0; i < 16; i++) {
      const turn = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (Math.PI / 8);
      const spots = [
        spot(toThem + turn + HALF_PAIR),
        spot(toThem + turn - HALF_PAIR),
      ];
      let cost = Math.abs(turn) * 0.3;
      for (const s of spots) {
        for (const p of bodies) cost += p.distanceTo(s) < 0.6 ? 1 : 0;
        // a fence or the edge of the field
        const free = s.clone();
        this.game.world.resolve(free, 0.35);
        cost += free.distanceTo(s) * 20;
      }
      if (cost < bestCost) {
        bestCost = cost;
        best = spots;
      }
    }
    // nobody has to walk through the other
    const [left, right] = best;
    const straight =
      a.root.position.distanceTo(left) + b.root.position.distanceTo(right);
    const crossed =
      a.root.position.distanceTo(right) + b.root.position.distanceTo(left);
    return straight <= crossed ? [left, right] : [right, left];
  }

  /**
   * One goon: from the side, so the player sees both the fist and the face.
   * Two: from behind Shanto, one on each side of him.
   */
  private guideCamera(dt: number): void {
    const { hero, game } = this;
    const at = hero.root.position;
    const toThem = Math.atan2(this.lookAt.x - at.x, this.lookAt.z - at.z);
    const behind = toThem + Math.PI;
    const now = game.cameraRig.yaw - behind;
    const side = Math.sin(now) >= 0 ? 1 : -1;
    if (this.part === "pair")
      game.cameraRig.guide(behind + side * 0.08, 0.27, 3.3, dt);
    else game.cameraRig.guide(behind + side * 1.05, 0.1, 2.8, dt);
    // look at the middle between them, but never far from Shanto
    this.tmp.subVectors(this.lookAt, at).setY(0).multiplyScalar(0.5);
    this.tmp.clampLength(0, 0.8).add(at);
    game.cameraTarget.lerp(this.tmp, 1 - Math.exp(-5 * dt));
  }

  /** The last scene: the others run. */
  private *escape(): Story {
    this.holdHero(true);
    this.set({ black: true, film: true });
    yield* wait(0.55);
    this.holdsCamera = true;
    this.scene = new EscapeScene(this.game, this.hero, this.goons, (change) =>
      this.set(change),
    );
    this.scene.prepare();
    this.lookAt.copy(this.scene.boss.root.position);
    this.set({ black: false });
    yield* this.scene.play(this.lookAt);
    this.set({ black: true });
    yield* wait(1);
  }
}

/** Half the angle between the two goons, seen from Shanto. */
const HALF_PAIR = 0.52;
