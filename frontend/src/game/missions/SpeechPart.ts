import * as THREE from "three";
import { AudioManager } from "../../audio/AudioManager";
import type { Hurt } from "../../world/props/Blood";
import { CHAIRS } from "../../world/props/MeetingGround";
import { SpeechStage } from "../../world/props/SpeechStage";
import { useHero } from "../heroStore";
import type { Point } from "../../world/valopur/plan";
import { type Story, untilOr, wait } from "../story";
import { NORTH, SOUTH, WEST } from "../villagers";
import { Audience } from "./Audience";
import { KaluPart } from "./KaluPart";
import { LIES, SPEAKER } from "./end";
import { SAYS } from "./endLines";
import { shocked } from "./seize";

/** Far away in the south somebody has a rifle. */
const FAR: [x: number, y: number, z: number] = [-9.5, 4.6, -24];
/** Whoever is on the stage stands so much higher. */
const UP = SpeechStage.high;
/** He comes from the side of the school, and goes up the steps. */
const COMES: Point[] = [[1.6, -65.6], [-1.6, -65.5], SPEAKER];
/** On the first bench. */
const SEATS = { rahim: 0, majhi: 2, granny: 3 };
const HEART: Hurt = { bone: "Spine2", ahead: 0.125, up: 0.045, right: -0.05, stain: 0.135, runs: 1.9 };

/** The last film, sixth part: the speech of Shanto, and the shot. */
export abstract class SpeechPart extends KaluPart {
  private listeners: Audience | null = null;

  protected get audience(): Audience {
    this.listeners ??= new Audience(this.folk, this.world.meeting);
    return this.listeners;
  }

  protected *speech(): Story {
    const { hero, people, film, screen, audience } = this;
    yield* this.pass("চল্লিশ দিন পর, রাজুর স্মরণে গ্রামের সভা", () => this.gathers());
    this.loud.crowd = 0.35;
    film.shoot([-9.4, 3.1, -51.4], [-8.2, 2.85, -52.6], [-3.9, 1.6, -64], 46, 5);
    yield* wait(0.3);
    screen.set({ black: false });
    yield* wait(1.9);
    // the village claps while he goes up to the stage
    audience.claps.on = true;
    AudioManager.get().playEffect("clap.mp3", 0.6);
    this.goes(hero, COMES.slice(1), 1.45);
    film.shoot([1.0, 1.5, -61.9], [0.4, 1.6, -61.8], [-1.7, 1.45, -65.5], 42, 5);
    yield* untilOr(() => this.arrived(hero), 6);
    audience.claps.on = false;
    this.face(hero, new THREE.Vector3(SPEAKER[0], 1.2, -58));
    yield* wait(0.5);
    this.loud.crowd = 0.05;
    this.atMicrophone(SAYS.absent.length + 1);
    yield* wait(0.4);
    yield* film.say(hero, SAYS.absent);
    // on the chair beside the teacher stands only his picture
    const [x, z] = CHAIRS[1];
    this.look(people.teacher, this.on([x, z]).add({ x: 0, y: 0.8, z: 0 }));
    film.shoot([x + 0.95, UP + 1.45, z + 2.3], [x + 0.75, UP + 1.35, z + 1.9], [x - 0.3, UP + 0.8, z], 36, 4);
    yield* wait(2.6);
    this.look(people.teacher, hero);
    // he knows what it may cost, and says it all the same
    this.feel("angry", hero);
    this.atMicrophone(SAYS.names.length + 1);
    yield* wait(0.35);
    yield* film.say(hero, SAYS.names);
    this.feel("surprised", people.rahim, people.majhi, people.teacher, this.crew.granny);
    this.loud.crowd = 0.45;
    film.shoot([-4.7, 1.5, -63.3], [-4.5, 1.46, -63.1], [-2.2, 0.98, -61.0], 40, 3);
    yield* wait(1.9);
    this.loud.crowd = 0.1;
    film.shoot([-5.3, UP + 1.55, -62.9], [-5.15, UP + 1.55, -63.05], [-4.0, UP + 1.45, -65.2], 34, SAYS.proof.length + 1);
    yield* wait(0.3);
    yield* film.say(hero, SAYS.proof);
    this.feel("calm", hero);
    this.atMicrophone(SAYS.leader.length + 1);
    yield* wait(0.3);
    yield* film.say(hero, SAYS.leader);
    audience.claps.on = true;
    AudioManager.get().playEffect("clap.mp3", 0.75);
    this.feel("happy", people.rahim, people.majhi, people.teacher, this.crew.granny);
    film.shoot([-2.5, UP + 1.78, -67.0], [-2.7, UP + 1.76, -66.8], [-4.6, 0.95, -58.5], 48, 3);
    yield* wait(2.6);
    audience.claps.on = false;
    yield* this.shot();
  }

