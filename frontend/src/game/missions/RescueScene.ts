import * as THREE from "three";
import { AudioManager } from "../../audio/AudioManager";
import { away } from "../../engine/Collision";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import { MissionMarker } from "../../world/MissionMarker";
import type { Driftwood } from "../../world/props/Driftwood";
import { PLACES, type RescueBoat } from "../../world/props/RescueBoat";
import type { StormGround } from "../../world/props/StormGround";
import type { ValopurWorld } from "../../world/valopur/ValopurWorld";
import { touchLeaves } from "../../world/yielding";
import { Rowing, sitIn } from "../Rowing";
import { type Failure, type Screen, ShopVisit } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { useGuide } from "../guideStore";
import { explain } from "../learned";
import { TURNS, type Turn, useMissions } from "../missionStore";
import { type Story, until, wait } from "../story";
import { bangla } from "../styles";
import { Ashore } from "./Ashore";
import { Film, type Line } from "./Film";
import { BERTH } from "./JettyScene";
import type { StormCrew } from "./StormCrew";
import { NIGHT, type StormLight } from "./StormFilm";
import { axes, eyesOf } from "./body";
import { carryBefore } from "./gestures";
import { sitOnRoof } from "./onRoof";
import { HITS, LANDING, LATE, LEVEL, ROOM, type Rescuable, SAFE, SUNK, TEACHER_AT, TIME, TRAPPED, type Trapped } from "./rescues";
import { SAYS } from "./stormLines";

/** The boat has to come so near, and must not be quicker, before somebody can get in or out. */
const STOPS = { near: 3.1, pace: 1.35 };
/** At the bank they get out as soon as he is so near, however quick he is. */
const BANK = 6.5;
/** The signal there is so much bigger than others: one sees it from far away. */
const BIG = 2.8;
/** From here on he is told to slow down, if somebody wants to get in. */
const SLOW = 9;
/** The hull keeps so far away from people in the water, in metres. */
const APART = 0.8;
/** Roofs hang over so far, in metres. */
const EAVES = 0.3;
/** Those in the boat sit round these points along it. */
const ENDS = [1.3, -0.6];
/** So long one sees the last of them go to the school. */
const FAREWELL = 6;
/** Seconds after two have come aboard until one hears Kalu. */
const HEARD = 2.6;
/** The lantern of the boat: its light, and what it does to rain and water. */
const LAMP = { color: "#ffb46a", strong: 5.5, glow: 1.25 };
/** He has come with the last of them as far as the field of the school. */
export const AFTERWARDS: [x: number, z: number, turned: number] = [6.5, -54.6, -1.5];
/** After a failure he begins at the landing, if he has already brought somebody there. */
const AGAIN: [x: number, z: number, turned: number] = [38.6, -75.6, 1.16];
/** For all who are still out there he has at least so many seconds each. */
const EACH = 70;
/** Under water he has his legs; so far below the surface are his feet, in metres. */
const HANGS = 0.8;
/** No floating trunk comes so near to him, in metres. */
const CLEAR = 5;

const BANK_NAME = "এখানে নামাও";

interface Party extends Rescuable {
  bodies: Character[];
  marker: MissionMarker;
  state: "waiting" | "aboard" | "saved";
  called: boolean;
}

/** Those who play in this step. */
export interface Rescued {
  rahim: Character;
  mother: Character;
  child: Character;
  /** She sits on the roof beside the villager. */
  wife: Character;
  kalu: Character;
  teacher: Character;
  crew: StormCrew;
}

/**
 * Mission জ, third step: the player rows through the flood and fetches those who are trapped,
 * in the order he likes, before the water is too high. In the river Kalu calls for help.
 */
