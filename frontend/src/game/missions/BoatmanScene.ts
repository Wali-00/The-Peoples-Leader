import type * as THREE from "three";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import type { Point } from "../../world/valopur/plan";
import type { Answer, Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { type Story, until, wait } from "../story";
import { Action, FilmScene } from "./FilmScene";
import { touchShoulder } from "./gestures";
import { SAYS } from "./landLines";

const FROM: Point = [77.9, -47.0];
const HERO: Point = [80.35, -48.2];
const NEARER: Point = [80.84, -48.4];

/** What Shanto can say to somebody who is afraid; only one thing helps. */
const ANSWERS: Omit<Answer, "used">[] = [
  { way: "টাকা দাও", text: "কিছু টাকা রাখেন চাচা, তারপর বলেন।" },
  { way: "সাহস দাও", text: SAYS.beside.text },
  { way: "চাপ দাও", text: "না বললে আপনিও দোষী হবেন।" },
];
const RIGHT = 1;

/** Mission গ, fourth step: the boatman has seen everything, but he is afraid to tell it. */
export class BoatmanScene extends FilmScene {
  readonly name = "ghat";
  private readonly majhi: Character;
  private readonly comforts = new Action();
  private answered: number | null = null;

  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    mark: THREE.Vector3,
    letter: string,
    folk: Townsfolk,
    majhi: Character,
  ) {
    super(game, hero, screen, mark, letter, folk, [{ body: majhi, seated: false }]);
    this.majhi = majhi;
    this.stage.room = 4;
  }

  hint(at: THREE.Vector3): string | null {
    const near = this.tmp.subVectors(at, this.marker.root.position).length() < 12;
    return near && this.marker.shown ? "মাঝি চাচা ঘাটে দাঁড়িয়ে আছেন। লাল চিহ্নে দাঁড়াও" : null;
  }

  /** The player has chosen what Shanto says. */
  answer(i: number): void {
    const { view } = this.screen;
    if (view.part === "menu" && !view.answers?.[i].used) this.answered = i;
  }

  protected *visit(): Story {
    const { hero, majhi, film, screen } = this;
    yield* this.open();
    const { x, z } = majhi.root.position;
    this.put(majhi, [x, z], 1.2); // he looks at the river
    this.put(hero, FROM, 1.9);
    this.look(hero, majhi);
    this.feel("calm", hero, majhi);

    film.shoot([78.4, 1.75, -51.0], [78.7, 1.7, -50.7], [81.2, 1.2, -48.3], 46, 4);
    this.send(hero, HERO);
    yield* wait(0.4);
    screen.set({ black: false });
    yield* wait(1.3);
    this.face(majhi, hero);
    yield* until(() => !this.walks(hero));
    this.face(hero, majhi);
    film.shoot([81.75, 1.68, -47.65], [81.7, 1.68, -47.7], [80.35, 1.55, -48.2], 32, 4);
    this.feel("worried", hero);
    yield* wait(0.2);
    yield* film.say(hero, SAYS.night);

    // he looks round: does anybody hear it?
    this.feel("worried", majhi);
    const close = () => film.shoot([80.05, 1.62, -47.75], [80.13, 1.62, -47.8], [81.4, 1.5, -48.6], 27, 6);
    close();
    this.look(majhi, this.tmp.set(79, 1.4, -44).clone());
    yield* wait(0.8);
    this.look(majhi, hero);
    yield* wait(0.35);
    yield* film.say(majhi, SAYS.afraid);

    const used = new Set<number>();
    while (!used.has(RIGHT)) {
      const answers = ANSWERS.map((one, i) => ({ ...one, used: used.has(i) }));
      this.answered = null;
      screen.set({ part: "menu", answers });
      yield* until(() => this.answered !== null);
      screen.set({ part: "busy", answers: null });
      used.add(this.answered!);
      if (this.answered === RIGHT) break;
      this.feel("doubtful", majhi);
      close();
      yield* film.say(majhi, SAYS.refuse);
      this.feel("worried", majhi);
    }

    this.send(hero, NEARER);
    this.feel("calm", hero);
    film.shoot([82.05, 1.7, -47.4], [81.95, 1.7, -47.5], [80.85, 1.52, -48.35], 34, 4);
    yield* until(() => !this.walks(hero));
    this.face(hero, majhi);
    this.comforts.on = true;
    yield* wait(0.3);
    yield* film.say(hero, SAYS.beside);
    film.shoot([80.0, 1.62, -47.55], [80.1, 1.62, -47.62], [81.35, 1.5, -48.55], 28, 6);
    film.speak(majhi, SAYS.will);
    yield* wait(1.2);
    this.feel("happy", majhi, hero);
    yield* wait(SAYS.will.length - 1);
    film.silence();
    yield* wait(0.5);
    yield* this.close([79.3, -47.6], -1.9);
  }

  protected tidy(): void {
    this.comforts.stop();
  }

  protected hands(dt: number): void {
    touchShoulder(this.hero, "Right", this.majhi, this.comforts.update(dt, 4));
  }
}
