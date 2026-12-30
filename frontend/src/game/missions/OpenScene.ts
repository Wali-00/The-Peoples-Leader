import * as THREE from "three";
import { AudioManager } from "../../audio/AudioManager";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import { POSTER, type PosterSheet } from "../../world/props/FalsePoster";
import type { RoofGround } from "../../world/props/RoofGround";
import type { Point } from "../../world/valopur/plan";
import type { ValopurWorld } from "../../world/valopur/ValopurWorld";
import type { Cycling } from "../Cycling";
import type { Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { useMissions } from "../missionStore";
import { type Story, until, wait } from "../story";
import { Action } from "./FilmScene";
import type { RoofCrew } from "./RoofCrew";
import { TalkScene } from "./TalkScene";
import { eyesOf } from "./body";
import { applaud } from "./gestures";
import { SAYS } from "./roofLines";
import { holds } from "./roofWork";

/** Where the children sit in the class room, one place for each. */
const SEATS: Point[] = [
  [-24.62, -53.26],
  [-27.42, -53.26],
  [-26.5, -53.26],
  [-24.35, -54.36],
  [-26.9, -54.36],
  [-26.1, -54.36],
];
const FLOOR = 0.4;
/** Before the school, when the bell rings. */
const RINGS: { teacher: Point; hero: Point; mitu: Point } = {
  teacher: [-19.75, -50.2],
  hero: [-18.1, -52.0],
  mitu: [-17.5, -52.9],
};
const RUN: { from: Point; to: Point }[] = [
  { from: [-12.6, -46.6], to: [-20.0, -51.2] },
  { from: [-11.2, -47.6], to: [-20.0, -51.9] },
];
/** In the class room. */
const CLASS: { teacher: Point; hero: Point; mitu: Point; villager: Point } = {
  teacher: [-26.2, -51.3],
  hero: [-24.4, -51.5],
  mitu: [-23.6, -52.0],
  villager: [-23.5, -51.2],
};
/** Behind the corner, at the wall with the poster. */
const WALL: { mitu: Point; from: Point; hero: Point } = {
  mitu: [-24.65, -41.95],
  from: [-21.6, -39.6],
  hero: [-25.55, -41.75],
};
const WEST = -Math.PI / 2;
/** In the class room below grey clouds the picture is brighter. */
const INSIDE = 1.5;
/** How dark the clouds are in the shower, and after it. */
const CLOUDS = { rain: 0.92, after: 0.25 };

/** Who plays in the last film. */
export interface Pupils {
  mitu: Character;
  teacher: Character;
  /** The first two can also walk. */
  children: Character[];
}

/** Mission ঝ, last step: the school is open again, the rain tests the new roof, and somebody has told a lie. */
export class OpenScene extends TalkScene {
  readonly name = "opening";
  override readonly ridesIn = true;
  private readonly people: Pupils;
  private readonly crew: RoofCrew;
  private readonly roof: RoofGround;
  private readonly world: ValopurWorld;
  private readonly cycling: Cycling;
  private readonly poster: PosterSheet;
  private readonly claps = new Action();
  private indoors = false;
  /** One sees the school in the rain, though everybody is in it. */
  private outside = false;
  private leaks = 0;
  private time = 0;

  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    mark: THREE.Vector3,
    letter: string,
    folk: Townsfolk,
    cycling: Cycling,
    people: Pupils,
    crew: RoofCrew,
    world: ValopurWorld,
    roof: RoofGround,
    poster: PosterSheet,
  ) {
    super(game, hero, screen, mark, letter, folk, [
      { body: people.mitu, seated: false },
      { body: people.teacher, seated: false },
      { body: crew.villager, seated: false, stranger: true },
      ...people.children.map((body, i) => ({ body, seated: i > 1 })),
    ]);
    this.people = people;
    this.crew = crew;
    this.world = world;
    this.roof = roof;
    this.cycling = cycling;
    this.poster = poster;
    this.stage.room = 4;
  }

  hint(at: THREE.Vector3): string | null {
    const near = this.tmp.subVectors(at, this.marker.root.position).length() < 12;
    return near && this.marker.shown ? "মাস্টার মশাইয়ের কাছে লাল চিহ্নের কাছে যাও" : null;
  }

  protected override halt(): void {
    if (this.cycling.busy) this.cycling.halt();
    else super.halt();
  }

  protected override settle(): void {
    if (this.cycling.busy) this.cycling.parkAt(-13.6, -50.6, -0.3);
  }

  protected override portrait(who: Character, other: Character, seconds?: number, fov?: number, bright = 1): void {
    super.portrait(who, other, seconds, fov, this.indoors ? INSIDE : bright);
  }

  // ---- the story ----

  protected *visit(): Story {
    yield* this.open();
    yield* until(() => this.crew.loaded);
    yield* this.bell();
    yield* this.pass("একটু পরে", () => this.sitDown());
    yield* this.shower();
    yield* this.pass("বৃষ্টি থামার পরে", () => this.goOutside());
    yield* this.wall();
    // a few steps back: the next mission begins at this very poster
    yield* this.close([-24.7, -38.6], Math.PI + 0.25);
  }

  /** The bell rings, and the children run to their school. */
  private *bell(): Story {
    const { hero, people, crew, film, screen, claps } = this;
    const { mitu, teacher, children } = people;
    const { villager } = crew;
    crew.show(villager);
    this.axis.set(0, 0, -1);
    this.put(hero, RINGS.hero, WEST);
    this.put(mitu, RINGS.mitu, WEST);
    this.put(villager, [-17.2, -53.9], WEST);
    this.put(teacher, RINGS.teacher, -WEST);
    RUN.forEach(({ from }, i) => this.put(children[i], from, WEST));
    children.slice(2).forEach((child) => this.folk.hide(child));
    for (const who of [mitu, villager]) this.look(who, teacher);
    this.face(hero, teacher);
    this.face(teacher, hero);
    this.fold(mitu);
    this.feel("happy", hero, mitu, teacher, villager, ...children);
    film.shoot([-10.6, 3.5, -46.4], [-11.6, 3.2, -47.2], [-21.6, 2.3, -53.2], 48, 6);
    yield* wait(0.3);
    screen.set({ black: false });
    yield* wait(1.4);
    yield* this.tell(teacher, hero, SAYS.open, "happy");
    AudioManager.get().playEffect("school.mp3", 0.8);
    film.shoot([-21.3, 1.75, -49.2], [-21.2, 1.75, -49.4], [-14.8, 1.05, -49.4], 46, 5);
    claps.on = true;
    RUN.forEach(({ to }, i) => this.send(children[i], to, 2.6));
    yield* wait(3.2);
    claps.on = false;
  }

  /** Behind a black picture: everybody is in the class room. */
  private sitDown(): void {
    const { hero, people, folk } = this;
    const { mitu, teacher, children } = people;
    this.indoors = true;
    this.claps.stop();
    children.forEach((child, i) => {
      const [x, z] = SEATS[i];
      this.lies(child);
      folk.call(child);
      child.lying = true;
      child.play("sit", 0);
      child.setAnimationSpeed(0.6);
      child.setAnimationTime(i * 1.7);
      child.going = 0;
      child.root.position.set(x, FLOOR, z);
      child.root.rotation.set(0, 0, 0, "XYZ");
      this.look(child, teacher);
      this.feel("happy", child);
    });
    this.axis.set(0, 0, -1);
    this.put(hero, CLASS.hero, WEST);
    this.put(mitu, CLASS.mitu, WEST);
    this.put(teacher, CLASS.teacher, 0.3);
    this.put(this.crew.villager, CLASS.villager, WEST);
    this.face(hero, teacher);
    this.look(mitu, teacher);
    this.look(this.crew.villager, teacher);
    this.look(teacher, children[0]);
    this.world.setStorm(CLOUDS.rain);
    this.film.shoot([-23.35, 2.25, -56.4], [-23.5, 2.2, -56.2], [-26.0, 1.05, -52.2], 60, 7, INSIDE);
  }

  /** It rains on the new tin: does it hold? */
  private *shower(): Story {
    const { hero, people, crew, film, screen, world, roof, claps } = this;
    const { mitu, teacher, children } = people;
    const { tempest } = world;
    const state = useMissions.getState();
    const dry = state.roof !== undefined && holds(state.roof);
    const all = [hero, mitu, teacher, crew.villager, ...children];
    screen.set({ black: false });
    yield* wait(1.6);
    for (let t = 0; t < 1.4; t += yield) tempest.shower = Math.min(1, t / 1.4);
    tempest.shower = 1;
    const above = new THREE.Vector3(-24.2, 4.2, -53.8);
    for (const who of all) this.look(who, above);
    this.feel("surprised", ...all);
    this.face(mitu, hero);
    yield* this.tell(mitu, hero, SAYS.rain, "curious");
    // outside the rain falls on the new roof
    this.outside = true;
    film.shoot([-13.2, 2.3, -48.4], [-13.7, 2.4, -48.9], [-22.4, 3.0, -53.8], 48, 4, 1.15);
    yield* wait(2.4);
    this.outside = false;
    // up to the new tin and the beams
    this.look(mitu, above);
    film.shoot([-25.5, 1.75, -52.0], [-25.4, 1.8, -52.2], [-24.0, 3.85, -54.2], 56, 5, INSIDE);
    yield* wait(1.2);
    if (!dry) {
      this.leaks = 0.62;
      yield* wait(1.3);
      film.shoot([-25.62, 1.72, -52.75], [-25.58, 1.7, -52.82], [-24.8, 1.3, -53.95], 44, 4, 1.8);
      this.feel("worried", ...all);
      yield* wait(2.2);
    } else yield* wait(1.6);
    this.face(hero, teacher);
    this.face(teacher, hero);
    this.face(mitu, hero);
    for (const child of children) this.look(child, hero);
    if (dry) {
      this.feel("happy", ...all);
      claps.on = true;
      film.shoot([-23.35, 2.2, -56.3], [-23.5, 2.15, -56.0], [-25.6, 1.15, -52.0], 58, 4, INSIDE);
      yield* wait(1.8);
    }
    yield* this.tell(teacher, hero, dry ? SAYS.dry : SAYS.drops, dry ? "happy" : "calm");
    this.feel("happy", hero);
    if (state.promise === "roof") {
      const { villager } = crew;
      this.face(villager, hero);
      this.face(hero, villager);
      yield* this.tell(villager, hero, SAYS.kept, "happy");
    }
    claps.on = false;
    film.shoot([-27.9, 1.75, -51.0], [-27.8, 1.75, -51.15], [-25.3, 1.2, -53.6], 52, 3, INSIDE);
    yield* wait(1.4);
    roof.drips.strong = this.leaks;
  }

  /** Behind a black picture: the rain is over, and everybody goes home. */
  private goOutside(): void {
    const { hero, people, folk, world, crew } = this;
    const { mitu, teacher, children } = people;
    this.indoors = false;
    this.leaks = 0;
    this.claps.stop();
    AudioManager.get().playNearby("leak.mp3", 0);
    world.tempest.shower = 0;
    world.setStorm(CLOUDS.after);
    world.setLate(0.35);
    for (const child of children) this.release(child);
    folk.hide(teacher);
    crew.show();
    this.poster.set("hangs");
    this.axis.set(0.35, 0, 1).normalize();
    this.put(mitu, WALL.mitu, Math.PI);
    this.put(hero, WALL.from, -2.4);
    this.look(mitu, POSTER);
    this.look(hero, mitu);
    this.feel("worried", mitu);
    this.feel("calm", hero);
    this.film.shoot([-20.4, 1.9, -37.4], [-20.8, 1.85, -37.7], [-24.4, 1.4, -42.3], 44, 6);
  }

  /** The children leave their benches. */
  private release(child: Character): void {
    child.lying = false;
    this.folk.hide(child);
  }

  /** Somebody has pasted a lie on the wall. */
  private *wall(): Story {
    const { hero, people, film, screen } = this;
    const { mitu } = people;
    screen.set({ black: false });
    yield* wait(0.9);
    this.face(mitu, hero);
    yield* this.tell(mitu, hero, SAYS.wall, "worried");
    this.look(mitu, hero);
    film.shoot([-22.3, 1.75, -39.4], [-22.6, 1.72, -39.8], [-25.0, 1.4, -42.4], 42, 4);
    this.send(hero, WALL.hero);
    yield* until(() => !this.walks(hero));
    this.face(hero, POSTER);
    this.face(mitu, POSTER);
    this.feel("surprised", hero);
    yield* wait(0.5);
    // what he reads
    const { x, y, z } = POSTER;
    film.shoot([x + 0.12, y + 0.02, z + 1.25], [x + 0.03, y, z + 0.98], [x, y - 0.01, z], 44, 4);
    yield* wait(3.2);
    const eyes = eyesOf(hero);
    film.shoot([x + 0.75, eyes.y + 0.02, z + 0.32], [x + 0.7, eyes.y + 0.02, z + 0.36], [eyes.x, eyes.y - 0.03, eyes.z], 34, SAYS.lie.length + 1);
    this.feel("angry", hero);
    yield* wait(0.3);
    yield* film.say(hero, SAYS.lie);
    this.face(mitu, hero);
    this.face(hero, mitu);
    yield* wait(0.3);
    yield* this.tell(mitu, hero, SAYS.proof, "angry");
    this.pair(hero, mitu, 2.6, 36, 3);
    this.feel("calm", hero);
    yield* wait(1.2);
  }

  protected override tidy(): void {
    this.claps.stop();
    this.leaks = 0;
    this.roof.drips.strong = 0;
    for (const child of this.people.children) {
      child.lying = false;
      this.stands(child);
    }
    this.crew.show();
  }

  // ---- every frame ----

  protected override hands(dt: number): void {
    const { claps, people, crew, roof } = this;
    this.time += dt;
    roof.drips.strong = this.leaks;
    roof.drips.update(dt);
    if (this.indoors) {
      this.world.tempest.sheltered = this.outside ? 0 : 1;
      AudioManager.get().playNearby("leak.mp3", this.leaks * 0.6);
    }
    const far = claps.update(dt, 5);
    if (far < 0.02) return;
    const hands = this.indoors ? [people.mitu, crew.villager, ...people.children] : [people.mitu, crew.villager];
    hands.forEach((who, i) => applaud(who, this.time + i * 0.23, far));
  }
}
