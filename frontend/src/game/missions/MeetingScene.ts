import * as THREE from "three";
import { AudioManager } from "../../audio/AudioManager";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import { LANTERN_HIGH, type Lantern } from "../../world/props/Lantern";
import { CHAIRS, type MeetingGround, ON_TABLE, WIRE_END } from "../../world/props/MeetingGround";
import type { Pliers } from "../../world/props/Pliers";
import type { Point } from "../../world/valopur/plan";
import type { Cycling } from "../Cycling";
import type { Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { PROMISES, useMissions } from "../missionStore";
import { wayTo } from "../steer";
import { type Story, until, wait } from "../story";
import { NORTH, SOUTH } from "../villagers";
import { Audience } from "./Audience";
import type { Filming } from "./Filming";
import { Action } from "./FilmScene";
import type { MeetingCrew } from "./MeetingCrew";
import { TalkScene } from "./TalkScene";
import { axes, eyesOf } from "./body";
import { carryBefore, greet } from "./gestures";
import { SAYS } from "./meetingLines";

/** Who speaks stands here, behind the microphone. */
const SPEAKER: Point = [-4, -65.22];
/** Shanto waits beside it, and later stands before it, close to the people. */
const ASIDE: Point = [-2.3, -65.9];
const NEAR: Point = [-4.1, -63.75];
/** Three of the five stand up with a lantern in front of the first bench. */
const RAHIM: Point = [-7.3, -62.45];
const TEAMAN: Point = [-6.05, -62.55];
const MAJHI: Point = [-1.55, -62.5];
const MITU: Point = [0.75, -62.9];
/** The man who wants to go home, behind the benches. */
const VILLAGER: Point = [-4.3, -56.1];
const KALU: Point = [3.05, -54.25];
const GRANNY: Point = [-3.35, -62.72];

/** The colour of a face in the dark. */
const MOON = "#9db8ff";

/** Everything that only this film uses. */
export interface MeetingThings {
  ground: MeetingGround;
  lanterns: Lantern[];
  pliers: Pliers;
  /** A light that a film may put beside a face. */
  key: THREE.PointLight;
}

/** The people of the film. */
export interface MeetingCast {
  headman: Character;
  teacher: Character;
  rahim: Character;
  teaman: Character;
  majhi: Character;
  mitu: Character;
  kalu: Character;
  crew: MeetingCrew;
}

/**
 * Mission চ, third step: the first meeting. Kalu cuts the wire of the lamps, but those whom Shanto
 * has helped light their lanterns. He gives his first promise, and an old woman asks about her rice.
 */
export class MeetingScene extends TalkScene {
  readonly name = "meeting";
  override readonly ridesIn = true;
  private readonly people: MeetingCast;
  private readonly things: MeetingThings;
  private readonly cycling: Cycling;
  private readonly filming: Filming;
  private readonly audience: Audience;
  /** Night falls, and everybody who is not at the meeting goes home. */
  private readonly nightFalls: () => Promise<void>;
  private readonly salam = new Action();
  private readonly cuts = new Action();
  /** Who holds which lantern, and how high. */
  private readonly holders = new Map<Character, { lantern: Lantern; raised: Action }>();
  private murmur = 0;
  /** The light beside a face: its strength, and where the lamp is that gives it. */
  private keyStrength = 0;
  private answered: number | null = null;
  private time = 0;

  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    mark: THREE.Vector3,
    letter: string,
    folk: Townsfolk,
    cycling: Cycling,
    cast: MeetingCast,
    things: MeetingThings,
    filming: Filming,
    nightFalls: () => Promise<void>,
  ) {
    const { headman, teacher, rahim, teaman, majhi, mitu, kalu, crew } = cast;
    super(game, hero, screen, mark, letter, folk, [
      ...[headman, teacher, rahim, teaman, majhi, mitu, kalu].map((body) => ({ body, seated: false })),
      ...[crew.granny, crew.villager].map((body) => ({ body, seated: false, stranger: true })),
    ]);
    this.people = cast;
    this.things = things;
    this.cycling = cycling;
    this.filming = filming;
    this.nightFalls = nightFalls;
    this.audience = new Audience(folk, things.ground);
    this.stage.at.set(-4, 0, -61);
    this.stage.room = 11;
    this.marker.reach = 1.9;
    this.axis.set(0.35, 0, 1).normalize();
  }

  hint(at: THREE.Vector3): string | null {
    const near = this.tmp.subVectors(at, this.marker.root.position).length() < 12;
    return near && this.marker.shown ? "সভার সব তৈরি। শুরু করতে লাল চিহ্নের কাছে যাও" : null;
  }

  override answer(i: number): void {
    if (this.screen.view.part === "menu") this.answered = i;
  }

  protected override halt(): void {
    if (this.cycling.busy) this.cycling.halt();
    else super.halt();
  }

  protected override settle(): void {
    this.cycling.parkAt(13.6, -54.4, 2.2);
  }

  protected *visit(): Story {
    // usually they have been here for a long time
    void this.people.crew.load();
    yield* until(() => this.people.crew.loaded);
    yield* this.open();
    yield* this.pass("সন্ধ্যা ৬টা", () => this.nightFalls());
    this.prepare();
    yield* this.opening();
    yield* this.darkness();
    yield* this.lanterns();
    yield* this.promise();
    yield* this.rice();
    yield* this.close([10.6, -56], 1.2);
  }

  // ---- the parts of the film ----

  /** Behind the black picture everybody takes his place. */
  private prepare(): void {
    const { hero, things, audience, filming } = this;
    const { headman, teacher, rahim, teaman, majhi, mitu, crew } = this.people;
    const { ground, lanterns } = things;
    crew.show(true);
    audience.gather();
    audience.target = new THREE.Vector3(SPEAKER[0], 1.55, SPEAKER[1]);
    ground.repair();
    ground.light(1, 0);
    lanterns.forEach((lantern) => {
      lantern.burning = false;
      lantern.root.visible = false;
    });
    // one lantern stands ready on the table
    const table = this.on(ON_TABLE);
    table.y += 0.77 + LANTERN_HIGH;
    lanterns[3].hang(table, 0.4);
    lanterns[3].root.visible = true;

    this.stands(headman);
    headman.play("idle", 0);
    this.put(headman, SPEAKER, SOUTH);
    this.put(hero, ASIDE, SOUTH - 0.3);
    this.look(hero, headman);
    this.fold(hero);
    this.sit(teacher, CHAIRS[0], SOUTH);
    this.look(teacher, headman);
    for (const [who, seat] of [[rahim, 0], [teaman, 1], [majhi, 2], [crew.granny, 3]] as const) {
      this.sit(who, ground.seat(0, seat), NORTH);
      this.look(who, headman);
    }
    this.put(crew.villager, VILLAGER, NORTH);
    this.look(crew.villager, headman);
    this.fold(crew.villager);
    this.put(mitu, MITU, -2.1);
    this.look(mitu, headman);
    filming.carried = true;
    filming.target = headman;
    filming.atOnce();
    this.feel("happy", headman, teacher, rahim, teaman, mitu);
    this.feel("calm", hero, majhi, crew.villager, crew.granny);
  }

  private *opening(): Story {
    const { hero, screen, film, audience, filming } = this;
    const { headman, teacher, rahim, teaman, majhi, mitu, crew } = this.people;
    this.murmur = 0.55;
    // the whole meeting from behind
    film.shoot([-9.2, 3.0, -51.6], [-7.6, 2.7, -53.0], [-3.9, 1.3, -64], 46, 6);
    yield* wait(0.2);
    screen.set({ black: false });
    yield* wait(2.4);
    this.murmur = 0.12;
    film.shoot([-3.1, 1.72, -63.1], [-3.2, 1.7, -63.25], [-4.0, 1.5, -65.2], 32, 6);
    yield* wait(0.3);
    film.speak(headman, SAYS.open);
    yield* wait(2.6);
    // faces on the first bench
    film.shoot([-3.9, 1.75, -63.9], [-4.3, 1.7, -63.7], [-6.4, 1.0, -61.1], 40, 5);
    yield* wait(SAYS.open.length - 2.4);
    film.silence();
    this.applause();
    this.feel("happy", hero);
    yield* wait(1.5);

    // Shanto comes to the microphone
    audience.claps.on = false;
    this.sit(headman, CHAIRS[1], SOUTH);
    this.unfold(hero);
    this.put(hero, ASIDE, -1.6);
    this.send(hero, SPEAKER);
    for (const who of [headman, teacher, rahim, teaman, majhi, mitu, crew.granny, crew.villager]) this.look(who, hero);
    filming.target = hero;
    film.shoot([-0.9, 1.75, -62.6], [-1.3, 1.72, -62.8], [-4.2, 1.35, -65.6], 40, 5);
    yield* until(() => !this.walks(hero));
    this.face(hero, new THREE.Vector3(-4, 1.2, -58));
    yield* wait(0.6);
    this.salam.on = true;
    film.shoot([-4.75, 1.66, -63.35], [-4.7, 1.66, -63.5], [-3.98, 1.6, -65.2], 27, 8);
    yield* wait(0.3);
    film.speak(hero, SAYS.greet);
    yield* wait(1.7);
    this.salam.on = false;
    yield* wait(1.1);
    // over his shoulder: so many have come
    film.shoot([-2.9, 2.15, -67.0], [-3.1, 2.1, -66.8], [-4.6, 0.95, -58.5], 48, 5);
    yield* wait(SAYS.greet.length - 2.6);
    film.silence();
    yield* wait(0.3);
  }

  /** In the dark corner behind the benches somebody cuts the wire. */
  private *darkness(): Story {
    const { hero, film, audience, things, filming } = this;
    const { kalu, crew, mitu } = this.people;
    const { ground, pliers } = things;
    this.put(kalu, KALU, -2.2);
    this.look(kalu, hero);
    this.feel("angry", kalu);
    // his face, with the dark yard behind him
    this.lightFace(kalu, 1, 0.9, MOON);
    film.shoot([1.75, 1.6, -54.75], [1.8, 1.6, -54.65], [3.05, 1.5, -54.2], 33, 6, 1.2);
    pliers.root.visible = true;
    yield* wait(0.35);
    yield* film.say(kalu, SAYS.snip);
    this.look(kalu, new THREE.Vector3(...WIRE_END));
    this.cuts.on = true;
    this.keyStrength = 0;
    film.shoot([3.55, 1.55, -55.35], [3.45, 1.52, -55.25], [2.72, 1.32, -54.52], 30, 3, 1.4);
    yield* wait(0.95);
    AudioManager.get().playEffect("cut.mp3", 0.9);
    // a blue spark, and the bulbs go out
    ground.cut();
    this.lightAt(new THREE.Vector3(WIRE_END[0], WIRE_END[1] + 0.05, WIRE_END[2] - 0.12), 9, "#a9c8ff");
    yield* wait(0.07);
    this.keyStrength = 2;
    yield* wait(0.05);
    this.keyStrength = 11;
    yield* wait(0.06);
    this.keyStrength = 0;
    yield* wait(0.5);

    this.murmur = 1;
    audience.restless = true;
    this.feel("surprised", hero, crew.villager, mitu);
    this.cuts.on = false;
    pliers.root.visible = false;
    film.shoot([-9.4, 3.1, -51.9], [-9.1, 3.0, -52.3], [-3.9, 1.2, -63], 46, 5, 1.5);
    yield* wait(1.9);
    filming.target = null;
    const gate = new THREE.Vector3(-1, 1.4, -52);
    this.face(crew.villager, gate);
    this.unfold(crew.villager);
    this.feel("worried", crew.villager);
    this.lightFace(crew.villager, 1, 2.6, MOON, wayTo(crew.villager.root.position, gate));
    film.shoot([-2.75, 1.68, -53.75], [-2.85, 1.67, -53.85], [-4.3, 1.5, -56.1], 27, 5, 1.5);
    yield* wait(0.45);
    yield* film.say(crew.villager, SAYS.dark);
    // Shanto does not know what to do
    this.feel("worried", hero);
    this.look(hero, new THREE.Vector3(-1, 1.3, -57));
    this.lightFace(hero, 1, 1.1, MOON);
    film.shoot([-4.8, 1.66, -63.5], [-4.72, 1.66, -63.6], [-3.98, 1.62, -65.2], 27, 4, 1.5);
    yield* wait(1.7);
  }

  /** One after the other they stand up for him. */
  private *lanterns(): Story {
    const { hero, film, things, audience } = this;
    const { rahim, teaman, majhi, teacher, crew } = this.people;
    const { lanterns, ground } = things;
    const crowd = new THREE.Vector3(-4, 1.1, -58);
    this.murmur = 0.7;

    // the first light
    this.rise(rahim, RAHIM, crowd, lanterns[0]);
    this.keyStrength = 0;
    this.feel("worried", rahim);
    this.look(crew.villager, rahim);
    film.shoot([-6.1, 1.6, -60.65], [-6.2, 1.58, -60.8], [-7.35, 1.35, -62.4], 34, 6, 1.25);
    yield* wait(0.7);
    lanterns[0].burning = true;
    this.lightFace(rahim, 1, 0.45);
    ground.light(0, 0.55);
    yield* wait(0.55);
    this.murmur = 0.35;
    audience.restless = false;
    audience.target = eyesOf(rahim);
    yield* film.say(rahim, SAYS.stay);
    this.look(rahim, hero);

    this.rise(teaman, TEAMAN, crowd, lanterns[1]);
    lanterns[1].burning = true;
    this.lightFace(teaman, 1, 1.25);
    this.feel("calm", teaman);
    ground.light(0, 0.75);
    film.shoot([-4.95, 1.6, -60.8], [-5.05, 1.58, -60.9], [-6.1, 1.4, -62.5], 33, 7, 1.15);
    yield* wait(0.45);
    film.speak(teaman, SAYS.lamp);
    yield* wait(2.4);
    this.look(teaman, hero);
    this.feel("happy", teaman);
    yield* wait(SAYS.lamp.length - 2.3);
    film.silence();

    this.rise(majhi, MAJHI, crowd, lanterns[2]);
    lanterns[2].burning = true;
    this.lightFace(majhi, 1, 1.35);
    this.murmur = 0.15;
    this.feel("happy", majhi);
    film.shoot([-2.65, 1.6, -60.8], [-2.55, 1.58, -60.95], [-1.6, 1.4, -62.45], 33, 4, 1.15);
    yield* wait(0.4);
    yield* film.say(majhi, SAYS.too);

    // the teacher lights the one on the table; now everybody can see Shanto
    lanterns[3].burning = true;
    ground.light(0, 1);
    this.put(hero, NEAR, SOUTH);
    this.face(hero, crowd);
    this.feel("happy", hero);
    for (const who of [rahim, teaman, majhi, crew.granny, crew.villager, teacher]) this.look(who, hero);
    this.filming.target = hero;
    this.face(crew.villager, hero);
    this.fold(crew.villager);
    audience.target = new THREE.Vector3(NEAR[0], 1.6, NEAR[1]);
    this.keyStrength = 0;
    film.shoot([-3.2, 2.7, -53.4], [-3.6, 2.45, -54.6], [-4.1, 1.25, -63.4], 42, 6, 1.2);
    yield* wait(1.9);
    this.lightFace(hero, 1, 1.4);
    film.shoot([-3.15, 1.7, -61.9], [-3.25, 1.68, -62.05], [-4.1, 1.55, -63.75], 28, 8, 1.1);
    yield* wait(0.3);
    film.speak(hero, SAYS.courage);
    yield* wait(3.1);
    // somebody in the dark does not like it
    this.keyStrength = 0;
    yield* wait(SAYS.courage.length - 2.95);
    film.silence();
    this.applause();
    yield* this.leaves();
  }

  /** Kalu has seen enough. */
  private *leaves(): Story {
    const { film, audience } = this;
    const { kalu } = this.people;
    this.put(kalu, [3.6, -53.7], -2.3);
    this.look(kalu, new THREE.Vector3(NEAR[0], 1.5, NEAR[1]));
    this.lightFace(kalu, -1, 1.3, MOON);
    film.shoot([1.75, 1.68, -54.1], [1.85, 1.67, -54.05], [3.6, 1.5, -53.65], 31, 4, 1.3);
    yield* wait(1.3);
    this.look(kalu, null);
    this.send(kalu, [8.6, -49.6]);
    yield* wait(1.5);
    this.keyStrength = 0;
    audience.claps.on = false;
    this.put(kalu, [-3, -96], 0);
  }

  /** What does he do first? The player decides, and the game remembers it. */
  private *promise(): Story {
    const { hero, film, screen } = this;
    const { teacher, headman } = this.people;
    const close = (seconds: number) => {
      this.lightFace(hero, 1, 1.4);
      film.shoot([-3.2, 1.7, -61.95], [-3.3, 1.68, -62.1], [-4.1, 1.55, -63.75], 28, seconds, 1.1);
    };
    this.murmur = 0;
    this.feel("calm", hero);
    close(9);
    yield* wait(0.2);
    yield* film.say(hero, SAYS.first);
    this.answered = null;
    screen.set({ part: "menu", answers: PROMISES.map((one) => ({ text: SAYS[one].text, used: false })) });
    yield* until(() => this.answered !== null);
    screen.set({ part: "busy", answers: null });
    const promised = PROMISES[this.answered!];
    useMissions.getState().promiseTo(promised);
    this.feel("happy", hero);
    close(6);
    yield* wait(0.2);
    yield* film.say(hero, SAYS[promised]);
    this.applause();
    film.shoot([-4.5, 2.2, -66.4], [-4.45, 2.15, -66.2], [-4.3, 0.95, -58], 50, 4, 1.2);
    yield* wait(1.9);

    this.audience.claps.on = false;
    this.keyStrength = 0;
    this.put(teacher, [-6.35, -64.55], 1.2);
    this.stands(teacher);
    teacher.play("idle", 0);
    this.face(teacher, hero);
    this.feel("happy", teacher, headman);
    this.lightFace(teacher, -1, 1);
    film.shoot([-4.75, 1.66, -63.35], [-4.85, 1.65, -63.45], [-6.33, 1.5, -64.55], 30, 6, 1.15);
    yield* wait(0.4);
    yield* film.say(teacher, SAYS.keep);
  }

  /** An old woman stays when the others go: here the next mission begins. */
  private *rice(): Story {
    const { hero, film, audience } = this;
    const { granny } = this.people.crew;
    this.put(granny, [-2.75, -61.95], NORTH);
    this.stands(granny);
    granny.play("idle", 0);
    this.send(granny, GRANNY);
    this.look(granny, hero);
    this.feel("sad", granny);
    this.feel("calm", hero);
    audience.target = eyesOf(granny);
    this.look(hero, granny);
    this.lightAt(new THREE.Vector3(-5.4, 1.9, -62.6), 1.5);
    film.shoot([-6.4, 1.75, -61.9], [-6.2, 1.7, -62.05], [-3.6, 1.2, -63.2], 34, 5, 1.15);
    yield* until(() => !this.walks(granny));
    this.face(granny, hero);
    this.face(hero, granny);
    this.fold(granny);
    yield* wait(0.4);
    this.lightFace(granny, 1, 2.6, undefined, wayTo(granny.root.position, hero.root.position));
    this.portrait(granny, hero, 10, 28);
    yield* wait(0.3);
    film.speak(granny, SAYS.granny);
    yield* wait(3.9);
    this.feel("worried", hero);
    this.lightFace(hero, 1, 1.4);
    this.portrait(hero, granny, 5, 28);
    yield* wait(SAYS.granny.length - 3.75);
    film.silence();
    this.feel("angry", hero);
    yield* wait(0.5);
    film.speak(hero, SAYS.find);
    yield* wait(2.9);
    this.feel("calm", hero);
    this.pair(hero, granny, 2.6, 34, 5);
    yield* wait(SAYS.find.length - 2.6);
    film.silence();
    yield* wait(0.8);
  }

  // ---- small things ----

  /** He sits on a chair or a bench, and the film leaves his body alone. */
  private sit(who: Character, at: Point, turned: number): void {
    this.put(who, at, turned);
    who.play("sit", 0);
    this.lies(who);
  }

  /** Behind a cut he has stood up, with a lantern in his hand. */
  private rise(who: Character, at: Point, to: THREE.Vector3, lantern: Lantern): void {
    this.put(who, at, SOUTH);
    this.stands(who);
    who.play("idle", 0);
    this.face(who, to);
    const raised = new Action();
    raised.on = true;
    raised.far = 0.6;
    this.holders.set(who, { lantern, raised });
    lantern.root.visible = true;
  }

  /** Light on his face, from his right (1) or his left (-1). turned = where he will look when he has turned. */
  private lightFace(
    who: Character,
    side: 1 | -1,
    strength: number,
    color?: string,
    turned = who.root.rotation.y,
  ): void {
    const { ahead, right } = axes(turned);
    const at = eyesOf(who).addScaledVector(ahead, 1.05).addScaledVector(right, side * 0.6);
    at.y += 0.12;
    this.lightAt(at, strength, color);
  }

  /** A warm light beside a face; the lanterns are too small for the eye of a camera. */
  private lightAt(at: THREE.Vector3, strength: number, color = "#ffc089"): void {
    const { key } = this.things;
    key.color.set(color);
    key.parent!.worldToLocal(key.position.copy(at));
    this.keyStrength = strength;
  }

  private applause(): void {
    this.audience.claps.on = true;
    AudioManager.get().playEffect("clap.mp3", 0.75);
  }

  protected override tidy(): void {
    const { things, audience, filming } = this;
    const { mitu, headman, teacher, crew } = this.people;
    for (const action of [this.salam, this.cuts]) action.stop();
    this.murmur = this.keyStrength = 0;
    this.things.key.intensity = 0;
    AudioManager.get().playNearby("murmur.mp3", 0);
    this.holders.clear();
    for (const lantern of things.lanterns) {
      lantern.burning = false;
      lantern.root.visible = false;
    }
    things.pliers.root.visible = false;
    things.ground.light(0, 0);
    filming.carried = false;
    for (const who of [mitu, headman, teacher]) this.stands(who);
    audience.dismiss();
    crew.show(false);
    // now everybody is at home, and goes to bed
    this.folk.setNight(false);
    this.folk.setNight(true);
  }

  protected override hands(dt: number): void {
    const { hero, things, cuts, people } = this;
    this.time += dt;
    greet(hero, this.salam.update(dt, 5));
    const { pliers, key } = things;
    if (pliers.root.visible) this.holdPliers(people.kalu, cuts.update(dt, 5));
    for (const [who, { lantern, raised }] of this.holders) {
      const at = carryBefore(who, raised.update(dt, 3));
      lantern.hang(at, who.root.rotation.y);
      lantern.root.rotation.z = Math.sin(this.time * 2.1 + at.x) * 0.03;
    }
    this.audience.finish(dt);
    // flames are never quite still
    const flicker = 1 + Math.sin(this.time * 9.7) * 0.04 + Math.sin(this.time * 17.3) * 0.03;
    key.intensity = this.keyStrength * flicker;
    AudioManager.get().playNearby("murmur.mp3", this.murmur);
  }

  /** Kalu takes the wire between the jaws of his pliers. */
  private holdPliers(who: Character, weight: number): void {
    const { pose, root } = who;
    const { ahead, right } = axes(root.rotation.y);
    const wire = new THREE.Vector3(...WIRE_END);
    wire.y += who.ground(wire.x, wire.z);
    const shoulder = pose.worldPosition("RightArm", new THREE.Vector3());
    const low = shoulder.clone().addScaledVector(right, 0.1).addScaledVector(ahead, 0.22);
    low.y -= 0.36;
    const way = wire.clone().sub(shoulder).setY(0).normalize();
    const high = wire.clone().addScaledVector(way, -0.2);
    const wrist = low.lerp(high, weight);
    pose.reach("Right", wrist, right.clone().multiplyScalar(0.7).setY(-0.7).normalize(), 1);
    pose.aimHand("Right", { fingers: way.clone().addScaledVector(right, -0.25).normalize(), palm: new THREE.Vector3(0, -1, 0).addScaledVector(right, -0.5).normalize() }, 1);
    pose.curlFingers("Right", 0.75, 1);
    root.updateMatrixWorld(true);
    const { pliers } = this.things;
    pose.worldPosition("RightHandMiddle1", pliers.root.position).addScaledVector(way, 0.02);
    pliers.root.position.y -= 0.025;
    pliers.root.rotation.set(0, Math.atan2(way.x, way.z), 0);
    this.look(who, weight > 0.3 ? wire : this.hero);
  }
}
