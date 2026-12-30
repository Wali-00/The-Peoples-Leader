import * as THREE from "three";
import { AudioManager } from "../../audio/AudioManager";
import { CHAIRS } from "../../world/props/MeetingGround";
import type { Point } from "../../world/valopur/plan";
import { type Story, wait } from "../story";
import { EAST, NORTH, SOUTH, WEST } from "../villagers";
import { Audience } from "./Audience";
import { BetrayalPart } from "./BetrayalPart";
import type { Filming } from "./Filming";
import { axes, eyesOf } from "./body";
import { SAYS } from "./endLines";

/** Behind the microphone; there he falls, too. */
const SPEAKER: Point = [-4, -65.22];
const LIES: Point = [-4, -66.0];
const FILMS: Point = [0.75, -62.9];
/** On his right side; his left arm lies far out. */
const KNEELS: Point = [-4.7, -66.5];
/** Far away in the south somebody has a rifle. */
const FAR: [x: number, y: number, z: number] = [-9.5, 4.6, -24];
/** On the first bench. */
const SEATS = { rahim: 0, majhi: 2, granny: 3 };

/** The last film, second part: the speech of Shanto. */
export abstract class SpeechPart extends BetrayalPart {
  protected abstract readonly filming: Filming;
  private listeners: Audience | null = null;
  protected murmur = 0;

  protected get audience(): Audience {
    this.listeners ??= new Audience(this.folk, this.world.meeting);
    return this.listeners;
  }

  protected *speech(): Story {
    const { hero, people, film, screen, audience } = this;
    const { mitu } = people;
    yield* this.pass("একই সময়ে, স্কুলের মাঠে", () => this.gathers());
    this.murmur = 0.35;
    film.shoot([-9.4, 3.1, -51.4], [-8.2, 2.85, -52.6], [-3.9, 1.3, -64], 46, 5);
    yield* wait(0.3);
    screen.set({ black: false });
    yield* wait(2.2);
    this.murmur = 0.05;
    this.atMicrophone(SAYS.absent.length + 1);
    yield* wait(0.4);
    yield* film.say(hero, SAYS.absent);
    // the chair beside the teacher is empty
    const [x, z] = CHAIRS[1];
    this.look(people.teacher, this.on([x, z]).add({ x: 0, y: 0.8, z: 0 }));
    film.shoot([x + 1.15, 1.75, z + 2.5], [x + 1.0, 1.7, z + 2.3], [x - 0.35, 0.85, z], 36, 4);
    yield* wait(2.1);
    this.look(people.teacher, hero);
    this.feel("happy", hero);
    this.atMicrophone(SAYS.leader.length + 1);
    yield* wait(0.3);
    yield* film.say(hero, SAYS.leader);
    audience.claps.on = true;
    AudioManager.get().playEffect("clap.mp3", 0.75);
    this.feel("happy", mitu, people.rahim, people.majhi, people.teacher, this.crew.granny);
    film.shoot([-2.5, 1.78, -67.0], [-2.7, 1.76, -66.8], [-4.6, 0.95, -58.5], 48, 3);
    yield* wait(2.6);
    audience.claps.on = false;
    yield* this.shot();
    yield* this.farewell();
  }

  /** Behind the black picture everybody takes his place. */
  private gathers(): void {
    const { hero, people, crew, audience, filming, world } = this;
    const { teacher, rahim, majhi, mitu } = people;
    world.meeting.here = true;
    crew.show(crew.granny);
    audience.gather();
    audience.target = new THREE.Vector3(SPEAKER[0], 1.55, SPEAKER[1]);
    this.sit(teacher, CHAIRS[0], SOUTH);
    for (const [who, seat] of [[rahim, SEATS.rahim], [majhi, SEATS.majhi], [crew.granny, SEATS.granny]] as const)
      this.sit(who, world.meeting.seat(0, seat), NORTH);
    this.put(hero, SPEAKER, SOUTH);
    this.put(mitu, FILMS, -2.1);
    this.put(people.kalu, [12.5, 34.5], WEST);
    for (const who of [teacher, rahim, majhi, mitu, crew.granny]) this.look(who, hero);
    this.look(hero, new THREE.Vector3(-4, 1.2, -58));
    this.feel("sad", hero);
    this.feel("calm", mitu, teacher, rahim, majhi, crew.granny);
    filming.carried = true;
    filming.target = hero;
    filming.atOnce();
  }

  /** The face of the one who speaks. */
  private atMicrophone(seconds: number): void {
    this.film.shoot([-3.1, 1.72, -63.1], [-3.2, 1.7, -63.25], [-4.0, 1.5, -65.2], 32, seconds);
  }

