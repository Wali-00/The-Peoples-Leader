import * as THREE from "three";
import { AudioManager } from "../../audio/AudioManager";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import type { FalsePosters, PosterSheet } from "../../world/props/FalsePoster";
import type { Cycling } from "../Cycling";
import type { Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { wayTo } from "../steer";
import { type Story, until, wait } from "../story";
import { Action } from "./FilmScene";
import type { PosterCrew } from "./PosterCrew";
import { TalkScene } from "./TalkScene";
import { axes } from "./body";
import { SAYS } from "./posterLines";
import type { PosterSite } from "./posterSites";

/** So far out of the wall he stands when he pulls, and where the one beside him stands. */
const HERO = { out: 0.56, right: -0.06 };
const GUEST = { out: 1.2, right: 1.45 };
/** Seconds of the pull, and how far the sheet is off when it comes away from the wall. */
const PULLS = 0.85;
const COMES_OFF = 0.62;

/** Mission ঞ, first step: Shanto tears down one of the six posters, and somebody says what he thinks. */
export class TearScene extends TalkScene {
  readonly name = "tear";
  override readonly ridesIn = true;
  readonly site: PosterSite;
  private readonly body: Character;
  private readonly crew: PosterCrew;
  private readonly cycling: Cycling;
  private readonly posters: FalsePosters;
  private readonly sheet: PosterSheet;
  private readonly wanted: () => boolean;
  /** Now it is down. Before: how many he has torn down already. */
  private readonly onTorn: () => void;
  private readonly first: () => boolean;
  private readonly reach = new Action();
  /** 0..1 while he pulls; null = he does not. */
  private pulled: number | null = null;
  /** Seconds since the sheet is in his hand. */
  private held: number | null = null;

  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    letter: string,
    folk: Townsfolk,
    cycling: Cycling,
    body: Character,
    crew: PosterCrew,
    posters: FalsePosters,
    sheet: PosterSheet,
    site: PosterSite,
    wanted: () => boolean,
    first: () => boolean,
    onTorn: () => void,
  ) {
    const [x, z] = site.at(1.25, 0);
    const mark = new THREE.Vector3(x, game.groundAt(x, z), z);
    super(game, hero, screen, mark, letter, folk, [{ body, seated: false, stranger: site.who === "villager" }]);
    this.body = body;
    this.crew = crew;
    this.posters = posters;
    this.sheet = sheet;
    this.site = site;
    this.cycling = cycling;
    this.wanted = wanted;
    this.first = first;
    this.onTorn = onTorn;
    this.stage.room = 3.2;
    // the camera looks from the open side, never through the wall
    const { ahead } = axes(site.pasted.turned);
    this.axis.copy(ahead);
  }

  override get called(): boolean {
    return this.wanted();
  }

  hint(at: THREE.Vector3): string | null {
    const near = this.tmp.subVectors(at, this.marker.root.position).length() < 10;
    return near && this.marker.shown ? this.site.hint : null;
  }

  protected override halt(): void {
    if (this.cycling.busy) this.cycling.halt();
    else super.halt();
  }

  protected override settle(): void {
    const { site, cycling } = this;
    if (cycling.busy) cycling.parkAt(...site.at(3.6, -site.side * 2.6), site.pasted.turned + 0.6);
  }

  /** A point out of the wall, for the camera. */
  private eye(out: number, right: number, high: number): [number, number, number] {
    const [x, z] = this.site.at(out, right);
    return [x, this.on([x, z]).y + high, z];
  }

  protected *visit(): Story {
    const { hero, body, film, screen, site, crew } = this;
    const { side } = site;
    yield* this.open();
    if (site.who === "villager") {
      void crew.load();
      yield* until(() => crew.loaded);
      crew.show(body);
    }
    const inward = site.pasted.turned + Math.PI;
    this.put(hero, site.at(1.75, -side * 0.35), inward);
    const guest = site.at(GUEST.out, side * GUEST.right);
    this.put(body, guest, wayTo(this.on(guest), this.on(site.at(HERO.out, HERO.right))));
    this.look(body, hero);
    this.look(hero, this.sheet.root.position);
    this.fold(body);
    this.feel("angry", hero);
    this.feel(site.parts[0][2], body);
    // past him to the wall: this is what everybody reads
    film.shoot(this.eye(3.1, -side * 1.15, 1.75), this.eye(2.8, -side * 1.05, 1.72), this.eye(0.1, side * 0.2, 1.42), 40, 4);
    this.send(hero, site.at(HERO.out, HERO.right), 1.4);
    yield* wait(0.25);
    screen.set({ black: false });
    yield* until(() => !this.walks(hero));
    this.face(hero, this.sheet.root.position);
    yield* wait(0.25);
    yield* this.tear();
    if (this.first()) {
      this.unfold(hero);
      this.face(hero, body);
      this.still(hero);
      yield* this.tell(hero, body, SAYS.tear, "angry");
    }
    this.face(hero, body);
    this.face(body, hero);
    for (const [who, line, speaks, listens] of site.parts) {
      const [one, other] = who === "guest" ? [body, hero] : [hero, body];
      this.feel(listens, other);
      yield* this.tell(one, other, line, speaks);
    }
    yield* wait(0.35);
    yield* this.close(site.at(1.7, -side * 0.5), site.pasted.turned);
  }

  /** His hand takes the loose corner, and the paper comes off with a jerk. */
  private *tear(): Story {
    const { film, reach, sheet, site } = this;
    this.still(this.hero);
    this.pulled = 0;
    reach.on = true;
    const high = sheet.root.position.y - this.on(site.at(1, 0)).y;
    film.shoot(this.eye(1.15, 1.35, high + 0.1), this.eye(1.05, 1.25, high + 0.08), this.eye(0.2, -0.02, high - 0.05), 40, 3);
    yield* wait(0.55);
    AudioManager.get().playEffect("tear.mp3", 0.85);
    for (let t = 0; t < PULLS; t += yield) this.pulled = COMES_OFF * (t / PULLS) ** 1.7;
    this.pulled = COMES_OFF;
    sheet.rip();
    this.held = 0;
    reach.on = false;
    yield* wait(0.55);
  }

  protected override goOn(): void {
    this.onTorn();
  }

  protected override tidy(): void {
    this.pulled = this.held = null;
    this.reach.stop();
    this.sheet.set("torn");
    this.posters.ball.visible = false;
    if (this.site.who === "villager") this.crew.show();
  }

  protected override hands(dt: number): void {
    const { hero, sheet, posters } = this;
    const { pose, root } = hero;
    if (this.pulled === null) return;
    const { ahead, right } = axes(root.rotation.y);
    const weight = this.reach.update(dt, this.held === null ? 9 : 5);
    sheet.peel(this.pulled);
    const corner = sheet.corner(this.pulled);
    const shoulder = pose.worldPosition("RightArm", new THREE.Vector3());
    // the hand is on the near side of the paper, the fingers point at it
    const way = corner.clone().sub(shoulder).normalize();
    const wrist = corner.clone().addScaledVector(way, -0.09).addScaledVector(ahead, -0.02);
    pose.reach("Right", wrist, right.clone().multiplyScalar(0.8).setY(-0.6).normalize(), weight);
    pose.aimHand("Right", { fingers: way, palm: right.clone().multiplyScalar(-0.8).setY(-0.3) }, weight);
    pose.curlFingers("Right", this.held === null ? 0.65 : 0.85, this.held === null ? weight : 1);
    if (this.held === null) return;
    // it goes along with his hand, and he crumples it
    this.held += dt;
    root.updateMatrixWorld(true);
    const palm = pose.worldPosition("RightHandMiddle1", new THREE.Vector3());
    const share = Math.min(1, this.held / 0.34);
    const { paper } = sheet;
    paper.visible = share < 1;
    const small = 1 - 0.78 * share;
    paper.scale.setScalar(small);
    const held = sheet.root.worldToLocal(palm.clone());
    paper.position.copy(held).addScaledVector(sheet.root.worldToLocal(corner), -small);
    paper.rotation.z = share * 1.1;
    posters.ball.visible = share >= 1;
    posters.ball.position.copy(palm).addScaledVector(pose.handAxes("Right").palm, 0.035);
  }
}
