import * as THREE from "three";
import { AudioManager } from "../../audio/AudioManager";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import { MissionMarker } from "../../world/MissionMarker";
import type { RiceVan } from "../../world/props/RiceVan";
import type { Point } from "../../world/valopur/plan";
import type { ValopurWorld } from "../../world/valopur/ValopurWorld";
import type { Land } from "../CycleDrive";
import { Hauling } from "../Hauling";
import type { Failure, Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { useGuide } from "../guideStore";
import { explain } from "../learned";
import { useMissions } from "../missionStore";
import { type Story, until, wait } from "../story";
import type { Passengers } from "./Passengers";
import { TalkScene } from "./TalkScene";
import { AFOOT, CLOSES, ELDERS, type Elder, GATE, OPENS, PER_SECOND, PICKUPS, VAN } from "./mp";

const BIG = 2.4;
/** So near, and not quicker, before somebody can get on or off. */
const STOPS_AT = { near: 3.4, pace: 1.6 };
/** From here on the old people are afraid, and at the end he has to stop for a while. */
const AFRAID = { warns: 0.5, stops: 0.97, pause: 2.2 };
type Vec = [x: number, y: number, z: number];
/** From where one sees best who has just got on: the first and the second one sit on the edges, the last one behind. */
const VIEWS: [from: Vec, look: Vec][] = [
  [[-2.5, 1.75, 2.5], [0, 1.15, 0.1]],
  [[2.5, 1.75, 2.5], [0, 1.15, 0.1]],
  [[2.3, 1.85, -3.2], [0, 1.1, -0.4]],
];
/** Seconds that the screen says something. */
const TELLS = 4;
/** When the vote closes it is nearly evening. */
const DUSK = 0.5;
const LATE: Failure = {
  title: "ভোটের সময় শেষ",
  text: "চারটার আগে তিনজনকেই স্কুলে আনতে হবে। কাছের জনকে আগে নাও, ফাঁকা রাস্তায় Shift চেপে জোরে চালাও।",
};

/** What the ride needs from its mission. */
export interface RideHelp {
  /** Behind the black picture at the beginning: his bicycle is out of the way. */
  parks: () => void;
  /** Behind a black picture: these wait beside the road. */
  waits: (elders: Elder[]) => void;
}

/** Mission ন, second step: three old people cannot walk to the vote, so Shanto fetches them with the van before it closes. */
export class RideScene extends TalkScene {
  readonly name = "ride";
  override readonly ridesIn = true;
  private readonly world: ValopurWorld;
  private readonly van: RiceVan;
  private readonly seats: Passengers;
  private readonly elders: Record<Elder, Character>;
  private readonly help: RideHelp;
  private readonly hauling: Hauling;
  private readonly goals: Record<Elder, MissionMarker>;
  private readonly gate: MissionMarker;
  private readonly sign: string;
  private left: Elder[] = [];
  private drives = false;
  private brakes = false;
  /** Seconds for which nobody wants to go on. */
  private pause = 0;
  private clock = OPENS;
  private note: { text: string; left: number } | null = null;
  private again = false;

  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    mark: THREE.Vector3,
    letter: string,
    folk: Townsfolk,
    world: ValopurWorld,
    van: RiceVan,
    seats: Passengers,
    land: Land,
    elders: Record<Elder, Character>,
    help: RideHelp,
  ) {
    super(game, hero, screen, mark, letter, folk, []);
    this.world = world;
    this.van = van;
    this.seats = seats;
    this.elders = elders;
    this.help = help;
    this.sign = letter;
    this.stage.room = 0;
    this.hauling = new Hauling(van, hero, game.world, land, { at: () => 0 }, (at, radius) => folk.pushOut(at, radius), true);
    this.hauling.rushes = false;
    const goal = ([x, z]: Point) => {
      const marker = new MissionMarker(new THREE.Vector3(x, game.groundAt(x, z), z), "এখানে থামাও");
      marker.visible = false;
      marker.root.scale.setScalar(BIG);
      marker.high = 0.55;
      game.scene.add(marker.root);
      return marker;
    };
    const [rahim, granny, jakir] = ELDERS.map((who) => goal(PICKUPS[who].van));
    this.goals = { rahim, granny, jakir };
    this.gate = goal(GATE);
  }

  hint(at: THREE.Vector3): string | null {
    const near = this.tmp.subVectors(at, this.marker.root.position).length() < 9;
    return near && this.marker.shown ? "ভ্যানে উঠতে লাল চিহ্নের কাছে যাও" : null;
  }

  override answer(): void {
    this.again = true;
  }

  private get markers(): MissionMarker[] {
    return [...Object.values(this.goals), this.gate];
  }

  // ---- the story ----

  protected *visit(): Story {
    const { screen, hero } = this;
    this.holdsHero = true;
    screen.set({ part: "busy", shop: this.name, hint: null, black: true });
    if (!hero.lying) hero.stand(0, null, false); // else he sits on his bicycle
    yield* wait(0.45);
    this.help.parks();
    hero.compose();
    this.lies(hero);
    this.begins();
    yield* wait(0.35);
    screen.set({ part: "walk", shop: null, black: false });
    for (;;) {
      const goal = yield* this.drive();
      if (goal === "school") break;
      if (goal === "late") yield* this.fails();
      else yield* this.fetch(goal);
    }
    this.brakes = true;
    screen.set({ part: "busy", black: true, hint: null, clock: null, riders: null });
    yield* wait(0.55);
    this.ends();
    hero.root.position.copy(this.on(AFOOT));
    hero.root.rotation.set(0, -Math.PI / 2, 0, "XYZ");
    this.game.cameraBehindHero();
    useMissions.getState().advance();
    yield* wait(0.35);
    this.holdsHero = false;
    screen.set({ part: "walk", shop: null, black: false });
  }

  /** Behind a black picture: two o'clock, and nobody is on the van. */
  private begins(): void {
    this.seats.alight();
    this.left = [...ELDERS];
    this.clock = OPENS;
    this.help.waits(this.left);
    this.sets(...VAN);
  }

  /** He sits on the saddle, and the van stands here. */
  private sets(x: number, z: number, turned: number): void {
    const { van, hero, hauling, left } = this;
    van.solid = false;
    van.stand(x, hero.ground(x, z), z, turned);
    hero.rest("sit", 0);
    hero.root.position.copy(van.root.position);
    hero.root.rotation.y = turned;
    hauling.begin(false);
    this.behind();
    this.looksAt = van.root.position.clone();
    this.brakes = false;
    this.pause = 0;
    this.drives = this.drivesBy = true;
    for (const who of ELDERS) this.goals[who].visible = left.includes(who);
    this.gate.visible = left.length === 0;
    const guide = useGuide.getState();
    guide.setSigns(left.length > 0 ? left.map((who) => ({ letter: this.sign, at: PICKUPS[who].van, place: PICKUPS[who].place })) : null);
    if (left.length === 0) guide.lead({ name: "স্কুলের গেট", icon: this.sign, at: GATE });
    else guide.stop();
    this.screen.set({ hours: [OPENS, CLOSES], riders: ELDERS.map((who) => ({ name: PICKUPS[who].name, done: !left.includes(who) })) });
    this.shows();
  }

  private behind(): void {
    this.game.cameraBehindHero();
    this.game.cameraRig.pitch = 0.3;
  }

  private shows(): void {
    this.world.setLate(((this.clock - OPENS) / (CLOSES - OPENS)) * DUSK);
    this.screen.set({ clock: Math.floor(this.clock) });
  }

  /** He drives until he stops where somebody waits, or at the school, or it is too late. */
  private *drive(): Generator<void, Elder | "school" | "late", number> {
    const { hauling, game, van, screen, left } = this;
    for (;;) {
      const dt = yield;
      this.clock = Math.min(CLOSES, this.clock + dt * PER_SECOND);
      this.shows();
      if (this.clock >= CLOSES) return "late";
      const headed = van.root.rotation.y;
      const { x, z } = van.root.position;
      const far = ({ root: { position: p } }: MissionMarker) => Math.hypot(p.x - x, p.z - z);
      const near = left.reduce<Elder | null>((a, b) => (a && far(this.goals[a]) <= far(this.goals[b]) ? a : b), null);
      const metres = far(near ? this.goals[near] : this.gate);
      const there = metres < STOPS_AT.near;
      this.pause -= dt;
      hauling.update(dt, game.input, there || this.pause > 0);
      hauling.camera(dt, game.cameraRig, game.input, headed);
      const afraid = this.shaken();
      if (this.note && (this.note.left -= dt) <= 0) this.note = null;
      const slow = metres < 9 && !there && hauling.speed > 3 ? "W ছেড়ে দাও, এখানে থামতে হবে" : null;
      const keys = explain("haul", "W চেপে প্যাডেল মারো, A আর D চেপে ঘোরাও, S চেপে থামো");
      screen.set({ hint: this.note?.text ?? slow ?? afraid ?? keys });
      if (there && Math.abs(hauling.speed) < STOPS_AT.pace) return near ?? "school";
    }
  }

  /** Quick bends frighten the old people. */
  private shaken(): string | null {
    const { hauling, seats } = this;
    if (!seats.aboard) hauling.loose = 0;
    if (hauling.loose < AFRAID.warns) return null;
    if (hauling.loose > AFRAID.stops) {
      this.pause = AFRAID.pause;
      hauling.loose = 0;
      this.note = { text: "ভ্যান খুব কাত হয়েছে! সবাই ভয় পেয়েছে, একটু থামতে হলো", left: AFRAID.pause };
    }
    return "আস্তে মোড় নাও, পেছনে বয়স্ক মানুষ বসে আছে";
  }

  /** Somebody gets on: one sees all of them on the van. */
  private *fetch(who: Elder): Story {
    const { screen, film, game, seats, van } = this;
    const { van: at, on, name } = PICKUPS[who];
    this.brakes = true;
    screen.set({ part: "busy", shop: this.name, black: true, hint: null });
    yield* wait(0.5);
    this.left = this.left.filter((one) => one !== who);
    this.help.waits(this.left);
    this.sets(at[0], at[1], on);
    seats.take(this.elders[who]);
    this.holdsCamera = true;
    const spot = (x: number, y: number, z: number) => van.root.localToWorld(new THREE.Vector3(x, y, z)).toArray();
    const [from, look] = VIEWS[ELDERS.length - this.left.length - 1];
    const [x, y, z] = from;
    film.shoot(spot(x, y, z), spot(x * 0.94, y - 0.03, z * 0.94), spot(...look), 42, 4);
    screen.set({ black: false, film: true });
    yield* wait(2.1);
    screen.set({ black: true });
    yield* wait(0.35);
    film.end();
    this.holdsCamera = false;
    game.setLens(50);
    this.behind();
    const { left } = this;
    this.note = { text: left.length > 0 ? `${name} উঠেছেন। আর ${left.length === 1 ? "একজন" : "দুইজন"} বাকি` : "সবাই উঠেছেন। এবার স্কুলে চলো", left: TELLS };
    screen.set({ black: false, film: false, part: "walk", shop: null });
  }

  /** The vote is over before all of them were there: once more from two o'clock. */
  private *fails(): Story {
    const { screen } = this;
    this.brakes = true;
    this.again = false;
    screen.set({ part: "menu", shop: this.name, failed: LATE, hint: null });
    yield* until(() => this.again);
    screen.set({ part: "busy", failed: null, black: true });
    yield* wait(0.55);
    this.begins();
    yield* wait(0.3);
    screen.set({ black: false, part: "walk", shop: null });
  }

  /** Behind the black picture: he gets off. */
  private ends(): void {
    const { hero, van, seats } = this;
    this.drives = this.drivesBy = false;
    this.looksAt = this.note = null;
    AudioManager.get().playNearby("van.mp3", 0);
    seats.alight();
    this.stands(hero);
    hero.wake();
    hero.compose();
    hero.play("idle", 0);
    van.sway();
    van.stand(VAN[0], hero.ground(VAN[0], VAN[1]), VAN[1], VAN[2]);
    van.solid = true;
    for (const marker of this.markers) marker.visible = false;
    const guide = useGuide.getState();
    guide.setSigns(null);
    guide.stop();
  }

  // ---- every frame ----

  override update(dt: number, free: boolean): boolean {
    const runs = super.update(dt, free);
    for (const marker of this.markers) marker.update(dt);
    if (runs && this.drives) {
      if (this.brakes) this.hauling.update(dt, this.game.input, true);
      this.looksAt?.set(0, 1.25, -0.4).applyMatrix4(this.van.root.matrixWorld);
    }
    return runs;
  }

  override finish(dt: number): void {
    if (this.running && this.drives) this.hauling.finish();
    super.finish(dt);
  }

  override dispose(): void {
    super.dispose();
    for (const marker of this.markers) marker.dispose();
  }
}
