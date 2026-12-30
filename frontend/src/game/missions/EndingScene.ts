import * as THREE from "three";
import type { Character } from "../../entities/Character";
import type { Point } from "../../world/valopur/plan";
import { type Story, wait } from "../story";
import { SOUTH, type Villager } from "../villagers";
import type { EndCast } from "./BetrayalPart";
import { Filming } from "./Filming";
import { SpeechPart } from "./SpeechPart";
import { eyesOf } from "./body";
import { SAYS } from "./endLines";

/** The friends stand in front, with their lanterns. */
const FRONT: Record<Exclude<keyof EndCast, "kalu">, Point> = {
  mitu: [-4, -62.2],
  teacher: [-5.5, -62.8],
  rahim: [-3.1, -63.4],
  majhi: [-6.8, -63.4],
};
const GRANNY: Point = [-2.4, -62.7];
const JAKIR: Point = [-1.1, -63.3];
/** And behind them the village: where they usually are, and where they stand now. */
const VILLAGE: [who: Villager, near: Point, at: Point][] = [
  ["apa1", [8.9, 2.65], [-4.7, -64.1]],
  ["apa2", [-14.6, -15.1], [-1.9, -64.4]],
  ["sohel", [-3.2, 16.95], [-7.9, -64.3]],
  ["matbor", [-61.6, 51.8], [-0.2, -64.2]],
  ["rakib", [8.3, -0.55], [-6.1, -64.6]],
  ["imam_chacha", [2.6, 13.4], [-3.4, -65.0]],
  ["neta", [-14.5, 4.5], [0.9, -63.4]],
  ["dokandar", [110.4, 26.4], [-9.0, -63.5]],
  ["rickshawala", [-62.8, 52.3], [-7.2, -65.5]],
  ["apa1", [-47.6, 56.9], [-0.9, -65.4]],
  ["apa2", [-6.2, 49.6], [-4.9, -65.9]],
  ["meye1", [17, -20], [0.2, -62.5]],
  ["chele1", [49.2, 25.7], [-8.1, -62.6]],
];
/** So much brighter the picture is in the light of lanterns. */
const BRIGHT = 1.3;

/** Mission প, the last film of the game: Kalu, the speech, and a village with lanterns. */
export class EndingScene extends SpeechPart {
  readonly name = "ending";
  private night = false;
  private recorder: Filming | null = null;
  /** Those of the village who stand there. */
  private standing: { body: Character; at: Point }[] = [];
  /** They look at this. */
  private readonly gaze = new THREE.Vector3();

  protected get filming(): Filming {
    this.recorder ??= new Filming(this.people.mitu, this.things.camera);
    return this.recorder;
  }

  protected override get dim(): boolean {
    return !this.night;
  }

  hint(at: THREE.Vector3): string | null {
    const near = this.tmp.subVectors(at, this.marker.root.position).length() < 14;
    return near && this.marker.shown ? "গ্রামের সবাই এমপি শান্তর ভাষণ শুনতে এসেছে" : null;
  }

  protected *visit(): Story {
    yield* this.open();
    yield* this.betrayal();
    yield* this.speech();
    yield* this.lanterns();
    yield* this.close([10.6, -56], 1.2);
  }

  private *lanterns(): Story {
    const { film, screen, crew, people, things } = this;
    const { mitu, teacher } = people;
    yield* this.pass("সেই রাতে", () => this.comes());
    // first one light, then many
    const eyes = eyesOf(mitu);
    film.shoot([eyes.x + 0.45, eyes.y - 0.02, eyes.z + 1.75], [eyes.x + 0.4, eyes.y, eyes.z + 1.5], [eyes.x, eyes.y - 0.1, eyes.z], 34, SAYS.all.length + 3, BRIGHT);
    this.lightFace(mitu, 0.8);
    yield* wait(0.3);
    screen.set({ black: false });
    yield* wait(1.8);
    yield* film.say(mitu, SAYS.all);
    this.near(teacher, 3);
    yield* wait(0.6);
    yield* film.say(teacher, SAYS.teacher);
    this.near(crew.granny, 4, 0.4);
    yield* wait(0.5);
    yield* film.say(crew.granny, SAYS.granny);
    // all lanterns go up
    things.raised.on = true;
    this.lightAt(this.on([-4, -60.6]).setY(2.6), 2.2);
    film.shoot([-4, 1.75, -57.4], [-4, 5.2, -52.6], [-4, 1.75, -63.4], 48, 10, BRIGHT);
    yield* wait(8.2);
    screen.set({ black: true });
    yield* wait(1.2);
  }

  private near(who: Character, seconds: number, light = 0.8): void {
    const eyes = eyesOf(who);
    this.film.shoot([eyes.x + 0.5, eyes.y, eyes.z + 1.35], [eyes.x + 0.46, eyes.y, eyes.z + 1.25], [eyes.x, eyes.y - 0.06, eyes.z], 34, seconds, BRIGHT);
    this.lightFace(who, light);
  }

  /** Behind the black picture the village comes with its lanterns. */
  private comes(): void {
    const { world, folk, people, crew, things } = this;
    this.leaves();
    this.night = true;
    world.meeting.here = false;
    world.setHour("night");
    folk.setNight(true);
    world.meeting.light(0, 1);
    crew.show(crew.granny, crew.jakir);
    const friends = [
      ...(Object.keys(FRONT) as (keyof typeof FRONT)[]).map((who) => [people[who], FRONT[who]] as const),
      [crew.granny, GRANNY] as const,
      [crew.jakir, JAKIR] as const,
    ];
    for (const [who, at] of friends) {
      this.put(who, at, SOUTH);
      this.unfold(who);
      this.still(who);
      this.look(who, this.on([-4, -52]).setY(1.9));
    }
    this.feel("sad", ...friends.map(([who]) => who));
    this.put(this.hero, [-4, -80], SOUTH);
    this.hero.root.visible = false;
    this.standing = VILLAGE.map(([who, [x, z], at], i) => {
      const body = folk.find(who, new THREE.Vector3(x, 0, z));
      folk.call(body);
      folk.act(body, true);
      body.going = 0;
      body.root.position.copy(this.on(at));
      body.root.rotation.y = SOUTH + Math.sin(i * 2.4) * 0.1;
      body.play("idle", 0);
      body.setAnimationSpeed(1);
      body.setAnimationTime(i * 0.9);
      return { body, at };
    });
    this.gaze.copy(this.on([-4, -50])).setY(1.9);
    things.carried([...friends.map(([who]) => who), ...this.standing.map(({ body }) => body)]);
  }

  protected override tidy(): void {
    for (const { body } of this.standing) {
      this.folk.act(body, false);
      this.folk.bringHome(body);
    }
    this.standing = [];
    this.night = false;
    this.hero.root.visible = true;
    super.tidy();
  }

  /** The story is over: the screen tells the rest. */
  protected override goOn(): void {
    super.goOn();
    this.screen.set({ ending: true });
  }

  protected override hands(dt: number): void {
    for (const { body } of this.standing) if (!body.resting) body.pose.lookAt(this.gaze, body.root.rotation.y, 0.7);
    super.hands(dt);
  }
}
