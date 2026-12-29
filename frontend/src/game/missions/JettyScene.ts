import * as THREE from "three";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import type { RescueBoat } from "../../world/props/RescueBoat";
import type { Point } from "../../world/valopur/plan";
import type { Cycling } from "../Cycling";
import type { Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { type Story, until, wait } from "../story";
import { Action } from "./FilmScene";
import { NIGHT, StormFilm, type StormLight } from "./StormFilm";
import { axes } from "./body";
import { SAYS } from "./stormLines";

const FROM: Point = [77.4, -47.2];
const HERO: Point = [80.7, -48.7];
export const MAJHI: Point = [81.9, -49.6];
/** The boat lies beside the landing place: x, z, the way it points. */
export const BERTH: [x: number, z: number, turned: number] = [82.4, -53.6, -2.2];
/** He goes to it. */
const ABOARD: Point = [81.6, -51.6];
/** His bicycle is left here. */
const CYCLE: [x: number, z: number, turned: number] = [77.2, -44.6, -1.4];

/** Mission জ, second step: the old boatman has hurt his hand, so Shanto rows himself. */
export class JettyScene extends StormFilm {
  readonly name = "jetty";
  override readonly ridesIn = true;
  protected readonly light: StormLight;
  private readonly majhi: Character;
  private readonly cycling: Cycling;
  private readonly boat: RescueBoat;
  /** He holds his hurt arm. */
  private readonly hurts = new Action();

  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    mark: THREE.Vector3,
    letter: string,
    folk: Townsfolk,
    cycling: Cycling,
    majhi: Character,
    boat: RescueBoat,
    light: StormLight,
  ) {
    super(game, hero, screen, mark, letter, folk, [{ body: majhi, seated: false, stays: true }]);
    this.majhi = majhi;
    this.cycling = cycling;
    this.boat = boat;
    this.light = light;
    this.marker.reach = 1.6;
    this.stage.room = 4;
    this.axis.set(0.7, 0, 1).normalize();
  }

  hint(at: THREE.Vector3): string | null {
    const near = this.tmp.subVectors(at, this.marker.root.position).length() < 12;
    return near && this.marker.shown ? "মাঝি চাচা ঘাটে আছেন। লাল চিহ্নে দাঁড়াও" : null;
  }

  protected override halt(): void {
    if (this.cycling.busy) this.cycling.halt();
    else super.halt();
  }

  protected override settle(): void {
    this.cycling.parkAt(...CYCLE);
  }

  protected *visit(): Story {
    const { hero, majhi, film, screen, light, boat } = this;
    const { lightning } = light.tempest;
    yield* this.open();
    light.tempest.directed = true;
    boat.put(...BERTH);
    this.put(majhi, MAJHI, -0.9);
    this.put(hero, FROM, 1.2);
    this.feel("sad", majhi);
    this.feel("worried", hero);
    this.still(majhi);
    this.hurts.on = true;
    this.hurts.far = 1;
    this.look(majhi, hero);
    this.look(hero, majhi);
    film.shoot([84.6, 1.9, -45.4], [84.3, 1.85, -45.8], [80.9, 1.0, -50.2], 50, 5, NIGHT);
    this.lightAt(new THREE.Vector3(82.2, 2.2, -47.8), 1.9);
    this.send(hero, HERO);
    yield* wait(0.3);
    screen.set({ black: false });
    yield* wait(0.8);
    lightning.strike(2.2, 0.6);
    yield* until(() => !this.walks(hero));
    this.face(hero, majhi);
    this.face(majhi, hero);
    yield* wait(0.3);
    yield* this.tell(majhi, hero, SAYS.hand, "sad");
    this.look(hero, boat.root.position.clone().setY(0.6));
    this.portrait(hero, majhi, 6);
    yield* wait(0.5);
    this.look(hero, majhi);
    yield* wait(0.25);
    yield* this.tell(hero, majhi, SAYS.row, "calm");
    lightning.strike(1.7, 1);
    yield* this.tell(majhi, hero, SAYS.three, "worried");
    // the boat waits on the black water
    this.look(majhi, hero);
    film.shoot([77.2, 1.9, -49.4], [77.5, 1.8, -49.6], [81.9, 0.75, -52.2], 50, 4, NIGHT);
    this.lightAt(new THREE.Vector3(81.6, 1.9, -51.6), 1.6);
    this.send(hero, ABOARD);
    yield* wait(1.9);
    lightning.strike(-2.6, 0.5);
    yield* wait(0.6);
    yield* this.close(ABOARD, 2.6);
  }

  protected override tidy(): void {
    super.tidy();
    this.hurts.stop();
  }

  protected override hands(dt: number): void {
    super.hands(dt);
    holdHurtArm(this.majhi, this.hurts.update(dt));
  }
}

/** His right arm hangs before his body, and the left hand holds it at the wrist. */
export function holdHurtArm(who: Character, weight: number): void {
  if (weight < 0.02) return;
  const { pose, root } = who;
  const { ahead, right } = axes(root.rotation.y);
  const belly = pose.worldPosition("Spine1", new THREE.Vector3()).addScaledVector(ahead, 0.25);
  const hurt = belly.clone().addScaledVector(right, -0.03);
  const down = new THREE.Vector3(0, -1, 0);
  pose.reach("Right", hurt, right.clone().multiplyScalar(0.7).add(down).normalize(), weight);
  const along = right.clone().multiplyScalar(-1).addScaledVector(ahead, 0.35).setY(-0.1).normalize();
  pose.aimHand("Right", { fingers: along, palm: ahead.clone().negate() }, weight);
  pose.curlFingers("Right", 0.3, weight);
  // the other hand lies on it from above
  const wrist = pose.worldPosition("RightHand", new THREE.Vector3()).addScaledVector(right, 0.03);
  const elbow = pose.worldPosition("RightForeArm", new THREE.Vector3());
  const holds = wrist.lerp(elbow, 0.22).addScaledVector(right, -0.095).addScaledVector(ahead, 0.045);
  holds.y += 0.045;
  pose.reach("Left", holds, right.clone().multiplyScalar(-0.8).add(down).normalize(), weight);
  pose.aimHand("Left", { fingers: right.clone().addScaledVector(down, 0.25).normalize(), palm: ahead.clone().negate().addScaledVector(down, 0.5).normalize() }, weight);
  pose.curlFingers("Left", 0.55, weight);
}
