import * as THREE from "three";
import { AudioManager } from "../../audio/AudioManager";
import type { Game } from "../../engine/Game";
import type { Player } from "../../entities/Player";
import { MissionMarker } from "../../world/MissionMarker";
import type { PollVan } from "../../world/props/PollVan";
import type { Point } from "../../world/valopur/plan";
import type { Land } from "../CycleDrive";
import { Hauling } from "../Hauling";
import type { Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { useGuide } from "../guideStore";
import { explain } from "../learned";
import { useMissions } from "../missionStore";
import { wayTo } from "../steer";
import { type Story, until, wait } from "../story";
import { Crowd } from "./Crowd";
import type { Riders } from "./Riders";
import { TalkScene } from "./TalkScene";
import { type Campaign, HAMLETS, HORN, type Hamlet, NO_CAMPAIGN, PLEDGES, type Pledge, SPOTS, STOPS, trust } from "./campaign";
import { SAYS } from "./pollLines";

/** The van before the iron shop: here the tour begins, and here it stands afterwards. */
export const VAN: [x: number, z: number, turned: number] = [30, 11.1, -Math.PI / 2];
/** Here he stops when he comes back, and gets off. */
const HOME: Point = [22.5, 10.6];
const AFOOT: Point = [23.4, 10.9];
/** So near, and not quicker, before he can get off. */
const STOPS_AT = { near: 3.4, pace: 1.6 };
const BIG = 2.4;
/** People hear the loudspeaker if the van is so near, not quicker than this, for so many seconds. */
const HEARS = { near: 8.5, pace: 4.2, long: 1.3 };
/** So near to people Kalu begins to call, and then he is silent for so many seconds. */
const CALLS = { near: 24, pause: 7 };
/** What he calls stands on the screen only so many times. */
const READ = 2;
/** Seconds that the screen says something. */
const TELLS = 5;

const AFTER: Record<Pledge, string> = {
  honest: "মানুষ বিশ্বাস করেছে। ভরসা অনেক বাড়ল",
  big: "হাততালি পড়েছে, কিন্তু অনেকে ফিসফিস করছে: এটা কি সম্ভব?",
  gift: "মানুষ মুখ ঘুরিয়ে নিয়েছে। ভোট কেনা যায় না, ভরসা কমল",
};

/**
 * Mission ঢ, second step: Shanto drives the van with the loudspeaker to three parts of the village, in the
 * order he likes. Beside the way they hear him if he drives slowly; at each stop he answers their trouble.
 */
export class TourScene extends TalkScene {
  readonly name = "tour";
  override readonly ridesIn = true;
  private readonly van: PollVan;
  private readonly riders: Riders;
  private readonly hauling: Hauling;
  private readonly goals: Record<Hamlet, MissionMarker>;
  private readonly home: MissionMarker;
  private readonly crowds: Record<Hamlet, Crowd>;
  private readonly listeners: Crowd[];
  private readonly ear: string;
  private readonly alight: () => void;
  /** Kalu and Raju sit on the van. */
  private readonly board: () => void;
  private drives = false;
  private brakes = false;
  /** Seconds since Kalu has begun to call, and how often he has. */
  private since = 99;
  private times = 0;
  /** Seconds each spot has listened already. */
  private listened: number[] = [];
  private note: { text: string; left: number } | null = null;
  private answered: number | null = null;
  private murmur = 0;

  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    mark: THREE.Vector3,
    letter: string,
    folk: Townsfolk,
    van: PollVan,
    riders: Riders,
    land: Land,
    alight: () => void,
    board: () => void,
  ) {
    super(game, hero, screen, mark, letter, folk, []);
    this.van = van;
    this.riders = riders;
    this.ear = letter;
    this.alight = alight;
    this.board = board;
    this.stage.room = 0;
    this.hauling = new Hauling(van, hero, game.world, land, { at: () => 0 }, (at, radius) => folk.pushOut(at, radius), true);
    const ground = (x: number, z: number) => game.groundAt(x, z);
    const goal = ([x, z]: Point) => {
      const marker = new MissionMarker(new THREE.Vector3(x, ground(x, z), z), "এখানে থামাও");
      marker.visible = false;
      marker.root.scale.setScalar(BIG);
      marker.high = 0.55;
      game.scene.add(marker.root);
      return marker;
    };
    const each = <T>(make: (hamlet: Hamlet) => T) =>
      Object.fromEntries(HAMLETS.map((hamlet) => [hamlet, make(hamlet)])) as Record<Hamlet, T>;
    this.goals = each((hamlet) => goal(STOPS[hamlet].van));
    this.home = goal(HOME);
    this.crowds = each(() => new Crowd(folk, ground));
    this.listeners = SPOTS.map(() => new Crowd(folk, ground));
  }

  hint(at: THREE.Vector3): string | null {
    const near = this.tmp.subVectors(at, this.marker.root.position).length() < 9;
    return near && this.marker.shown ? "ভ্যানে উঠতে লাল চিহ্নের কাছে যাও" : null;
  }

  override answer(i: number): void {
    if (this.screen.view.part === "menu") this.answered = i;
  }

  /** He is on the saddle: before a stop he only brakes. */
  protected override halt(): void {
    this.brakes = true;
  }

  private get campaign(): Campaign {
    return useMissions.getState().campaign ?? NO_CAMPAIGN;
  }

  private get left(): Hamlet[] {
    const { pledges } = this.campaign;
    return HAMLETS.filter((hamlet) => !pledges[hamlet]);
  }

  private get people(): Crowd[] {
    return [...Object.values(this.crowds), ...this.listeners];
  }

  // ---- the story ----

  protected *visit(): Story {
    const { screen, hero } = this;
    this.holdsHero = true;
    screen.set({ part: "busy", shop: this.name, hint: null, black: true });
    if (!hero.lying) hero.stand(0, null, false); // else he sits on his bicycle
    yield* wait(0.45);
    this.alight();
    hero.compose();
    this.gather();
    this.sets(...VAN);
    yield* wait(0.35);
    screen.set({ part: "walk", shop: null, black: false });
    for (;;) {
      const hamlet = yield* this.drive();
      if (!hamlet) break;
      yield* this.meet(hamlet);
    }
    this.brakes = true;
    this.silent();
    screen.set({ part: "busy", black: true, hint: null, tour: null });
    yield* wait(0.55);
    this.ends();
    hero.root.position.copy(this.on(AFOOT));
    hero.root.rotation.set(0, -Math.PI / 2, 0, "XYZ");
    this.game.cameraBehindHero();
    useMissions.getState().advance();
    yield* wait(0.25);
    this.holdsHero = false;
    screen.set({ part: "walk", shop: null, black: false });
  }

  /** Behind the black picture everybody who will listen is at his place. */
  private gather(): void {
    const { folk, crowds, listeners } = this;
    const { heard } = this.campaign;
    for (const hamlet of HAMLETS) {
      const { people, van } = STOPS[hamlet];
      crowds[hamlet].gather(
        people.map(([who, [x, z], at]) => [folk.find(who, new THREE.Vector3(x, 0, z)), at]),
        van,
      );
    }
    const lanes = folk.onLanes;
    SPOTS.forEach(({ people, road }, i) => listeners[i].gather(people.map(([who, at]) => [lanes[who], at]), road));
    folk.guests = this.people.flatMap(({ bodies }) => bodies);
    this.listened = SPOTS.map((_, i) => (heard.includes(i) ? HEARS.long : 0));
    this.since = 99;
    this.times = 0;
    if (!this.riders.aboard) this.board();
  }

  /** He sits on the saddle, and the van stands here. */
  private sets(x: number, z: number, turned: number): void {
    const { van, hero, hauling, game, campaign } = this;
    van.solid = false;
    van.stand(x, hero.ground(x, z), z, turned);
    hero.rest("sit", 0);
    hero.root.position.copy(van.root.position);
    hero.root.rotation.y = turned;
    hauling.begin(false);
    game.cameraBehindHero();
    game.cameraRig.pitch = 0.3;
    this.looksAt = van.root.position.clone();
    this.brakes = false;
    this.drives = this.drivesBy = true;
    const { left } = this;
    for (const hamlet of HAMLETS) this.goals[hamlet].visible = left.includes(hamlet);
    this.home.visible = left.length === 0;
    const guide = useGuide.getState();
    guide.setSigns(left.length > 0 ? left.map((hamlet) => ({ letter: this.ear, at: STOPS[hamlet].van, place: STOPS[hamlet].name })) : null);
    if (left.length === 0) guide.lead({ name: "ভালোপুর বাজার", icon: this.ear, at: HOME });
    else guide.stop();
    this.shows(campaign);
  }

  private shows(campaign: Campaign): void {
    this.screen.set({
      tour: {
        trust: trust(useMissions.getState()),
        heard: campaign.heard.length,
        spots: SPOTS.length,
        hamlets: HAMLETS.length - this.left.length,
      },
    });
  }

  /** He drives until he stops at one of the hamlets; null = he has come back to the bazaar. */
  private *drive(): Generator<void, Hamlet | null, number> {
    const { hauling, game, van, screen } = this;
    for (;;) {
      const dt = yield;
      const headed = van.root.rotation.y;
      const { x, z } = van.root.position;
      const far = ({ root: { position: p } }: MissionMarker) => Math.hypot(p.x - x, p.z - z);
      const { left } = this;
      const near = left.reduce<Hamlet | null>((a, b) => (a && far(this.goals[a]) <= far(this.goals[b]) ? a : b), null);
      const metres = far(near ? this.goals[near] : this.home);
      const there = metres < STOPS_AT.near;
      hauling.update(dt, game.input, there);
      hauling.camera(dt, game.cameraRig, game.input, headed);
      const fast = this.listen(dt, x, z);
      this.calls(dt, near !== null && metres < CALLS.near);
      if (this.note && (this.note.left -= dt) <= 0) this.note = null;
      const slow = metres < 9 && !there && hauling.speed > 3 ? "W ছেড়ে দাও, এখানে থামতে হবে" : null;
      const keys = explain("haul", "W চেপে প্যাডেল মারো, A আর D চেপে ঘোরাও, S চেপে থামো");
      screen.set({ hint: this.note?.text ?? slow ?? fast ?? keys });
      if (there && Math.abs(hauling.speed) < STOPS_AT.pace) return near;
    }
  }

  /** The people beside the way. Gives back what to say to somebody who drives too fast for them. */
  private listen(dt: number, x: number, z: number): string | null {
    const { listened, hauling, listeners } = this;
    let fast = false;
    SPOTS.forEach(({ road }, i) => {
      if (listened[i] >= HEARS.long || Math.hypot(road[0] - x, road[1] - z) > HEARS.near) return;
      if (hauling.speed > HEARS.pace) {
        fast = true;
        return;
      }
      listened[i] += dt;
      if (listened[i] < HEARS.long) return;
      const { campaign } = this;
      const next = { ...campaign, heard: [...campaign.heard, i] };
      useMissions.getState().canvass(next);
      this.shows(next);
      listeners[i].applaud(2.6);
      this.note = { text: "পথের মানুষ মাইকের কথা শুনেছে", left: 2.5 };
    });
    return fast ? "আস্তে চালাও, মাইকের কথা কেউ শুনতে পায় না" : null;
  }

  /** Kalu speaks into the microphone when somebody is near who has not heard it. */
  private calls(dt: number, stop: boolean): void {
    const { screen, riders, van } = this;
    const line = HORN[useMissions.getState().symbol ?? "kite"];
    const before = this.since;
    this.since += dt;
    if (before < line.length && this.since >= line.length) screen.set({ line: null });
    riders.speaks.on = this.since < line.length;
    if (this.since < line.length + CALLS.pause) return;
    const { x, z } = van.root.position;
    const spot = SPOTS.some(({ road }, i) => this.listened[i] < HEARS.long && Math.hypot(road[0] - x, road[1] - z) < CALLS.near);
    if (!spot && !stop) return;
    this.since = 0;
    AudioManager.get().playVoice(line.file!);
    if (this.times++ < READ) screen.set({ line: { name: line.name, text: line.text } });
  }

  private silent(): void {
    if (this.since < 9) AudioManager.get().stopVoice();
    this.since = 99;
    this.riders.speaks.on = false;
    this.screen.set({ line: null });
  }

  // ---- a stop ----

  /** Shanto stands before the people of a hamlet: they have a trouble, and he answers. */
  private *meet(hamlet: Hamlet): Story {
    const { screen, hero, van, film, game } = this;
    const { name, trouble, answers, on, hero: at, people } = STOPS[hamlet];
    const crowd = this.crowds[hamlet];
    this.silent();
    this.goals[hamlet].visible = false;
    yield* this.open();
    this.getsOff();
    van.stand(STOPS[hamlet].van[0], hero.ground(...STOPS[hamlet].van), STOPS[hamlet].van[1], on);
    const middle = this.on(people[0][2]);
    this.put(hero, at, wayTo(this.on(at), middle));
    this.look(hero, crowd.bodies[0]);
    this.feel("calm", hero);
    const eyes = this.on(at).setY(this.on(at).y + 1.62);
    crowd.target = eyes;
    const { from, to, look } = this.behind(at, middle, STOPS[hamlet].camera);
    film.shoot(from, to, look, 46, 6);
    this.answered = null;
    yield* wait(0.3);
    screen.set({ black: false });
    yield* wait(1.3);
    screen.set({ part: "menu", ask: trouble, answers: PLEDGES.map((one) => ({ text: answers[one], used: false })) });
    yield* until(() => this.answered !== null);
    screen.set({ part: "busy", ask: null, answers: null });
    const pledge = PLEDGES[this.answered!];
    const first = !Object.values(this.campaign.pledges).includes("honest");
    this.front(at, middle);
    this.feel(pledge === "honest" ? "calm" : "happy", hero);
    if (pledge === "honest" && first) yield* film.say(hero, SAYS.honest);
    else yield* wait(0.9);
    film.shoot(from, to, look, 40, 5);
    yield* this.reaction(crowd, pledge);
    const { campaign } = this;
    useMissions.getState().canvass({ ...campaign, pledges: { ...campaign.pledges, [hamlet]: pledge } });
    this.note = { text: `${name}: ${AFTER[pledge]}`, left: TELLS };

    screen.set({ black: true });
    yield* wait(0.55);
    film.end();
    this.quiet();
    this.holdsCamera = false;
    game.setLens(50);
    this.sets(STOPS[hamlet].van[0], STOPS[hamlet].van[1], on);
    yield* wait(0.3);
    screen.set({ black: false, film: false, part: "walk", shop: null });
  }

  /** From behind his shoulder one sees the people; `beside` = on which side of him the camera stands. */
  private behind(at: Point, middle: THREE.Vector3, beside: Point) {
    const from = this.on(beside);
    const look = middle.clone().lerp(this.on(at), 0.2);
    const to = from.clone().lerp(look, 0.06);
    from.y += 2.05;
    to.y = from.y - 0.05;
    look.y += 1.15;
    return { from: from.toArray(), to: to.toArray(), look: look.toArray() };
  }

  /** His face, as the people see it. */
  private front(at: Point, middle: THREE.Vector3): void {
    const { hero, film } = this;
    const eyes = this.on(at);
    eyes.y += hero.height * 0.93;
    const way = middle.clone().sub(this.on(at)).setY(0).normalize();
    const from = eyes.clone().addScaledVector(way, 1.15).add(new THREE.Vector3(way.z * 0.5, 0.03, -way.x * 0.5));
    const to = from.clone().addScaledVector(way, -0.07);
    film.shoot(from.toArray(), to.toArray(), eyes.setY(eyes.y - 0.045).toArray(), 30, 6);
  }

  private *reaction(crowd: Crowd, pledge: Pledge): Story {
    const audio = AudioManager.get();
    if (pledge !== "gift") {
      crowd.claps.on = true;
      audio.playEffect("clap.mp3", pledge === "honest" ? 0.6 : 0.3);
      yield* wait(pledge === "honest" ? 2.3 : 0.9);
      crowd.claps.on = false;
    }
    if (pledge === "honest") return;
    this.feel("worried", this.hero);
    crowd.turned = pledge === "gift";
    this.murmur = 0.7;
    yield* wait(2.2);
  }

  private quiet(): void {
    this.murmur = 0;
    AudioManager.get().playNearby("murmur.mp3", 0);
  }

  // ---- he gets off ----

  private getsOff(): void {
    const { hero, van } = this;
    this.drives = this.drivesBy = false;
    this.looksAt = null;
    AudioManager.get().playNearby("van.mp3", 0);
    van.sway(0);
    van.solid = true;
    hero.wake();
    hero.compose();
    hero.play("idle", 0);
    hero.root.rotation.set(0, 0, 0, "XYZ");
  }

  /** Behind the black picture: the tour is over. */
  private ends(): void {
    this.getsOff();
    this.riders.alight();
    for (const crowd of this.people) crowd.dismiss();
    this.folk.guests = [];
    this.note = null;
    this.van.stand(VAN[0], this.hero.ground(VAN[0], VAN[1]), VAN[1], VAN[2]);
    for (const goal of [...Object.values(this.goals), this.home]) goal.visible = false;
    const guide = useGuide.getState();
    guide.setSigns(null);
    guide.stop();
  }

  // ---- every frame ----

  override update(dt: number, free: boolean): boolean {
    const runs = super.update(dt, free);
    for (const goal of [...Object.values(this.goals), this.home]) goal.update(dt);
    if (!runs) return false;
    if (this.drives) {
      if (this.brakes) this.hauling.update(dt, this.game.input, true);
      this.looksAt?.set(0, 1.25, -0.4).applyMatrix4(this.van.root.matrixWorld);
      for (const crowd of this.people) crowd.target = this.looksAt;
    }
    for (const crowd of this.people) crowd.update(dt);
    return true;
  }

  override finish(dt: number): void {
    if (!this.running) return;
    if (this.drives) this.hauling.finish();
    for (const crowd of this.people) crowd.finish(dt);
    super.finish(dt);
  }

  protected override hands(): void {
    if (this.murmur > 0) AudioManager.get().playNearby("murmur.mp3", this.murmur);
  }

  override dispose(): void {
    super.dispose();
    for (const goal of [...Object.values(this.goals), this.home]) goal.dispose();
  }
}
