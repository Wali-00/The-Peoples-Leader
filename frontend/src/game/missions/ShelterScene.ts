import * as THREE from "three";
import { AudioManager } from "../../audio/AudioManager";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import { STOVE, type ShelterGround } from "../../world/props/ShelterGround";
import type { Point } from "../../world/valopur/plan";
import type { ValopurWorld } from "../../world/valopur/ValopurWorld";
import type { Cycling } from "../Cycling";
import type { Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { useMissions } from "../missionStore";
import { type Story, until, wait } from "../story";
import { Action } from "./FilmScene";
import type { Rescued } from "./RescueScene";
import { StormFilm, type StormLight } from "./StormFilm";
import { axes, elbowOut } from "./body";
import { SAYS } from "./stormLines";

/** Who sits where on the benches of the class room. */
type Guest = "mother" | "child" | "rahim" | "kalu" | "villager" | "wife" | "majhi";
const SEATS: [who: Guest, x: number, z: number, aside?: number][] = [
  // a book lies before the mother
  ["mother", -24.62, -53.26, 0.3],
  ["child", -24.08, -53.26, 0.08],
  ["rahim", -27.42, -53.26],
  ["kalu", -26.6, -53.26],
  ["villager", -24.35, -54.36],
  ["wife", -26.9, -54.36],
  ["majhi", -26.3, -55.46],
];
/** On the desk before each of them stands a plate; aside = not quite in the middle. */
export const PLATES = SEATS.map(([, x, z, aside = 0]) => new THREE.Vector3(x + aside, 1.165, z + 0.45));

const DOOR: Point = [-23.45, -51.75];
const HERO: Point = [-25.55, -51.95];
const GRANNY: Point = [-24.55, -51.35];
const MITU: Point = [-23.75, -52.35];
const TEACHER: Point = [-26.35, -51.1];
/** In the morning he stands before the school. */
const OUTSIDE: Point = [-17.2, -53.4];
const WEST = -Math.PI / 2;

/** Mission জ, last step: everybody is safe and has warm food. Then the old roof of the school gives way. */
export class ShelterScene extends StormFilm {
  readonly name = "shelter";
  override readonly ridesIn = true;
  protected readonly light: StormLight;
  private readonly people: Rescued & { mitu: Character; majhi: Character };
  private readonly cycling: Cycling;
  private readonly ground: ShelterGround;
  private readonly world: ValopurWorld;
  private readonly breaks: () => Promise<void>;
  private readonly dawn: () => void;
  /** Granny holds out a plate, and Shanto takes it. */
  private readonly gives = new Action();
  private readonly takes = new Action();
  private drips = 0;

  /** breaks = the storm begins, if the game was loaded here; dawn = the next morning. */
  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    mark: THREE.Vector3,
    letter: string,
    folk: Townsfolk,
    cycling: Cycling,
    people: Rescued & { mitu: Character; majhi: Character },
    ground: ShelterGround,
    world: ValopurWorld,
    light: StormLight,
    breaks: () => Promise<void>,
    dawn: () => void,
  ) {
    const { mitu, majhi, teacher, rahim, mother, child, wife, kalu, crew } = people;
    super(game, hero, screen, mark, letter, folk, [
      { body: mitu, seated: false },
      { body: teacher, seated: false },
      { body: crew.granny, seated: false, stranger: true },
      { body: crew.villager, seated: true, stranger: true },
      ...[majhi, rahim, mother, child, wife, kalu].map((body) => ({ body, seated: true })),
    ]);
    this.people = people;
    this.cycling = cycling;
    this.ground = ground;
    this.world = world;
    this.light = light;
    this.breaks = breaks;
    this.dawn = dawn;
    this.marker.reach = 1.6;
    this.stage.room = 4;
    this.axis.set(0, 0, -1);
  }

  hint(at: THREE.Vector3): string | null {
    const near = this.tmp.subVectors(at, this.marker.root.position).length() < 12;
    return near && this.marker.shown ? "সবাই ভেতরে। লাল চিহ্নে দাঁড়াও" : null;
  }

  protected override halt(): void {
    if (this.cycling.busy) this.cycling.halt();
    else super.halt();
  }

  protected override settle(): void {
    if (this.cycling.busy) this.cycling.alight();
  }

  private guest(who: Guest): Character {
    return who === "villager" ? this.people.crew.villager : this.people[who];
  }

  protected *visit(): Story {
    yield* this.open();
    let ready = false;
    void Promise.resolve(this.breaks()).finally(() => {
      ready = true;
    });
    yield* until(() => ready && this.people.crew.loaded);
    this.prepare();
    yield* this.meal();
    yield* this.kaluSpeaks();
    yield* this.roof();
    yield* this.pass("পরদিন সকালে", () => this.morning());
    yield* this.close(OUTSIDE, WEST);
  }

  /** Everybody has his place in the class room. */
  private prepare(): void {
    const { hero, people, folk, ground, world, light } = this;
    const { mitu, teacher, crew } = people;
    ground.here = true;
    world.tempest.sheltered = 1;
    light.tempest.directed = true;
    light.lantern.root.visible = light.lantern.burning = true;
    // it stands on the table of the teacher
    light.lantern.hang(new THREE.Vector3(-26.75, 1.17 + 0.39, -51.75), 0.4);
    crew.show(crew.granny, crew.villager);
    for (const [who, x, z] of SEATS) {
      const body = this.guest(who);
      if (body !== crew.villager) folk.call(body);
      body.play("sit", 0);
      body.setAnimationSpeed(0.6);
      body.setAnimationTime(x * -3);
      body.going = 0;
      body.root.position.set(x, 0.4, z);
      body.root.rotation.set(0, 0, 0, "XYZ");
      this.look(body, ground.plate.position);
    }
    this.put(crew.granny, GRANNY, -2.4);
    this.put(mitu, MITU, WEST);
    this.put(teacher, TEACHER, 1.2);
    this.put(hero, DOOR, WEST);
    this.feel("calm", ...SEATS.map(([who]) => this.guest(who)));
    this.feel("happy", mitu, people.child);
    ground.plate.visible = false;
  }

  /** Warm rice for everybody, by the light of a fire. */
  private *meal(): Story {
    const { hero, people, film, screen, ground, gives, takes, light } = this;
    const { mitu, teacher, crew, child } = people;
    const { granny } = crew;
    const pot = STOVE.clone().setY(0.9);
    this.look(granny, pot);
    this.look(teacher, hero);
    for (const [who] of SEATS) this.look(this.guest(who), PLATES[SEATS.findIndex(([one]) => one === who)]);
    film.shoot([-23.35, 2.25, -56.1], [-23.55, 2.2, -55.8], [-25.9, 0.95, -51.9], 60, 7, 1.25);
    this.lightAt(new THREE.Vector3(-25.3, 2.2, -54.1), 3.4);
    this.send(hero, HERO);
    yield* wait(0.3);
    screen.set({ black: false });
    yield* wait(1.4);
    light.tempest.lightning.strike(2.2, 2);
    yield* until(() => !this.walks(hero));
    this.face(hero, mitu);
    this.face(mitu, hero);
    this.look(child, hero);
    yield* wait(0.3);
    yield* this.tell(mitu, hero, SAYS.all, "happy");
    // granny has filled a plate for him
    this.feel("happy", hero, granny);
    this.face(granny, hero);
    this.face(hero, granny);
    this.still(granny);
    this.still(hero);
    ground.plate.visible = true;
    gives.on = true;
    gives.far = 0.6;
    this.pair(hero, granny, 1.9, 42, 5);
    this.lightAt(new THREE.Vector3(-25.2, 1.75, -52.2), 2.2);
    yield* wait(0.5);
    film.speak(granny, SAYS.eat);
    yield* wait(1.7);
    takes.on = true;
    yield* wait(0.9);
    gives.on = false;
    this.portrait(granny, hero, 3);
    yield* wait(SAYS.eat.length - 2.4);
    film.silence();
    yield* wait(0.3);
  }

  /** Kalu does not forget when he was taken out of the river. */
  private *kaluSpeaks(): Story {
    const { hero, people, film } = this;
    const { kalu } = people;
    this.face(hero, kalu);
    this.look(kalu, hero);
    this.feel("doubtful", kalu);
    this.feel("calm", hero);
    const line = useMissions.getState().kalu === "later" ? SAYS.last : SAYS.owe;
    // before the plate that he holds
    film.shoot([-25.95, 1.6, -52.42], [-25.98, 1.59, -52.45], [-26.6, 1.5, -53.22], 40, line.length + 1, 1.25);
    this.lightFace(kalu, 1.1);
    yield* wait(0.4);
    yield* film.say(kalu, line);
    film.shoot([-26.5, 1.75, -53.1], [-26.45, 1.75, -53.05], [-25.55, 1.96, -51.95], 34, 3, 1.25);
    this.lightAt(new THREE.Vector3(-26.1, 2.05, -52.9), 1.1);
    yield* wait(1.5);
  }

  /** The water comes through the ceiling, and the wind takes a sheet of the roof. */
  private *roof(): Story {
    const { hero, people, film, ground, light, takes } = this;
    const { mother, teacher, mitu, crew } = people;
    const { lightning } = light.tempest;
    const everybody = [hero, mitu, teacher, crew.granny, ...SEATS.map(([who]) => this.guest(who))];
    ground.leaking = 0.1;
    this.drips = 0.5;
    const { x, y, z } = ground.leak;
    film.shoot([x - 1.02, 1.62, z + 0.72], [x - 0.98, 1.58, z + 0.69], [x + 0.06, 0.62, z - 0.05], 44, 3, 1.3);
    this.lightAt(new THREE.Vector3(x - 0.35, 1.7, z + 0.1), 1.6);
    yield* wait(1.3);
    this.look(mother, ground.leak);
    this.feel("surprised", mother);
    film.shoot([-23.95, 1.55, -51.95], [-24, 1.53, -52.05], [-24.55, 1.42, -53.2], 34, 4, 1.25);
    this.lightAt(new THREE.Vector3(-24.1, 1.75, -52.3), 1.2);
    yield* wait(0.2);
    yield* film.say(mother, SAYS.drip);
    for (const body of everybody) {
      this.look(body, new THREE.Vector3(x, y, z));
      this.feel("worried", body);
    }
    // outside: the storm tears at the roof
    this.dark();
    this.light.tempest.sheltered = 0;
    film.shoot([-13.6, 2.4, -48.9], [-13.9, 2.5, -49.3], [-21.6, 3.9, -53.6], 46, 5, 1.35);
    yield* wait(0.5);
    lightning.strike(-1.5, 0.3);
    ground.flying = 0;
    AudioManager.get().playEffect("sheet.mp3", 0.9);
    yield* wait(0.9);
    lightning.strike(-2.1, 0.8);
    yield* wait(1.5);
    // and inside it rains
    this.light.tempest.sheltered = 0.7;
    ground.leaking = 1;
    this.drips = 1;
    takes.stop();
    ground.plate.visible = false;
    film.shoot([-23.3, 2.05, -56.3], [-23.45, 2.05, -56.1], [-25.8, 1.55, -51.8], 62, 4, 1.25);
    this.lightAt(new THREE.Vector3(-25.3, 2.2, -54.1), 3.2);
    yield* wait(1.9);
    this.face(teacher, hero);
    this.face(hero, teacher);
    yield* this.tell(teacher, hero, SAYS.tin, "sad");
    yield* this.tell(hero, teacher, SAYS.fix, "angry");
    yield* wait(0.4);
  }

  /** Behind the black picture: the storm is over. */
  private morning(): void {
    this.world.tempest.sheltered = 0;
    this.drips = 0;
    AudioManager.get().playNearby("leak.mp3", 0);
    this.dark();
    this.dawn();
  }

  protected override tidy(): void {
    super.tidy();
    this.gives.stop();
    this.takes.stop();
    for (const [who] of SEATS) this.guest(who).play("idle", 0);
    const { crew } = this.people;
    crew.show();
    this.ground.here = false;
  }

  protected override hands(dt: number): void {
    super.hands(dt);
    this.ground.update(dt);
    AudioManager.get().playNearby("leak.mp3", this.drips * 0.6);
    this.passPlate(dt);
  }

  /** From the hands of granny into those of Shanto. */
  private passPlate(dt: number): void {
    const { hero, people, ground, gives, takes } = this;
    const { granny } = people.crew;
    const give = gives.update(dt, 4);
    const take = takes.update(dt, 4);
    if (!ground.plate.visible) return;
    const before = (who: Character, far: number, high: number) => {
      const { ahead } = axes(who.root.rotation.y);
      return who.root.position.clone().addScaledVector(ahead, far).setY(who.root.position.y + who.height * high);
    };
    const at = before(granny, 0.42, 0.66).lerp(before(hero, 0.36, 0.62), gives.on ? 0 : THREE.MathUtils.smoothstep(1 - give, 0, 1));
    ground.plate.position.copy(at);
    for (const [who, weight] of [[granny, give], [hero, take]] as const) {
      if (weight < 0.02) continue;
      const { ahead, right } = axes(who.root.rotation.y);
      for (const [side, way] of [["Right", 1], ["Left", -1]] as const) {
        const out = right.clone().multiplyScalar(way);
        // the plate lies on the fingers, the thumbs are at its rim
        const wrist = at.clone().addScaledVector(out, 0.165).addScaledVector(ahead, -0.075);
        wrist.y -= 0.035;
        who.pose.reach(side, wrist, elbowOut(who, side), weight);
        const fingers = ahead.clone().multiplyScalar(0.55).addScaledVector(out, -0.8).setY(0.04).normalize();
        who.pose.aimHand(side, { fingers, palm: new THREE.Vector3(0, 1, 0).addScaledVector(out, -0.25).normalize() }, weight);
        who.pose.curlFingers(side, 0.16, weight);
      }
    }
  }
}
