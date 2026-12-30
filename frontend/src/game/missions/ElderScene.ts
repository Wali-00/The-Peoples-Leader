import type * as THREE from "three";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import type { Cycling } from "../Cycling";
import type { Answer, Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { type Story, until, wait } from "../story";
import { CallScene } from "./CallScene";
import { Action } from "./FilmScene";
import type { PeaceCrew } from "./PeaceCrew";
import { touchShoulder } from "./gestures";
import { type Elder, PERSUASIONS } from "./peace";

/** Mission ঠ, first step: one of the two old people has heard bad rumours, and Shanto wins him for the march. */
export class ElderScene extends CallScene {
  readonly name = "elder";
  private readonly elder: Elder;
  private readonly crew: PeaceCrew;
  private readonly wanted: () => boolean;
  private readonly won: () => void;
  private readonly comforts = new Action();
  private answered: number | null = null;

  /** wanted = he has not promised to come yet; won = now he has. */
  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    mark: THREE.Vector3,
    letter: string,
    folk: Townsfolk,
    cycling: Cycling,
    elder: Elder,
    body: Character,
    crew: PeaceCrew,
    wanted: () => boolean,
    won: () => void,
  ) {
    super(game, hero, screen, mark, letter, folk, cycling, body, PERSUASIONS[elder].call);
    this.elder = elder;
    this.crew = crew;
    this.wanted = wanted;
    this.won = won;
  }

  override get called(): boolean {
    return this.wanted();
  }

  override answer(i: number): void {
    const { view } = this.screen;
    if (view.part === "menu" && !view.answers?.[i].used) this.answered = i;
  }

  protected override *visit(): Story {
    if (!this.crew.loaded) {
      this.holdsHero = true;
      this.screen.set({ part: "busy", shop: this.name, hint: null, black: true });
      void this.crew.load();
      yield* until(() => this.crew.loaded);
    }
    yield* super.visit();
  }

  /** What Shanto says has to answer the rumour; anything else only makes it worse. */
  protected override *more(): Story {
    const { hero, body, screen } = this;
    const { answers, right, said, refuses, agrees } = PERSUASIONS[this.elder];
    const used = new Set<number>();
    while (!used.has(right)) {
      const list: Answer[] = answers.map((text, i) => ({ text, used: used.has(i) }));
      this.answered = null;
      this.portrait(body, hero, 30);
      screen.set({ part: "menu", answers: list });
      yield* until(() => this.answered !== null);
      const chosen = this.answered!;
      screen.set({ part: "busy", answers: null });
      used.add(chosen);
      if (chosen === right) break;
      this.feel("worried", hero);
      yield* this.tell(body, hero, refuses, "doubtful");
    }
    this.comforts.on = true;
    this.feel("curious", body);
    yield* this.tell(hero, body, said, "calm");
    this.feel("happy", hero);
    yield* this.tell(body, hero, agrees, "happy");
    this.comforts.on = false;
    this.pair(hero, body, 2.7, 36, 3);
    yield* wait(0.7);
  }

  protected override goOn(): void {
    this.won();
  }

  protected override tidy(): void {
    super.tidy();
    this.comforts.stop();
  }

  protected override hands(dt: number): void {
    super.hands(dt);
    touchShoulder(this.hero, "Right", this.body, this.comforts.update(dt, 4));
  }
}