  /** Behind the black picture everybody takes his place. */
  private gathers(): void {
    const { hero, people, crew, audience, world, folk, things } = this;
    const { teacher, rahim, majhi } = people;
    this.hour("day");
    folk.takeField(true);
    world.meeting.here = world.meeting.raised = true;
    // on this day he wears white
    void things.clothes.show({ ...useHero.getState().wears, top: "white" });
    crew.show(crew.granny);
    audience.gather();
    audience.target = new THREE.Vector3(SPEAKER[0], UP + 1.55, SPEAKER[1]);
    this.sit(teacher, CHAIRS[0], SOUTH);
    for (const [who, seat] of [[rahim, SEATS.rahim], [majhi, SEATS.majhi], [crew.granny, SEATS.granny]] as const)
      this.sit(who, world.meeting.seat(0, seat), NORTH);
    const { raju } = things.portraits;
    raju.position.copy(this.on(CHAIRS[1])).add({ x: 0, y: 0.465, z: -0.1 });
    raju.rotation.x = -0.2;
    raju.visible = true;
    this.put(hero, COMES[0], WEST);
    for (const who of [teacher, rahim, majhi, crew.granny]) this.look(who, hero);
    this.feel("sad", hero);
    this.feel("calm", teacher, rahim, majhi, crew.granny);
  }

  /** The face of the one who speaks. */
  private atMicrophone(seconds: number): void {
    this.film.shoot([-3.1, UP + 1.6, -63.1], [-3.2, UP + 1.6, -63.25], [-4.0, UP + 1.5, -65.2], 32, seconds);
  }

  /** His last sentence, seen from far away. */
  private *shot(): Story {
    const { hero, film, people, crew, audience, things } = this;
    const { teacher, rahim, majhi } = people;
    const { blood } = things;
    const [x, y, z] = FAR;
    const wound = this.hurt(hero, HEART);
    film.shoot(FAR, [x + 0.05, y - 0.03, z], [-4, UP + 1.3, -65.2], 4.6, 6);
    yield* wait(0.9);
    yield* film.say(hero, SAYS.goOn);
    yield* wait(0.5);
    // beside him, so that one sees where it hits him
    film.shoot([-2.35, UP + 1.6, -63.7], [-2.5, UP + 1.55, -63.85], [-4.05, UP + 1.25, -65.3], 38, 4);
    yield* wait(0.35);
    this.sound("shot.mp3", 1);
    blood.burst(wound, new THREE.Vector3(0.1, 0.1, 1), 120, 2.1);
    blood.burst(wound, new THREE.Vector3(-0.15, 0, -1), 60, 2.4);
    wound.flow = 130;
    wound.push = 0.85;
    this.feel("surprised", hero, teacher, rahim, majhi, crew.granny);
    this.look(hero, null);
    for (let t = 0; t < 0.4; ) {
      const dt = yield;
      t += dt;
      wound.soak(dt, 1.5);
    }
    this.feel("fading", hero);
    this.perform(hero, "death_backward", 60);
    audience.restless = audience.shock.on = true;
    this.loud.crowd = 0.9;
    yield* this.bleeds(wound, 1.6);
    film.shoot([0.6, UP + 1.75, -61.3], [0.4, UP + 1.7, -61.6], [-3.9, UP + 0.7, -65.6], 40, 4);
    // the old teacher runs to him
    this.stands(teacher);
    teacher.play("idle", 0.2);
    this.feel("sad", teacher);
    this.look(teacher, hero);
    this.send(teacher, [LIES[0] - 0.95, LIES[1] + 0.75], 1.3);
    yield* this.bleeds(wound, 2.7);
    // on the first bench nobody can believe it
    film.shoot([-4.5, 1.45, -63.2], [-4.3, 1.42, -63.0], [-2.0, 0.95, -61.0], 40, 4);
    yield* this.bleeds(wound, 2.6);
    film.shoot([-2.5, UP + 1.5, -63.7], [-2.65, UP + 1.4, -63.9], [-4.6, UP + 0.85, -65.6], 42, 4);
    film.speak(teacher, SAYS.cry);
    yield* this.bleeds(wound, SAYS.cry.length);
    film.silence();
    yield* this.black(0.6);
  }

  /** Behind the black picture: the day is over. */
  protected override tidy(): void {
    this.audience.dismiss();
    this.world.meeting.raised = false;
    void this.things.clothes.show(useHero.getState().wears);
    super.tidy();
  }

  protected override hands(dt: number): void {
    super.hands(dt);
    this.audience.finish(dt);
    const { granny } = this.crew;
    if (this.audience.shock.on && !granny.resting) shocked(granny, this.audience.shock.far, true);
  }
}
