import * as THREE from "three";
import { AudioManager } from "../../audio/AudioManager";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import type { BallotSlip } from "../../world/props/BallotSlip";
import { BOOTH, type VotePlace } from "../../world/props/VotePlace";
import type { Point } from "../../world/valopur/plan";
import type { Cycling } from "../Cycling";
import type { Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { useMissions } from "../missionStore";
import { type Story, until, wait } from "../story";
import { Action } from "./FilmScene";
import { TalkScene } from "./TalkScene";
import { elbowOut } from "./body";
import { grasp, hold } from "./holding";
import { FRONT, TEACHER } from "./vote";
import { SAYS } from "./voteLines";

const [EAST, WEST] = [Math.PI / 2, -Math.PI / 2];
/** In the booth, and before the ballot box. */
const WRITES: Point = [(BOOTH.west + BOOTH.east) / 2 - 0.05, (BOOTH.north + BOOTH.south) / 2];
const DROPS: Point = [-3.92, -64.5];
/** He leaves the bicycle beside the gate. */
export const PARKING: [number, number, number] = [12.4, -57.4, 2.2];

/** Mission ণ, first step: Shanto stands in the line like everybody else, and votes. */
export class VoteScene extends TalkScene {
  readonly name = "ballot";
  override readonly ridesIn = true;
  private readonly cycling: Cycling;
  private readonly teacher: Character;
  private readonly ground: VotePlace;
  private readonly slip: BallotSlip;
  /** His hand with the ballot over the slot, and the ballot on its way down. */
  private readonly reaches = new Action();
  private readonly falls = new Action();
  private answered: number | null = null;

  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    mark: THREE.Vector3,
    letter: string,
    folk: Townsfolk,
    cycling: Cycling,
    teacher: Character,
    ground: VotePlace,
    slip: BallotSlip,
  ) {
    super(game, hero, screen, mark, letter, folk, [{ body: teacher, seated: false, stays: true }]);
    this.cycling = cycling;
    this.teacher = teacher;
    this.ground = ground;
    this.slip = slip;
    this.stage.at.set(-3.4, 0, -63);
    this.stage.room = 8;
    this.axis.set(0, 0, 1);
  }

  hint(at: THREE.Vector3): string | null {
    const near = this.tmp.subVectors(at, this.marker.root.position).length() < 9;
    return near && this.marker.shown ? "ভোট দিতে লাইনের শেষে লাল চিহ্নের কাছে দাঁড়াও" : null;
  }

  override answer(i: number): void {
    if (this.screen.view.ballot) this.answered = i;
  }

  protected override halt(): void {
    if (this.cycling.busy) this.cycling.halt();
    else super.halt();
  }

  protected override settle(): void {
    if (this.cycling.busy) this.cycling.parkAt(...PARKING);
  }

  protected *visit(): Story {
    const { hero, teacher, film, screen, ground } = this;
    yield* this.open();
    this.put(teacher, TEACHER, EAST);
    this.put(hero, [FRONT[0] + 0.9, FRONT[1]], WEST);
    this.look(teacher, hero);
    this.look(hero, teacher);
    this.feel("happy", hero);
    this.feel("calm", teacher);
    film.shoot([-7.1, 2.5, -58.6], [-6.8, 2.35, -58.9], [-2.4, 1.0, -62.6], 50, 5);
    this.send(hero, FRONT);
    yield* wait(0.3);
    screen.set({ black: false });
    yield* wait(1.2);
    yield* until(() => !this.walks(hero));
    this.face(hero, teacher);
    this.face(teacher, hero);
    yield* wait(0.3);
    yield* this.tell(teacher, hero, SAYS.ballot, "happy");

    // behind the cloth nobody sees whom he votes for
    this.put(hero, WRITES, EAST);
    this.look(hero, null);
    this.still(hero);
    ground.inside = [{ at: hero.root.position, high: hero.height }];
    film.shoot([-0.2, 1.75, -62.7], [-0.5, 1.7, -63.0], [-3.5, 1.05, -66.6], 40, 30);
    yield* wait(1.1);
    this.answered = null;
    screen.set({ part: "menu", ballot: useMissions.getState().symbol ?? "kite" });
    yield* until(() => this.answered !== null);
    screen.set({ part: "busy", ballot: null });
    yield* wait(0.3);

    yield* this.drop();
    this.face(hero, teacher);
    this.look(teacher, hero);
    yield* this.tell(teacher, hero, SAYS.dead, "worried");
    yield* this.close([-1.4, -59.4], WEST);
  }

  /** The folded ballot goes through the slot. */
  private *drop(): Story {
    const { hero, film, reaches, falls, ground } = this;
    ground.inside = [];
    this.put(hero, DROPS, WEST);
    this.look(hero, ground.slot);
    this.feel("calm", hero);
    film.shoot([-5.75, 1.62, -63.35], [-5.6, 1.58, -63.45], [-4.2, 1.2, -64.5], 42, 4);
    reaches.on = true;
    yield* wait(1.3);
    falls.on = true;
    AudioManager.get().playEffect("paper.mp3", 0.5);
    yield* wait(0.55);
    ground.fill(0.45);
    this.slip.hide();
    reaches.on = false;
    this.feel("happy", hero);
    this.look(hero, null);
    yield* wait(1);
  }

  protected override tidy(): void {
    this.reaches.stop();
    this.falls.stop();
    this.slip.hide();
    this.ground.inside = [];
    this.screen.set({ ballot: null });
  }

  protected override hands(dt: number): void {
    const { hero, slip, reaches, falls } = this;
    const far = reaches.update(dt, 4.5);
    const down = falls.update(dt, 7);
    if (far < 0.02) return;
    // his fingers hold its upper edge
    const at = this.ground.slot;
    at.y += 0.145;
    const want = { at, into: new THREE.Vector3(0, -1, 0), front: new THREE.Vector3(1, 0, 0) };
    grasp(hero, "Right", want, elbowOut(hero, "Right"), far, slip.thick);
    if (!reaches.on) return;
    const edge = hold(hero, "Right", slip.thick, far);
    edge.at.addScaledVector(edge.into, down * 0.2);
    slip.root.visible = true;
    slip.lie(edge, false);
  }
}
