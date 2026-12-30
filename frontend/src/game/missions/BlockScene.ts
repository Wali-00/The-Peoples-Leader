import * as THREE from "three";
import { AudioManager } from "../../audio/AudioManager";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import type { Point } from "../../world/valopur/plan";
import type { Answer, Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { type Story, until, wait } from "../story";
import { Action } from "./FilmScene";
import type { March } from "./March";
import type { PeaceCrew } from "./PeaceCrew";
import { TalkScene } from "./TalkScene";
import { touchShoulder } from "./gestures";
import { SAYS } from "./peaceLines";

/** The march comes along the main road from the east, and Moti Sardar stands in its way. */
const HERO: Point = [-5.2, 8.2];
const SARDAR: Point = [-9.1, 8.2];
const RAJU: Point = [-8.6, 9.5];
/** So near to Shanto Raju comes with his lathi. */
const STRIKES: Point = [-6.55, 8.75];
const MEN: Point[] = [[-10.2, 6.7], [-10.4, 9.9], [-11.7, 7.6]];
const [EAST, WEST] = [Math.PI / 2, -Math.PI / 2];
/** After the danger is over. */
const FRIENDS: { rahim: Point; granny: Point; teaman: Point; raju: Point } = {
  rahim: [-3.3, 8.65],
  granny: [-3.3, 8.07],
  teaman: [-4, 10.1],
  raju: [-5.1, 6.7],
};
/** What Shanto can say to Raju; only the last one reaches his heart, and only that is spoken. */
const ANSWERS = ["সরে যাও, নইলে খারাপ হবে।", SAYS.empty.text, "মতি সর্দার, সাহস থাকলে আপনি একা আসেন।"];
const RIGHT = 1;
/** Metres per second², and how thick the lathi is. */
const GRAVITY = 9.8;
const THICK = 0.02;

/** Mission ঠ, the end: Raju is told to hit an unarmed man, and lowers his lathi. */
export class BlockScene extends TalkScene {
  readonly name = "block";
  /** The march has come to the end of its way. */
  reached = false;
  private readonly crew: PeaceCrew;
  private readonly march: March;
  private readonly people: { rahim: Character; teaman: Character };
  private readonly blocks: () => void;
  private readonly answers: () => void;
  private readonly pats = new Action();
  private answered: number | null = null;
  /** The lathi on its way to the ground: how fast it falls. */
  private falls: { stick: THREE.Object3D; speed: number; from: THREE.Quaternion; flat: THREE.Quaternion; high: number } | null = null;

  /** blocks = shows Moti Sardar and his men, behind the black picture; answers = the crowd calls aloud. */
  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    mark: THREE.Vector3,
    letter: string,
    folk: Townsfolk,
    crew: PeaceCrew,
    march: March,
    people: { rahim: Character; teaman: Character },
    blocks: () => void,
    answers: () => void,
  ) {
    const { sardar, raju, men, granny } = crew;
    super(game, hero, screen, mark, letter, folk, [
      ...[sardar, raju, ...men, granny].map((body) => ({ body, seated: false, stranger: true })),
      { body: people.rahim, seated: false },
      { body: people.teaman, seated: false },
    ]);
    this.crew = crew;
    this.march = march;
    this.people = people;
    this.blocks = blocks;
    this.answers = answers;
    this.stage.room = 6;
    this.axis.set(0, 0, -1);
  }

  /** It begins by itself, so no signal shows it. */
  override get called(): boolean {
    return false;
  }

  hint(): string | null {
    return null;
  }

  protected override starts(): boolean {
    return this.reached;
  }

  override answer(i: number): void {
    const { view } = this.screen;
    if (view.part === "menu" && !view.answers?.[i].used) this.answered = i;
  }

  protected *visit(): Story {
    const { hero, crew, film, screen } = this;
    const { sardar, raju, men } = crew;
    this.reached = false;
    yield* this.open();
    this.stage.at.copy(this.on(HERO));
    this.blocks();
    this.put(hero, HERO, WEST);
    this.put(sardar, SARDAR, EAST);
    this.put(raju, RAJU, EAST);
    men.forEach((man, i) => this.put(man, MEN[i], EAST));
    for (const one of [sardar, raju, ...men]) this.look(one, hero);
    this.look(hero, sardar);
    this.still(raju);
    this.still(hero);
    this.feel("angry", sardar, ...men);
    this.feel("doubtful", raju);
    this.feel("calm", hero);
    // over their shoulders one sees the whole march behind him
    film.shoot([-11.4, 2.5, 4.2], [-11, 2.3, 4.5], [-5.4, 1.2, 8.7], 52, 4);
    yield* wait(0.35);
    screen.set({ black: false });
    yield* wait(1.7);
    yield* this.tell(sardar, hero, SAYS.hit, "angry");

    this.send(raju, STRIKES, 1.35);
    this.pair(hero, raju, 3, 40, 4);
    yield* until(() => !this.walks(raju));
    this.face(raju, hero);
    this.look(hero, raju);
    yield* wait(0.3);
    yield* this.choose();
    this.feel("sad", raju);
    yield* this.tell(hero, raju, SAYS.empty, "calm");
    this.portrait(raju, hero, 3);
    this.look(raju, this.on([(HERO[0] + STRIKES[0]) / 2, HERO[1]]));
    yield* wait(1.1);
    this.pair(raju, hero, 2.6, 42, 3);
    yield* wait(0.45);
    this.letsGo();
    yield* wait(1.1);
    this.look(raju, hero);
    yield* this.tell(raju, hero, SAYS.rajuYes, "sad");
    this.face(sardar, raju);
    this.feel("happy", hero);
    yield* this.tell(sardar, raju, SAYS.price, "angry");
    yield* this.goAway();
    yield* this.brothers();
    yield* this.close(HERO, WEST);
  }

  /** What does an honest man with a lathi have to hear? */
  private *choose(): Story {
    const { hero, crew, screen } = this;
    const { raju } = crew;
    const used = new Set<number>();
    for (;;) {
      const list: Answer[] = ANSWERS.map((text, i) => ({ text, used: used.has(i) }));
      this.answered = null;
      this.portrait(raju, hero, 30);
      screen.set({ part: "menu", answers: list });
      yield* until(() => this.answered !== null);
      const chosen = this.answered!;
      screen.set({ part: "busy", answers: null });
      if (chosen === RIGHT) return;
      used.add(chosen);
      yield* this.tell(raju, hero, SAYS.rajuNo, "angry");
    }
  }

  /** Nobody follows Moti Sardar any more but his own men. */
  private *goAway(): Story {
    const { crew, film } = this;
    film.shoot([-4.6, 2.3, 4.7], [-5.2, 2.2, 4.9], [-11.5, 1.1, 8.6], 48, 4);
    for (const [i, one] of [...crew.men, crew.sardar].entries()) {
      const { x, z } = one.root.position;
      this.look(one, null);
      this.send(one, [x - 14, z], 1.55 - i * 0.05);
    }
    yield* wait(2.2);
  }

  /** The two hamlets make peace, and the people want him to stand for the election. */
  private *brothers(): Story {
    const { hero, crew, film, axis, people, screen } = this;
    const { granny, raju } = crew;
    const { rahim, teaman } = people;
    screen.set({ black: true });
    yield* wait(0.5);
    this.put(rahim, FRIENDS.rahim, Math.PI);
    this.put(granny, FRIENDS.granny, 0);
    this.put(teaman, FRIENDS.teaman, WEST);
    this.put(raju, FRIENDS.raju, 0);
    this.put(hero, HERO, EAST);
    this.face(rahim, granny);
    this.face(granny, rahim);
    this.face(hero, rahim);
    this.face(raju, hero);
    this.face(teaman, hero);
    this.still(granny);
    this.still(rahim);
    this.feel("happy", granny, rahim, hero, teaman);
    this.feel("calm", raju);
    this.pats.on = true;
    this.pats.far = 1;
    axis.set(-1, 0, 0);
    this.pair(rahim, granny, 1.9, 36, 4);
    yield* wait(0.3);
    screen.set({ black: false });
    yield* wait(0.4);
    yield* film.say(rahim, SAYS.brothers);
    this.pats.on = false;
    this.face(hero, teaman);
    axis.set(-1, 0, -0.4).normalize();
    yield* this.tell(teaman, hero, SAYS.chairman, "happy");
    // all of them, with Shanto in front
    this.face(rahim, hero);
    this.face(granny, hero);
    this.face(hero, this.on([-14, 8]));
    film.shoot([-9.7, 2.1, 6.6], [-9.2, 2.05, 6.8], [-3.9, 1.25, 8.4], 46, 4);
    this.march.shout(true);
    this.answers();
    yield* wait(3);
    this.march.shout(false);
    yield* wait(0.5);
  }

  /** His fingers open, and the lathi falls to the ground. */
  private letsGo(): void {
    const { raju } = this.crew;
    const stick = raju.dropLathi(this.game.scene);
    if (!stick) return;
    const along = new THREE.Vector3(0, 1, 0).applyQuaternion(stick.quaternion);
    const flat = along.clone().setY(0);
    if (flat.lengthSq() < 0.02) flat.set(0.3, 0, 1);
    const from = stick.quaternion.clone();
    const down = new THREE.Quaternion().setFromUnitVectors(along, flat.normalize()).multiply(from);
    this.falls = { stick, speed: 0, from, flat: down, high: stick.position.y };
  }

  private fall(dt: number): void {
    const { falls } = this;
    if (!falls || falls.high < 0) return;
    const { stick, from, flat, high } = falls;
    const { position } = stick;
    const ground = this.hero.ground(position.x, position.z) + THICK;
    falls.speed += GRAVITY * dt;
    position.y -= falls.speed * dt;
    if (position.y <= ground) {
      position.y = ground;
      if (falls.speed > 1.2) AudioManager.get().playEffect("bump.mp3", 0.5, 0.1);
      // it jumps up once
      falls.speed = falls.speed > 1.2 ? -falls.speed * 0.22 : 0;
      if (falls.speed === 0) falls.high = -1;
    }
    const k = 1 - THREE.MathUtils.clamp((position.y - ground) / Math.max(0.1, high - ground), 0, 1);
    stick.quaternion.slerpQuaternions(from, flat, falls.high < 0 ? 1 : k);
  }

  protected override tidy(): void {
    this.pats.stop();
    this.falls = null;
    this.crew.raju.takeLathi();
  }

  protected override hands(dt: number): void {
    this.fall(dt);
    const { granny } = this.crew;
    touchShoulder(granny, "Right", this.people.rahim, this.pats.update(dt, 4));
  }
}
