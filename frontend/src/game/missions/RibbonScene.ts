import * as THREE from "three";
import { AudioManager } from "../../audio/AudioManager";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import { Tricycle } from "../../world/bazaar/vehicles";
import type { RiceVan } from "../../world/props/RiceVan";
import type { Ribbon, Scissors } from "../../world/props/Ribbon";
import type { Point } from "../../world/valopur/plan";
import { BRICK_WAY } from "../../world/valopur/BrickRoad";
import type { Cycling } from "../Cycling";
import type { Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { useMissions } from "../missionStore";
import { type Story, until, wait } from "../story";
import type { BribeCrew } from "./BribeCrew";
import type { Crowd } from "./Crowd";
import { Action } from "./FilmScene";
import { TalkScene } from "./TalkScene";
import { axes, elbowOut } from "./body";
import { OPENINGS, type Opening } from "./bribe";
import { SAYS } from "./bribeLines";
import { applaud } from "./gestures";
import { grasp, hold } from "./holding";
import { pedalVan } from "./onVan";

const UP = new THREE.Vector3(0, 1, 0);
/** From the hand to the tips of the scissors. */
const BLADES = 0.15;
/** The girl walks to the other side of the river. */
const OVER = { from: [73.0, -11] as Point, to: [91.0, -11] as Point, pace: 1.7 };
/** The van of Rahim on the new road: where it is first, and metres per second. */
const RIDE = { from: -87.2, pace: 3.1 };
/** The hips of somebody who sits are so far below his saddle in the animation. */
const LAP = 0.47;

export interface Friends {
  mitu: Character;
  kalu: Character;
  rahim: Character;
  mother: Character;
}

/** Mission থ, last step: the new bridge or the new road is opened. */
export class RibbonScene extends TalkScene {
  readonly name = "opens";
  override readonly ridesIn = true;
  private readonly cycling: Cycling;
  private readonly crew: BribeCrew;
  private readonly friends: Friends;
  private readonly villagers: Character[];
  private readonly crowd: Crowd;
  private readonly ribbon: Ribbon;
  private readonly scissors: Scissors;
  private readonly van: RiceVan;
  private readonly cuts = new Action();
  private readonly claps = new Action();
  private time = 0;
  /** While Rahim drives: metres so far, and how he stands otherwise. */
  private driven: number | null = null;
  private afoot: Pick<Character, "ground" | "level"> | null = null;

  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    mark: THREE.Vector3,
    letter: string,
    folk: Townsfolk,
    cycling: Cycling,
    crew: BribeCrew,
    friends: Friends,
    villagers: Character[],
    crowd: Crowd,
    ribbon: Ribbon,
    scissors: Scissors,
    van: RiceVan,
  ) {
    super(game, hero, screen, mark, letter, folk, [
      ...[friends.mitu, friends.kalu, friends.mother, friends.rahim].map((body) => ({ body, seated: false })),
      { body: crew.girl, seated: false, stranger: true },
    ]);
    this.cycling = cycling;
    this.crew = crew;
    this.friends = friends;
    this.villagers = villagers;
    this.crowd = crowd;
    this.ribbon = ribbon;
    this.scissors = scissors;
    this.van = van;
    this.stage.room = 5.5;
  }

  hint(at: THREE.Vector3): string | null {
    const near = this.tmp.subVectors(at, this.marker.root.position).length() < 12;
    return near && this.marker.shown ? "আজ উদ্বোধন। সবাই তোমার অপেক্ষায়, লাল চিহ্নের কাছে যাও" : null;
  }

  protected override halt(): void {
    if (this.cycling.busy) this.cycling.halt();
    else super.halt();
  }

  protected override settle(): void {
    if (this.cycling.busy) this.cycling.parkAt(...this.place.parking);
  }

  private get built() {
    return useMissions.getState().built ?? "bridge";
  }

  private get place(): Opening {
    return OPENINGS[this.built];
  }

  // ---- the story ----

  protected *visit(): Story {
    const { crew } = this;
    yield* this.open();
    yield* until(() => crew.loaded);
    yield* this.opens();
    if (this.built === "bridge") yield* this.walksOver();
    else yield* this.drivesOn();
    const { at, turned } = this.place.after;
    yield* this.close(at, turned);
  }

  private *opens(): Story {
    const { hero, screen, film, crowd, ribbon, scissors, place, villagers, friends, crew } = this;
    const { mitu, kalu, mother, rahim } = friends;
    const bridge = this.built === "bridge";
    const glad = bridge ? mother : rahim;
    const [x, z] = place.ribbon;
    ribbon.stand(place.ribbon, hero.ground(x, z), place.wide);
    crowd.gather(villagers.map((body, i) => [body, place.crowd[i]]), [x, z]);
    crew.show();
    this.folk.hide(bridge ? rahim : mother);
    this.put(hero, place.hero.from, place.hero.turned);
    for (const [who, [px, pz, turned]] of [[mitu, place.mitu], [kalu, place.kalu], [glad, place.glad]] as const) {
      this.put(who, [px, pz], turned);
      this.look(who, hero);
    }
    this.feel("happy", hero, mitu, kalu, glad);
    this.look(hero, ribbon.middle);
    const { wide1, cuts } = place;
    const [fx, fy, fz] = wide1.from;
    const nearer = new THREE.Vector3(...wide1.look).sub(new THREE.Vector3(fx, fy, fz)).multiplyScalar(0.1);
    film.shoot([fx, fy, fz], [fx + nearer.x, fy + nearer.y, fz + nearer.z], wide1.look, 44, 7, 1.15);
    this.send(hero, place.hero.at);
    scissors.show();
    yield* wait(0.3);
    screen.set({ black: false });
    yield* until(() => !this.walks(hero));
    hero.root.rotation.y = place.hero.turned;
    // the scissors
    const [cx, cy, cz] = cuts.from;
    film.shoot([cx, cy, cz], [cx, cy - 0.04, cz], cuts.look, 40, 5, 1.25);
    this.cuts.on = true;
    yield* wait(1.0);
    AudioManager.get().playEffect("scissors.mp3", 0.8);
    yield* wait(0.25);
    ribbon.cut();
    yield* wait(0.35);
    this.cuts.on = false;
    this.claps.on = true;
    crowd.applaud(4);
    AudioManager.get().playEffect("clap.mp3", 0.65);
    this.look(hero, glad);
    yield* wait(1.5);
  }

  /** A child goes to school over it, and nobody has to be afraid. */
  private *walksOver(): Story {
    const { hero, crew, film, scissors, friends } = this;
    const { girl } = crew;
    const { mother } = friends;
    crew.show(girl);
    scissors.hide();
    this.cuts.stop();
    const { at, turned } = this.place.after;
    // beside Mitu, not on her place
    this.put(hero, [at[0] - 0.7, at[1] - 0.75], turned);
    this.put(girl, OVER.from, Math.PI / 2);
    // nobody else is on the bridge now
    this.folk.clear(this.on([83.5, -11]), 8, true);
    this.feel("laughing", girl);
    for (const who of [hero, mother, friends.mitu, friends.kalu]) this.look(who, girl);
    this.send(girl, OVER.to, OVER.pace);
    film.shoot([80.4, 2.5, -4.6], [81.2, 2.4, -4.9], [77.4, 0.75, -11], 42, 6, 1.15);
    yield* wait(3.6);
    this.face(mother, hero);
    this.face(hero, mother);
    this.claps.on = false;
    yield* this.tell(mother, hero, SAYS.bridge, "happy");
    film.shoot([69.4, 2.6, -8.0], [69.8, 2.55, -8.3], [80.5, 0.9, -11.3], 42, 4);
    yield* wait(2.4);
  }

  /** Rahim drives his rice over the bricks. */
  private *drivesOn(): Story {
    const { hero, film, van, scissors, friends } = this;
    const { rahim } = friends;
    scissors.hide();
    this.cuts.stop();
    const { at, turned } = this.place.after;
    this.put(hero, at, turned);
    this.afoot = { ground: rahim.ground, level: rahim.level };
    rahim.ground = rahim.level = () => 0;
    this.lies(rahim);
    rahim.play("sit", 0);
    rahim.setAnimationSpeed(1);
    this.look(rahim, null);
    van.loaded = van.root.visible = true;
    van.solid = false;
    this.driven = 0;
    this.ride(0);
    this.feel("laughing", rahim);
    for (const who of [hero, friends.mitu, friends.kalu]) this.look(who, van.root.position);
    film.shoot([24.6, 1.75, -97.4], [24.7, 1.7, -97.9], [22.2, 1.0, -90.5], 34, 6, 1.4);
    yield* wait(0.5);
    film.speak(rahim, SAYS.road);
    yield* wait(SAYS.road.length + 0.1);
    film.silence();
    film.shoot([25.4, 2.6, -78.6], [25.2, 2.6, -79.4], [22.3, 0.7, -96], 40, 5);
    yield* wait(3.2);
  }

  // ---- the van ----

  /** So far north the van is now, and he with it. */
  private ride(metres: number): void {
    const { van, friends } = this;
    this.driven! += metres;
    const z = RIDE.from - this.driven!;
    const x = wayX(z);
    van.stand(x, this.hero.ground(x, z), z, Math.atan2(wayX(z - 1) - wayX(z + 1), -2));
    if (metres > 0) van.body.roll(this.driven!);
    const { rahim } = friends;
    van.root.localToWorld(rahim.root.position.set(0, Tricycle.SADDLE.y - LAP, Tricycle.SADDLE.z - 0.02));
    rahim.root.rotation.y = van.root.rotation.y;
  }

  // ---- small things ----

  protected override tidy(): void {
    const { rahim, mother } = this.friends;
    this.ribbon.hide();
    this.scissors.hide();
    this.cuts.stop();
    this.claps.stop();
    this.crowd.dismiss();
    this.crew.show();
    if (this.afoot) {
      rahim.ground = this.afoot.ground;
      rahim.level = this.afoot.level;
      rahim.play("idle", 0);
      this.afoot = this.driven = null;
      this.van.root.visible = false;
      this.van.stand(0, -50, -300, 0);
      AudioManager.get().playNearby("van.mp3", 0);
    }
    for (const body of [rahim, mother]) this.folk.bringHome(body);
  }

  protected override hands(dt: number): void {
    const { hero, ribbon, scissors, friends, van } = this;
    this.time += dt;
    ribbon.update(dt);
    const cuts = this.cuts.update(dt, 5);
    if (scissors.root.visible) {
      const { ahead } = axes(hero.root.rotation.y);
      const at = ribbon.middle.addScaledVector(ahead, -BLADES);
      grasp(hero, "Right", { at, into: ahead, front: UP }, elbowOut(hero, "Right"), cuts, scissors.thick);
      scissors.lie(hold(hero, "Right", scissors.thick), false);
    }
    const claps = this.claps.update(dt, 4);
    if (claps > 0.02) [friends.mitu, friends.kalu].forEach((who, i) => applaud(who, this.time + i * 0.17, claps));
    if (this.driven === null) return;
    this.ride(dt * RIDE.pace * Math.min(1, 0.35 + this.driven / 3));
    pedalVan(friends.rahim, van.body);
    AudioManager.get().playNearby("van.mp3", 0.4);
  }
}

/** The middle of the road, so far north. */
function wayX(z: number): number {
  const i = Math.max(1, BRICK_WAY.findIndex(([, at]) => at <= z));
  const [[ax, az], [bx, bz]] = [BRICK_WAY[i - 1], BRICK_WAY[i]];
  return ax + ((z - az) / (bz - az)) * (bx - ax);
}

