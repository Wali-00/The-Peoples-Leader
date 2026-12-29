import * as THREE from "three";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import type { FaceMask } from "../../world/props/FaceMask";
import { TRAIL } from "../../world/props/ReliefGround";
import type { Point } from "../../world/valopur/plan";
import { SHED } from "../../world/valopur/structures";
import type { Cycling } from "../Cycling";
import type { Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { useMissions } from "../missionStore";
import { wayTo } from "../steer";
import { type Story, until, wait } from "../story";
import { Action } from "./FilmScene";
import type { ReliefCrew } from "./ReliefCrew";
import { TalkScene } from "./TalkScene";
import type { VanChase } from "./VanChase";
import { axes, eyesOf } from "./body";
import { SAYS } from "./reliefLines";

/** In front of the open store, where he finds that it is nearly empty. */
const LOOKS: Point = [47.9, -39.4];
/** The rice ends near the van; so near to it Kalu and the driver come into view, in metres. */
const END = TRAIL[TRAIL.length - 1];
const SEEN = 7.6;
/** The last tin shop of the lane: he hides behind it and looks round its corner. */
const CORNER: Point = [28.41, -21.75];
const HIDES: Point = [28.76, -21.46];
/** The driver stands beside the van, Kalu already sits on it. */
export const DRIVER: Point = [21.05, -31.75];
/** From here he follows the van. */
export const START: Point = [29.75, -22.3];
export const START_WAY = -2.4;
/** His bicycle stands here when the van drives off. */
const CYCLE: [x: number, z: number, turned: number] = [30.75, -22.9, -2.5];

/**
 * Mission ছ, third step: the store of the relief is nearly empty. Shanto follows the rice on the
 * ground to a van, and hears Kalu there.
 */
export class StoreScene extends TalkScene {
  readonly name = "store";
  private readonly crew: ReliefCrew;
  private readonly kalu: Character;
  private readonly cycling: Cycling;
  private readonly chase: VanChase;
  private readonly mask: FaceMask;
  /** He puts the mask on. */
  private readonly ties = new Action();
  /** He leans on the shop he hides behind. */
  private hides = false;
  /** He follows the rice now; behind the black picture. */
  private readonly onTrail: () => void;
  /** He has seen the store; now he follows the rice. */
  private follows = false;

  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    mark: THREE.Vector3,
    letter: string,
    folk: Townsfolk,
    cycling: Cycling,
    crew: ReliefCrew,
    kalu: Character,
    chase: VanChase,
    mask: FaceMask,
    onTrail: () => void,
  ) {
    super(game, hero, screen, mark, letter, folk, [
      { body: kalu, seated: false, stays: true },
      { body: crew.vanman, seated: false, stranger: true },
    ]);
    this.crew = crew;
    this.kalu = kalu;
    this.cycling = cycling;
    this.chase = chase;
    this.mask = mask;
    this.onTrail = onTrail;
    this.stage.room = 4;
    this.axis.set(0.6, 0, 1).normalize();
  }

  /** The step begins from its beginning. */
  reset(): void {
    this.follows = false;
  }

  /** The red signal is only for the store; the way from there he finds himself. */
  override get called(): boolean {
    return !this.follows;
  }

  /** Wherever he is, on foot or on his bicycle. */
  get trailHint(): string | null {
    return this.follows ? "মাটিতে পড়ে থাকা চালের দানা ধরে এগোও" : null;
  }

  hint(at: THREE.Vector3): string | null {
    const near = this.tmp.subVectors(at, this.marker.root.position).length() < 14;
    return near && this.marker.shown ? "পরিষদের পেছনে ত্রাণের গুদাম। লাল চিহ্নের কাছে যাও" : null;
  }

  protected override starts(): boolean {
    if (!this.follows) return super.starts();
    const { x, z } = this.hero.root.position;
    return Math.hypot(x - END[0], z - END[1]) < SEEN;
  }

  protected override halt(): void {
    if (this.cycling.busy) this.cycling.halt();
    else super.halt();
  }

  protected visit(): Story {
    return this.follows ? this.van() : this.store();
  }

  /** Two bags are left, and a track of rice leads away. */
  private *store(): Story {
    const { hero, film, screen, folk, kalu, crew } = this;
    this.stage.at.set(LOOKS[0], 0, LOOKS[1]);
    yield* this.open();
    void crew.load();
    yield* until(() => crew.loaded);
    folk.hide(kalu);
    this.put(hero, [45.9, -39.6], Math.PI / 2);
    this.look(hero, new THREE.Vector3(SHED[2], 0.9, -39));
    this.feel("curious", hero);
    // out of the dark store: he comes to its open side
    film.shoot([51.0, 1.75, -37.1], [50.8, 1.72, -37.3], [47.6, 1.05, -40.2], 52, 5, 1.25);
    this.send(hero, LOOKS);
    yield* wait(0.3);
    screen.set({ black: false });
    yield* until(() => !this.walks(hero));
    this.feel("surprised", hero);
    yield* wait(0.5);
    film.shoot([49.3, 1.72, -38.9], [49.25, 1.72, -38.95], [47.9, 1.6, -39.4], 30, 4, 1.15);
    yield* wait(0.2);
    film.speak(hero, SAYS.empty);
    yield* wait(2.1);
    // the rice on the ground, away from the store and round the corner
    const [a, b] = [TRAIL[1], TRAIL[3]];
    this.look(hero, new THREE.Vector3(a[0], 0, a[1]));
    film.shoot([48.6, 1.3, -39.6], [47.9, 1.25, -40.6], [(a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2], 44, 4.2);
    yield* wait(SAYS.empty.length - 1.9);
    film.silence();
    yield* wait(0.8);
    yield* this.close(LOOKS, wayTo(this.on(LOOKS), this.on(TRAIL[2])));
  }

  /** Kalu sends the van away; Shanto hides behind a shop and puts on a mask. */
  private *van(): Story {
    const { hero, film, screen, kalu, crew, chase, mask, ties } = this;
    const { vanman } = crew;
    this.stage.at.set(21, 0, -31);
    yield* this.open();
    void crew.load();
    yield* until(() => crew.loaded);
    crew.show(vanman);
    chase.ready();
    chase.alight(vanman);
    chase.sees = vanman;
    this.lies(kalu); // he sits on the van
    this.put(vanman, DRIVER, 0);
    this.face(vanman, kalu);
    this.feel("angry", kalu);
    this.feel("worried", vanman, hero);
    this.put(hero, HIDES, wayTo(this.on(HIDES), this.on(DRIVER)));
    this.look(hero, kalu);
    this.still(hero);
    this.hides = true;
    // past him and the corner of the shop one sees the van
    film.shoot([31.1, 1.74, -20.75], [30.9, 1.72, -20.95], [24.6, 1.05, -25.3], 38, 5);
    yield* wait(0.3);
    screen.set({ black: false });
    yield* wait(1.6);
    const { x, y, z } = eyesOf(kalu);
    film.shoot([x + 1.3, y + 0.06, z + 0.75], [x + 1.24, y + 0.06, z + 0.72], [x, y - 0.05, z], 30, 5);
    yield* wait(0.2);
    yield* film.say(kalu, SAYS.load);
    this.portrait(vanman, kalu, 5, 30);
    yield* wait(0.25);
    yield* film.say(vanman, SAYS.seen);
    // from the yard: his face at the corner of the shop
    film.shoot([27.5, 1.62, -23.3], [27.58, 1.6, -23.2], [28.7, 1.46, -21.55], 34, 5);
    this.feel("angry", hero);
    yield* wait(0.3);
    yield* film.say(hero, SAYS.follow);
    // nobody shall know him on the way
    this.hides = false;
    mask.on = true;
    ties.on = true;
    ties.far = 1;
    film.shoot([28.35, 1.6, -23.2], [28.4, 1.6, -23.05], [28.74, 1.52, -21.5], 28, 3);
    yield* wait(0.7);
    ties.on = false;
    yield* wait(1.3);
    screen.set({ black: true });
    yield* wait(0.5);
    yield* this.close(START, START_WAY);
  }

  protected override goOn(): void {
    if (!this.follows) {
      this.follows = true;
      return this.onTrail();
    }
    this.follows = false;
    this.start();
    useMissions.getState().advance();
  }

  /** Both sit on the van, and his bicycle stands ready; behind the black picture. */
  start(): void {
    this.chase.ready();
    this.cycling.parkAt(...CYCLE);
  }

  protected override tidy(): void {
    this.hides = false;
    this.ties.stop();
    this.stands(this.kalu);
  }

  protected override hands(dt: number): void {
    if (this.hides) this.lean();
    const far = this.ties.update(dt, 4);
    if (far > 0.01) this.tie(far);
  }

  /** His left hand lies on the tin of the shop. */
  private lean(): void {
    const { pose, root } = this.hero;
    root.updateMatrixWorld(true);
    const wrist = new THREE.Vector3(CORNER[0] + 0.045, root.position.y + 1.2, CORNER[1] + 0.13);
    pose.reach("Left", wrist, new THREE.Vector3(0.35, -0.9, 0.3).normalize(), 1);
    pose.aimHand("Left", { fingers: new THREE.Vector3(0, 0.96, -0.28), palm: new THREE.Vector3(-1, 0, 0) }, 1);
    pose.curlFingers("Left", 0.08, 1);
  }

  /** Both hands at the loops behind his ears; far = 1 at the ears, 0 = down again. */
  private tie(far: number): void {
    const { pose, root } = this.hero;
    root.updateMatrixWorld(true);
    const { ahead, right } = axes(root.rotation.y);
    const head = pose.worldPosition("Head", new THREE.Vector3());
    for (const side of ["Left", "Right"] as const) {
      const out = right.clone().multiplyScalar(side === "Left" ? -1 : 1);
      const wrist = head.clone().addScaledVector(out, 0.135).addScaledVector(ahead, 0.13);
      wrist.y -= 0.035;
      pose.reach(side, wrist, out.clone().multiplyScalar(0.7).setY(-0.7), far);
      const fingers = ahead.clone().multiplyScalar(-0.75).addScaledVector(out, -0.2).setY(0.62).normalize();
      pose.aimHand(side, { fingers, palm: out.clone().negate() }, far);
      pose.curlFingers(side, 0.35, far);
    }
  }
}