  /** His last sentence, seen from far away. */
  private *shot(): Story {
    const { hero, film, people, audience, filming } = this;
    const { mitu, teacher } = people;
    const [x, y, z] = FAR;
    film.shoot(FAR, [x + 0.05, y - 0.03, z], [-4, 1.42, -65.2], 4.6, 6);
    yield* wait(0.9);
    yield* film.say(hero, SAYS.goOn);
    yield* wait(0.5);
    AudioManager.get().playEffect("shot.mp3", 1);
    this.feel("surprised", hero, mitu, teacher);
    this.look(hero, null);
    this.perform(hero, "death_backward", 20);
    filming.target = null;
    film.shoot([0.9, 1.75, -60.9], [0.7, 1.7, -61.2], [-3.9, 0.9, -65.6], 40, 4);
    audience.restless = true;
    yield* wait(0.5);
    this.murmur = 0.9;
    this.send(mitu, [-2.6, -65.4], 3.6);
    yield* wait(1.9);
    this.screen.set({ black: true });
    yield* wait(0.6);
  }

  /** Mitu kneels beside him. */
  private *farewell(): Story {
    const { hero, people, film, screen, crew, filming, audience } = this;
    const { mitu, teacher, rahim, majhi } = people;
    filming.carried = false;
    this.murmur = 0.12;
    this.lies(hero);
    hero.play("death_backward", 0, true, true);
    hero.setAnimationTime(9);
    hero.setAnimationSpeed(0);
    // only then his body is where this picture has it
    hero.update(0);
    crew.lay(hero, LIES, SOUTH);
    this.put(mitu, KNEELS, EAST);
    mitu.play("crouch", 0);
    this.lies(mitu);
    this.feel("fading", hero);
    this.feel("sad", mitu, teacher, rahim, majhi, crew.granny);
    this.look(mitu, hero);
    this.look(hero, mitu);
    // they have come nearer, and nobody speaks
    for (const who of [teacher, rahim, majhi, crew.granny]) {
      this.stands(who);
      who.play("idle", 0);
    }
    this.put(teacher, [-5.9, -65.0], 2.2);
    this.put(rahim, [-5.3, -63.9], 2.7);
    this.put(majhi, [-2.35, -66.7], WEST);
    this.put(crew.granny, [-2.5, -65.2], -2.0);
    for (const who of [teacher, rahim, majhi, crew.granny]) this.fold(who);
    audience.restless = false;
    audience.target = new THREE.Vector3(LIES[0], 0.4, LIES[1]);
    yield* wait(0.3);
    const eyes = eyesOf(mitu);
    const { ahead, right } = axes(EAST);
    film.shoot(
      eyes.clone().addScaledVector(ahead, 1.15).addScaledVector(right, -0.55).setY(eyes.y - 0.12).toArray(),
      eyes.clone().addScaledVector(ahead, 1.05).addScaledVector(right, -0.5).setY(eyes.y - 0.11).toArray(),
      eyes.clone().setY(eyes.y - 0.06).toArray(),
      34,
      SAYS.eyes.length + 2,
      1.15,
    );
    screen.set({ black: false });
    yield* wait(0.9);
    yield* film.say(mitu, SAYS.eyes);
    const face = eyesOf(hero);
    film.shoot([face.x + 0.06, face.y + 0.98, face.z + 0.5], [face.x + 0.05, face.y + 0.9, face.z + 0.45], [face.x, face.y - 0.02, face.z + 0.05], 34, SAYS.just.length + 4, 1.15);
    yield* wait(0.7);
    yield* film.say(hero, SAYS.just);
    this.murmur = 0;
    yield* wait(0.4);
    this.feel("asleep", hero);
    yield* wait(2.4);
    // the whole village stands still
    film.shoot([-0.6, 3.1, -60.4], [-0.2, 4.6, -58.8], [-4.0, 0.5, -65.4], 44, 7);
    yield* wait(4.4);
    screen.set({ black: true });
    yield* wait(1.4);
  }

  /** Behind the black picture: the day is over. */
  protected leaves(): void {
    const { hero, people, audience } = this;
    audience.dismiss();
    this.filming.carried = false;
    this.murmur = 0;
    for (const who of [hero, ...Object.values(people), this.crew.granny]) {
      this.stands(who);
      who.play("idle", 0);
      who.setAnimationSpeed(1);
    }
  }

  protected override tidy(): void {
    this.leaves();
    super.tidy();
    AudioManager.get().playNearby("murmur.mp3", 0);
  }

  protected override hands(dt: number): void {
    super.hands(dt);
    this.audience.finish(dt);
    this.filming.finish(dt);
    AudioManager.get().playNearby("murmur.mp3", this.murmur);
  }
}
