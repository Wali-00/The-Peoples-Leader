import * as THREE from "three";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import type { Pen } from "../../world/props/Pen";
import type { Point } from "../../world/valopur/plan";
import type { Answer, Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { type Story, until, wait } from "../story";
import { Action } from "./FilmScene";
import type { SirCrew } from "./SirCrew";
import { TalkScene } from "./TalkScene";
import { axes, eyesOf } from "./body";
import { SAYS } from "./sirLines";

/** On the free side of the bed; on the other side is the chair of the relatives. */
const FROM: Point = [-70.05, -14.3];
const HERO: Point = [-70.1, -17.05];
/** His face on the pillow. */
const FACE = { x: -71.3, high: 0.82, z: -18.05 };

/** Why he wants to become chairman. Only the last answer is the one the professor has waited for. */
const ANSWERS = [
  "হ্যাঁ স্যার, মতি সর্দারকে একটা শিক্ষা দেব।",
  "আপনি বলেছেন, তাই দাঁড়াব।",
  SAYS.rights.text,
];
const RIGHT = 2;

/** Mission ড, first step: the professor is free again, but very ill, and he asks Shanto to stand for chairman. */
export class BedsideScene extends TalkScene {
  readonly name = "bedside";
  private readonly crew: SirCrew;
  private readonly pen: Pen;
  private readonly takes = new Action();
  private answered: number | null = null;

  constructor(game: Game, hero: Player, screen: Screen, mark: THREE.Vector3, letter: string, folk: Townsfolk, crew: SirCrew, pen: Pen) {
    super(game, hero, screen, mark, letter, folk, [{ body: crew.jakir, seated: true, stranger: true }]);
    this.crew = crew;
    this.pen = pen;
    this.stage.room = 2.4;
  }

  hint(at: THREE.Vector3): string | null {
    const near = this.tmp.subVectors(at, this.marker.root.position).length() < 9;
    return near && this.marker.shown ? "স্যারের বিছানার পাশে লাল চিহ্নের কাছে যাও" : null;
  }

  override answer(i: number): void {
    const { view } = this.screen;
    if (view.part === "menu" && !view.answers?.[i].used) this.answered = i;
  }

  protected *visit(): Story {
    const { hero, film, screen, crew } = this;
    const { jakir } = crew;
    yield* this.open();
    yield* until(() => crew.loaded);
    this.lies(jakir);
    this.put(hero, FROM, Math.PI);
    const { y } = this.on(HERO);
    const face = new THREE.Vector3(FACE.x, y + FACE.high, FACE.z);
    this.look(hero, face);
    this.feel("calm", jakir);
    this.feel("worried", hero);
    film.shoot([-73.6, y + 2.0, -14.5], [-73.4, y + 1.92, -14.6], [-70.9, y + 0.95, -17.5], 50, 6);
    this.send(hero, HERO);
    yield* wait(0.3);
    screen.set({ black: false });
    yield* until(() => !this.walks(hero));
    this.face(hero, face);
    yield* wait(0.4);
    this.onHim(jakir, y);
    yield* film.say(jakir, SAYS.called);
    this.onHim(hero, y);
    yield* wait(0.2);
    yield* film.say(hero, SAYS.ill);
    this.onHim(jakir, y);
    this.feel("calm", jakir);
    yield* wait(0.2);
    yield* film.say(jakir, SAYS.stand);
    yield* this.choose(y);

    this.onHim(hero, y);
    this.feel("calm", hero);
    yield* wait(0.25);
    yield* film.say(hero, SAYS.rights);
    this.onHim(jakir, y);
    this.feel("happy", jakir);
    yield* wait(0.2);
    yield* film.say(jakir, SAYS.pen);
    // now he has it, and looks at it
    this.feel("happy", hero);
    this.still(hero);
    this.takes.on = true;
    this.takes.far = 1;
    film.shoot([-71.5, y + 1.55, -16.55], [-71.42, y + 1.54, -16.6], [-70.15, y + 1.34, -17.05], 34, 4);
    yield* wait(2);
    yield* this.close([-70, -14.6], 0);
  }

  /** The professor only takes the answer of somebody who wants it for the people. */
  private *choose(y: number): Story {
    const { screen, film } = this;
    const { jakir } = this.crew;
    const used = new Set<number>();
    for (;;) {
      const answers: Answer[] = ANSWERS.map((text, i) => ({ text, used: used.has(i) }));
      this.answered = null;
      this.onHim(jakir, y, 40);
      screen.set({ part: "menu", answers });
      yield* until(() => this.answered !== null);
      const chosen = this.answered!;
      screen.set({ part: "busy", answers: null });
      if (chosen === RIGHT) return;
      used.add(chosen);
      this.feel("doubtful", jakir);
      yield* film.say(jakir, SAYS.again);
    }
  }

  /** The face of one of the two, over the edge of the bed. */
  private onHim(who: Character, y: number, seconds = 7): void {
    const { film, hero } = this;
    if (who === hero) film.shoot([-71.7, y + 1.42, -16.7], [-71.6, y + 1.42, -16.73], [-70.12, y + 1.56, -17.05], 30, seconds);
    else film.shoot([-70.66, y + 1.32, -17.2], [-70.7, y + 1.3, -17.24], [FACE.x, y + FACE.high, FACE.z + 0.05], 36, seconds);
  }

  protected override tidy(): void {
    this.takes.stop();
    this.pen.root.visible = false;
  }

  protected override hands(): void {
    const { pen, hero, takes } = this;
    this.crew.jakir.pose.lookLying(eyesOf(hero), 0.85);
    pen.root.visible = takes.on;
    if (takes.on) holdPen(hero, pen);
  }
}

/** He holds the pen upright in his fist before his chest. */
function holdPen(who: Character, pen: Pen): void {
  const { pose, root } = who;
  const { ahead, right } = axes(root.rotation.y);
  const left = right.clone().negate();
  const wrist = pose.worldPosition("Spine2", new THREE.Vector3()).addScaledVector(ahead, 0.27).addScaledVector(right, 0.1);
  wrist.y += 0.02;
  pose.reach("Right", wrist, right.clone().multiplyScalar(0.7).setY(-0.7).normalize(), 1);
  const fingers = left.clone().multiplyScalar(0.8).addScaledVector(ahead, 0.55).setY(0.2).normalize();
  const palm = ahead.clone().multiplyScalar(-0.85).addScaledVector(left, 0.5).normalize();
  pose.aimHand("Right", { fingers, palm }, 1);
  pose.curlFingers("Right", 0.8, 1);
  root.updateMatrixWorld(true);
  const first = pose.worldPosition("RightHandIndex2", new THREE.Vector3());
  const last = pose.worldPosition("RightHandRing2", new THREE.Vector3());
  const up = first.clone().sub(last).normalize();
  pen.root.position.copy(first.lerp(last, 0.5)).addScaledVector(palm, 0.012).addScaledVector(up, 0.02);
  pen.root.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), up);
}