export class RescueScene extends ShopVisit {
  readonly name = "rescue";
  /** The step has begun; he sits down in the boat. */
  wanted = false;
  private readonly folk: Townsfolk;
  private readonly world: ValopurWorld;
  private readonly people: Rescued;
  private readonly boat: RescueBoat;
  private readonly wood: Driftwood;
  private readonly storm: StormGround;
  private readonly light: StormLight;
  private readonly letter: string;
  private readonly film: Film;
  private readonly rowing: Rowing;
  private readonly ashore: Ashore;
  private readonly parties: Party[];
  private readonly landing: MissionMarker;
  /** Who sits where; see PLACES. */
  private readonly seats: (Character | null)[] = PLACES.map(() => null);
  private left = TIME;
  private whole = HITS;
  /** What he has decided about Kalu, and whether one may fetch him now. */
  private turn: Turn | null = null;
  private open = false;
  private together = 0;
  private answered: number | null = null;
  private retry = false;
  /** Seconds until somebody has finished speaking. */
  private talks = 0;
  /** A hint that goes away by itself. */
  private note: { text: string; left: number } | null = null;
  private refused: Trapped | null = null;
  private leads = "";
  private time = 0;
  private greeted = false;
  /** What nobody can take from him any more: how it was when he landed last. */
  private kept: { left: number; turn: Turn | null; saved: Trapped[] } | null = null;
  /** Light on the face of Kalu, for the moment when one sees him. */
  private readonly shines = { at: new THREE.Vector3(), strong: 0 };

  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    mark: THREE.Vector3,
    letter: string,
    folk: Townsfolk,
    world: ValopurWorld,
    people: Rescued,
    boat: RescueBoat,
    wood: Driftwood,
    storm: StormGround,
    light: StormLight,
  ) {
    super(game, hero, screen, mark, letter);
    this.folk = folk;
    this.world = world;
    this.people = people;
    this.boat = boat;
    this.wood = wood;
    this.storm = storm;
    this.light = light;
    this.letter = letter;
    this.stage.room = 0;
    const { rahim, mother, child, wife, kalu, crew } = people;
    const bodies: Record<Trapped, Character[]> = {
      rahim: [rahim],
      mother: [mother, child],
      roof: [crew.villager, wife],
      kalu: [kalu],
    };
    const marker = ([x, z]: readonly [number, number], word = letter) => {
      const sign = new MissionMarker(new THREE.Vector3(x, 0, z), word);
      sign.visible = false;
      game.scene.add(sign.root);
      return sign;
    };
    this.parties = TRAPPED.map((plan) => ({
      ...plan,
      bodies: bodies[plan.id],
      marker: marker(plan.at),
      state: "waiting",
      called: false,
    }));
    this.landing = marker(LANDING, "এখানে নামাও");
    this.landing.root.scale.setScalar(BIG);
    this.landing.high = 0.55;
    this.film = new Film(game, screen, [hero, people.teacher, ...this.parties.flatMap((party) => party.bodies)]);
    this.rowing = new Rowing(boat, hero, game.world, wood, {
      depth: (x, z) => world.depth(x, z),
      ripple: (x, z, strength) => world.ripple(x, z, strength),
      houses: (position, radius) => this.houses(position, radius),
      keepOff: (position, radius) => this.keepOff(position, radius),
    });
    this.ashore = new Ashore(
      (x, z) => hero.ground(x, z),
      (body) => {
        if (body === crew.villager) crew.show();
        else folk.hide(body);
      },
    );
  }

  /** Its own signals are on the water. */
  override get called(): boolean {
    return false;
  }

  hint(): string | null {
    return null;
  }

  protected override starts(): boolean {
    return this.wanted && this.people.crew.loaded;
  }

  override answer(i: number): void {
    if (this.screen.view.failed) this.retry = true;
    else if (this.screen.view.answers) this.answered = i;
  }

  // ---- the story ----

  protected *visit(): Story {
    const { screen, hero, folk, people } = this;
    this.wanted = false;
    this.kept = null;
    this.holdsHero = true;
    screen.set({ part: "busy", shop: this.name, hint: null, black: true });
    yield* wait(0.45);
    for (;;) {
      this.begin();
      yield* wait(0.35);
      screen.set({ part: "walk", shop: null, black: false });
      const failed = yield* this.row();
      if (!failed) break;
      yield* this.fail(failed);
    }
    screen.set({ part: "busy", black: true, rescue: null, hint: null });
    yield* wait(0.6);
    this.leaveBoat();
    const [x, z, turned] = AFTERWARDS;
    hero.root.position.copy(this.stage.at.set(x, hero.ground(x, z), z));
    hero.root.rotation.set(0, turned, 0, "XYZ");
    this.game.cameraBehindHero();
    for (const body of [people.teacher, people.rahim, people.mother, people.child, people.wife, people.kalu]) folk.act(body, false);
    useMissions.getState().advance();
    yield* wait(0.1);
    this.holdsHero = false;
    screen.set({ part: "walk", shop: null, black: false });
  }

  /** Everybody waits at his place, and Shanto sits in the boat. */
  private begin(): void {
    const { boat, wood, storm, world, hero, people, rowing, game } = this;
    const { kept } = this;
    const waiting = this.parties.filter(({ id }) => !kept?.saved.includes(id));
    this.left = kept ? Math.min(TIME, Math.max(kept.left, waiting.length * EACH)) : TIME;
    this.whole = HITS;
    this.turn = kept?.turn ?? null;
    this.open = this.turn === "later";
    this.greeted = kept !== null;
    this.together = this.talks = 0;
    this.leads = "";
    this.refused = null;
    this.seats.fill(null);
    this.ashore.clear();
    world.tempest.flood.level = this.level;
    world.tempest.directed = false;
    boat.root.visible = wood.root.visible = storm.here = true;
    boat.solid = false;
    boat.lantern.burning = true;
    boat.guests = 0;
    boat.put(...(kept ? AGAIN : BERTH));
    wood.reset();
    rowing.halt();
    this.float(0);
    hero.rest("sit", 0);
    if (kept?.saved.includes("roof")) people.crew.show();
    else people.crew.show(people.crew.villager);
    for (const party of waiting) {
      party.state = "waiting";
      party.called = false;
      for (const body of party.bodies) {
        this.borrow(body, party.sit !== undefined);
        // the ground does not carry those who sit on a roof or hang in the river
        body.lying = true;
      }
    }
    this.borrow(people.teacher, false);
    for (const { bodies } of this.parties) for (const body of bodies) this.film.feel(body, "worried");
    this.film.feel(hero, "calm");
    hero.root.position.copy(boat.root.position);
    hero.root.rotation.y = boat.root.rotation.y;
    game.cameraBehindHero();
    game.cameraRig.pitch = 0.3;
    this.looksAt = boat.root.position.clone();
    this.note = null;
    this.guide();
  }

  /** The film decides what he does and where he is. */
  private borrow(body: Character, sits: boolean): void {
    const { folk, people } = this;
    if (body !== people.crew.villager) {
      folk.call(body);
      folk.keep(body, true);
      folk.act(body, true);
    }
    body.going = 0;
    body.play(sits ? "sit" : "idle", 0);
    body.setAnimationSpeed(sits ? 0.6 : 1);
  }

  /** He rows until everybody is saved (null), or until it goes wrong. */
  private *row(): Generator<void, Failure | null, number> {
    const { rowing, game, world, ashore } = this;
    for (let done = 0; ; ) {
      const dt = yield;
      const over = this.parties.every(({ state }) => state === "saved");
      if (over && ((done += dt) > FAREWELL || !ashore.busy)) return null;
      if (!over) this.left -= dt;
      ashore.update(dt);
      this.talks -= dt;
      if (this.note && (this.note.left -= dt) <= 0) this.note = null;
      if (this.talks <= 0) this.film.silence();
      world.tempest.flood.level = this.level;
      const heavy = this.aboard > ROOM;
      rowing.update(dt, game.input, heavy);
      rowing.camera(dt, game.cameraRig, game.input);
      if (rowing.hits > 0) {
        this.whole -= heavy ? 2 : 1;
        rowing.hits = 0;
        this.note = { text: "ধাক্কায় নৌকায় পানি ঢুকছে, সাবধান!", left: 3 };
      }
      this.show();
      if (over) continue;
      if (this.whole <= 0) return SUNK;
      if (this.left <= 0) return LATE;
      this.call();
      const slow = Math.abs(rowing.speed) < STOPS.pace;
      const party = slow && this.parties.find((one) => this.wants(one) && this.far(one.marker) < STOPS.near);
      if (party) yield* this.fetch(party);
      else this.refused = null;
      if (this.lands && this.far(this.landing) < BANK) yield* this.land();
      this.together = this.aboard > 1 ? this.together + dt : 0;
      if (this.turn === null && this.together > HEARD && this.talks <= 0) yield* this.hear();
    }
  }

  /** The water rises while the time runs out. */
  private get level(): number {
    return THREE.MathUtils.lerp(LEVEL.last, LEVEL.first, Math.max(0, this.left) / TIME);
  }

  private get aboard(): number {
    return this.seats.filter(Boolean).length;
  }

  /** They wait, and the boat may come to them now. */
  private wants({ id, state }: Party): boolean {
    return state === "waiting" && (id !== "kalu" || this.open);
  }

  private far({ root }: MissionMarker): number {
    const { x, z } = this.boat.root.position;
    return Math.hypot(root.position.x - x, root.position.z - z);
  }

  /** They may get out at the bank now. */
  private get lands(): boolean {
    return this.aboard > 0;
  }

  /** The water stands so high that heads would touch the roofs: the boat stays beside them. */
  private houses(position: THREE.Vector3, radius: number): void {
    const { x, z } = position;
    for (const { rect } of this.world.buildings) {
      const room = EAVES + radius;
      const [west, north, east, south] = [x - rect[0] + room, z - rect[1] + room, rect[2] + room - x, rect[3] + room - z];
      const least = Math.min(west, north, east, south);
      if (least <= 0) continue;
      if (least === west) position.x -= west;
      else if (least === east) position.x += east;
      else if (least === north) position.z -= north;
      else position.z += south;
      return;
    }
  }

  /** The boat does not run over people who stand or swim in the water. */
  private keepOff(position: THREE.Vector3, radius: number): void {
    const waiting = this.parties.filter(({ state, sit }) => state === "waiting" && !sit);
    for (const { root } of [this.people.teacher, ...waiting.flatMap(({ bodies }) => bodies)])
      away(position, root.position.x, root.position.z, APART + radius);
  }

  /** They call when they see his lantern. */
  private call(): void {
    if (this.talks > 0) return;
    const { x, z } = this.boat.root.position;
    for (const party of this.parties) {
      const { calls, called, state, at, bodies } = party;
      if (!calls || called || state !== "waiting" || Math.hypot(at[0] - x, at[1] - z) > calls.near) continue;
      party.called = true;
      return this.speak(bodies[0], calls.line);
    }
  }

  private speak(who: Character, line: Line): void {
    this.film.speak(who, line);
    this.talks = line.length + 0.3;
  }

  /** Behind a black picture they get in. */
  private *fetch(party: Party): Story {
    const { bodies, id, says } = party;
    const { screen, rowing, seats, people, film, hero } = this;
    if (id !== "kalu" && this.aboard + bodies.length > ROOM) {
      // once each time he comes
      if (this.refused !== id && this.talks <= 0) this.speak(hero, SAYS.full);
      this.refused = id;
      return;
    }
    if (id === "kalu") {
      rowing.halt();
      this.speak(hero, SAYS.give);
      yield* wait(SAYS.give.length + 0.1);
    }
    screen.set({ black: true });
    yield* wait(0.45);
    rowing.halt();
    this.leads = "";
    for (const body of bodies) {
      seats[seats.indexOf(null)] = body;
      body.lying = true;
      body.play("sit", 0);
      body.setAnimationSpeed(0.6);
    }
    party.state = "aboard";
    this.boat.guests = this.aboard;
    AudioManager.get().playEffect("wade.mp3", 0.5);
    this.guide();
    yield* wait(0.3);
    screen.set({ black: false });
    if (id === "kalu") {
      useMissions.getState().rescue(this.turn!);
      film.feel(people.kalu, "surprised");
      this.speak(people.kalu, this.turn === "first" ? SAYS.saved : SAYS.waited);
    } else if (says) this.speak(bodies[0], says);
    const free = ROOM - this.aboard;
    const more = this.parties.some((one) => this.wants(one) && one.bodies.length <= free);
    const bank = "স্কুলের কাছে বড় লাল চিহ্নে গেলেই সবাই নেমে যাবে";
    this.note = { text: more ? `আরও ${bangla(free)} জন নেওয়া যাবে। ${bank}` : `নৌকা ভরে গেছে। ${bank}`, left: 7 };
  }

  /** At the landing they get out, and the teacher shows them the way. */
  private *land(): Story {
    const { screen, rowing, seats, people } = this;
    screen.set({ black: true });
    yield* wait(0.45);
    rowing.halt();
    const out: Character[] = [];
    for (const party of this.parties) {
      if (party.state !== "aboard") continue;
      party.state = "saved";
      out.push(...party.bodies);
    }
    for (const body of out) this.film.feel(body, "calm");
    this.ashore.step(out);
    seats.fill(null);
    this.boat.guests = 0;
    // whatever he has said: he did not fetch Kalu first
    if (this.turn === "first" && this.open) this.turn = "later";
    if (this.turn === "later") this.open = true;
    this.leads = "";
    const saved = this.parties.filter(({ state }) => state === "saved").map(({ id }) => id);
    this.kept = { left: this.left, turn: this.turn, saved };
    const left = this.parties.filter(({ state }) => state === "waiting").reduce((sum, { bodies }) => sum + bodies.length, 0);
    const landed = `${bangla(out.length)} জন নেমে স্কুলে যাচ্ছে`;
    this.note = { text: left > 0 ? `${landed}। এবার বাকি ${bangla(left)} জনকে আনো` : `${landed}। সবাই নিরাপদ!`, left: 6 };
    this.guide();
    this.show();
    yield* wait(0.3);
    screen.set({ black: false });
    if (this.greeted) return;
    this.greeted = true;
    this.speak(people.teacher, SAYS.inside);
  }

  /** Kalu hangs in the river, and Shanto has to decide. */
  private *hear(): Story {
    const { screen, film, hero, people, rowing, boat, storm, game, world } = this;
    const { kalu } = people;
    this.holdsCamera = true;
    screen.set({ part: "busy", shop: this.name, film: true, hint: null });
    world.tempest.directed = true;
    const { at } = storm.grip;
    const y = world.waterAt(at.x, at.z);
    // across the trunk; far behind him one sees the lantern of the boat
    film.shoot([at.x + 2.3, y + 1.05, at.z - 2.4], [at.x + 1.9, y + 1, at.z - 2], [at.x + 0.05, y + 0.62, at.z], 34, 6, NIGHT);
    film.feel(kalu, "worried");
    this.shines.at.set(at.x + 1.5, y + 1.7, at.z - 1.1);
    this.shines.strong = 4.5;
    yield* wait(0.25);
    world.tempest.lightning.strike(-0.6, 0.6);
    yield* film.say(kalu, SAYS.help);
    // his face in the light of the lantern
    const ahead = (along: number, across: number, high: number) => boat.root.localToWorld(new THREE.Vector3(across, high, along)).toArray();
    this.shines.strong = 0;
    film.feel(hero, "worried");
    film.shoot(ahead(-0.62, 0.62, 1.26), ahead(-0.68, 0.6, 1.25), ahead(-1.9, 0, 1.17), 34, 30, NIGHT);
    this.answered = null;
    screen.set({ part: "menu", answers: [SAYS.now, SAYS.later].map(({ text }) => ({ text, used: false })) });
    yield* until(() => this.answered !== null);
    screen.set({ part: "busy", answers: null });
    this.turn = TURNS[this.answered!];
    film.feel(hero, "calm");
    yield* film.say(hero, this.turn === "first" ? SAYS.now : SAYS.later);
    this.open = this.turn === "first";
    world.tempest.directed = false;
    film.end();
    for (const { bodies } of this.parties) for (const body of bodies) film.feel(body, "worried");
    this.holdsCamera = false;
    game.setLens(50);
    game.cameraBehindHero();
    screen.set({ part: "walk", shop: null, film: false });
    rowing.halt();
    this.talks = 0;
    this.guide();
  }

  /** It has gone wrong; he tries again. Whoever has reached the school stays there. */
  private *fail(failed: Failure): Story {
    const { screen, boat, film } = this;
    film.silence();
    screen.set({ part: "busy", shop: this.name, hint: null });
    if (failed === SUNK) {
      AudioManager.get().playEffect("splash.mp3", 0.6);
      for (let t = 0; t < 1.5; t += yield) boat.sinks = THREE.MathUtils.smoothstep(t, 0, 1.5);
    } else yield* wait(0.6);
    this.retry = false;
    const text = this.kept ? `${failed.text} ${SAFE}` : failed.text;
    screen.set({ part: "menu", failed: { ...failed, text }, rescue: null });
    yield* until(() => this.retry);
    screen.set({ part: "busy", failed: null, black: true });
    yield* wait(0.5);
  }

  private leaveBoat(): void {
    this.ashore.clear();
    useGuide.getState().setSigns(null);
    const { boat, hero, film, wood, storm } = this;
    film.end();
    boat.root.visible = wood.root.visible = storm.here = false;
    ENDS.forEach((_, i) => touchLeaves(2 + i, null, 0, 0));
    boat.solid = true;
    boat.lantern.burning = false;
    this.light.lantern.root.visible = this.light.lantern.burning = false;
    this.light.key.intensity = 0;
    this.world.tempest.lamp.value.w = 0;
    this.looksAt = null;
    this.landing.visible = false;
    for (const { marker, bodies } of this.parties) {
      marker.visible = false;
      for (const body of bodies) body.lying = false;
    }
    this.people.crew.show();
    hero.wake();
    hero.stand(0, null, false);
    hero.play("idle", 0);
  }

  /** The map shows whom he can reach next, and where they get out. */
  private guide(): void {
    const { x, z } = this.boat.root.position;
    const room = ROOM - this.aboard;
    const waiting = this.parties.filter((party) => this.wants(party) && (party.id === "kalu" || party.bodies.length <= room));
    const far = ({ at }: Rescuable) => Math.hypot(at[0] - x, at[1] - z);
    const first = waiting.find(({ id }) => id === "kalu" && this.turn === "first") ?? waiting.sort((a, b) => far(a) - far(b))[0];
    const signs = this.parties.filter((party) => this.wants(party)).map(({ name, at }) => ({ letter: this.letter, at, place: name }));
    if (this.lands) signs.push({ letter: "🏫", at: LANDING, place: BANK_NAME });
    useGuide.getState().setSigns(signs);
    const goal = first ? { name: first.name, at: first.at } : { name: BANK_NAME, at: LANDING };
    if (goal.name === this.leads) return;
    this.leads = goal.name;
    useGuide.getState().lead({ ...goal, icon: this.letter });
  }

  private show(): void {
    const { screen, parties, whole, note } = this;
    const aboard = this.aboard;
    const left = Math.max(0, Math.ceil(this.left));
    const saved = parties.filter(({ state }) => state === "saved").reduce((sum, { bodies }) => sum + bodies.length, 0);
    const old = screen.view.rescue;
    if (!old || old.left !== left || old.aboard !== aboard || old.saved !== saved || old.whole !== whole)
      screen.set({ rescue: { left, aboard, saved, whole } });
    screen.set({ hint: note?.text ?? (aboard > ROOM ? "নৌকা বেশি ভারী, আস্তে আর সাবধানে চালাও" : this.slowly() ?? explain("row", "W চেপে বৈঠা মারো, A আর D চেপে নৌকা ঘোরাও")) });
  }

  /** He is almost there, but too quick for anybody to get in or out. */
  private slowly(): string | null {
    const pace = Math.abs(this.rowing.speed);
    const free = ROOM - this.aboard;
    const near = this.parties.some((one) => this.wants(one) && (one.id === "kalu" || one.bodies.length <= free) && this.far(one.marker) < SLOW);
    return near && pace > STOPS.pace ? "W ছেড়ে দাও, নৌকা আস্তে হলে তারা উঠতে পারবে" : null;
  }

  // ---- every frame ----

  override update(dt: number, free: boolean): boolean {
    const runs = super.update(dt, free);
    if (!runs || !this.looksAt) return runs;
    this.float(dt);
    this.time += dt;
    for (const party of this.parties) this.signal(party.marker, this.wants(party), dt);
    this.signal(this.landing, this.lands, dt);
    return runs;
  }

  /** Whatever swims, swims. */
  private float(dt: number): void {
    const { boat, wood, storm, world } = this;
    const { flood } = world.tempest;
    const water = (x: number, z: number) => flood.heaves(x, z);
    wood.update(dt, water, (x, z) => world.depth(x, z) > 0.2 && Math.hypot(x - storm.grip.at.x, z - storm.grip.at.z) > CLEAR && this.game.world.depth(this.tmp.set(x, 0.3, z), 0.5) < 0.05);
    const { at } = storm.grip;
    storm.float(world.waterAt(at.x, at.z), this.time);
    boat.float(dt, water, (x, z) => world.ground(x, z));
    // leaves that hang over the water give way to those who sit in the boat
    ENDS.forEach((z, i) => touchLeaves(2 + i, boat.root.localToWorld(this.tmp.set(0, 1.35, z)), 0.7, dt));
    if (!this.looksAt) return;
    this.looksAt.set(0, 0, -1.1).applyMatrix4(boat.root.matrixWorld).setY(boat.root.position.y + 0.1);
  }

  private signal(marker: MissionMarker, on: boolean, dt: number): void {
    const { position } = marker.root;
    marker.visible = on;
    marker.hushed = this.holdsCamera;
    position.y = this.world.waterAt(position.x, position.z) + 0.08;
    marker.update(dt);
  }

  turnCamera(): void {
    // he looks round with the mouse
  }

  finish(dt: number): void {
    if (!this.running || !this.looksAt) return;
    const { rowing, seats, boat, film, light, people, time } = this;
    rowing.finish();
    seats.forEach((body, i) => {
      if (body) sitIn(boat, body, PLACES[i], -1, 0.1);
    });
    for (const party of this.parties) if (party.state === "waiting") this.waits(party);
    this.shineFrom(people.teacher);
    film.finish(dt);
    const { key, tempest } = light;
    const flicker = 1 + Math.sin(time * 9.7) * 0.04 + Math.sin(time * 17.3) * 0.03;
    const flame = boat.flame(this.tmp);
    tempest.lamp.value.set(flame.x, flame.y, flame.z, LAMP.glow * flicker);
    key.color.set(LAMP.color);
    key.intensity = LAMP.strong * flicker;
    // a little behind the lantern, so that the light also reaches faces and hands
    flame.set(0, 1.35, 1.1).applyMatrix4(boat.root.matrixWorld);
    if (this.shines.strong > 0) {
      flame.copy(this.shines.at);
      key.intensity = this.shines.strong * flicker;
    }
    key.parent!.worldToLocal(key.position.copy(flame));
  }

  /** They look for the boat and wave. */
  private waits({ id, bodies, spots, sit }: Party): void {
    const { hero, boat } = this;
    if (id === "kalu" || !sit) return this.hangs();
    const eyes = eyesOf(hero);
    bodies.forEach((body, i) => {
      sitOnRoof(body, spots[i], sit);
      if (body.resting || boat.root.position.distanceTo(body.root.position) > 45) return;
      body.pose.lookAt(eyes, spots[i][3], 0.8);
      if (i === 0) wave(body, this.time);
    });
  }

  /** Kalu has both arms over the tree, and the river pulls at him. */
  private hangs(): void {
    const { storm, world, people, time } = this;
    const { root, pose } = people.kalu;
    const { at, turned } = storm.grip;
    const water = world.waterAt(at.x, at.z);
    root.position.set(at.x, water - HANGS + Math.sin(time * 1.6) * 0.04, at.z);
    root.rotation.set(0.12, turned, Math.sin(time * 1.1) * 0.05, "YXZ");
    root.updateMatrixWorld(true);
    if (people.kalu.resting) return;
    const { ahead, right } = axes(turned);
    for (const [side, way] of [["Right", 1], ["Left", -1]] as const) {
      const wrist = at.clone().addScaledVector(ahead, 0.47).addScaledVector(right, way * 0.2).setY(water + 0.6);
      pose.reach(side, wrist, right.clone().multiplyScalar(way * 0.8).setY(-0.4).normalize(), 1);
      pose.aimHand(side, { fingers: ahead.clone().setY(-0.55).normalize(), palm: ahead.clone().multiplyScalar(-0.55).setY(-1).normalize() }, 1);
      pose.curlFingers(side, 0.5, 1);
    }
  }

  /** The teacher holds his lantern high: one sees it from far away. */
  private shineFrom(teacher: Character): void {
    const [x, z, turned] = TEACHER_AT;
    const { lantern } = this.light;
    teacher.root.position.set(x, this.hero.ground(x, z), z);
    teacher.root.rotation.set(0, turned, 0);
    teacher.root.updateMatrixWorld(true);
    lantern.root.visible = lantern.burning = true;
    lantern.hang(carryBefore(teacher, 1), turned);
  }

  override dispose(): void {
    super.dispose();
    useGuide.getState().setSigns(null);
    this.landing.dispose();
    for (const { marker } of this.parties) marker.dispose();
  }
}

/** He waves with his whole arm above his head. */
function wave(who: Character, time: number): void {
  const { pose, root, height } = who;
  const { ahead, right } = axes(root.rotation.y);
  const swing = Math.sin(time * 5.2) * 0.17;
  const wrist = pose
    .worldPosition("Head", new THREE.Vector3())
    .addScaledVector(right, height * 0.13 + swing)
    .addScaledVector(ahead, 0.08);
  wrist.y += height * 0.19;
  pose.reach("Right", wrist, right.clone().setY(-0.1).normalize(), 1);
  const up = right.clone().multiplyScalar(swing * 1.6).setY(1).normalize();
  pose.aimHand("Right", { fingers: up, palm: ahead }, 1);
  pose.curlFingers("Right", 0.05, 1);
}
