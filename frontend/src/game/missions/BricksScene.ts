import * as THREE from "three";
import { AudioManager } from "../../audio/AudioManager";
import type { Game } from "../../engine/Game";
import type { Player } from "../../entities/Player";
import type { TestBricks } from "../../world/props/TestBricks";
import type { WorkSite } from "../../world/props/WorkSite";
import type { Point } from "../../world/valopur/plan";
import type { Cycling } from "../Cycling";
import type { Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { useMissions } from "../missionStore";
import { type Story, until, wait } from "../story";
import type { BribeCrew } from "./BribeCrew";
import { SITES } from "./DecideScene";
import { Action } from "./FilmScene";
import { TalkScene } from "./TalkScene";
import { BRICKS } from "./bribe";
import { SAYS } from "./bribeLines";
import { BLOWS, TEST, holdBricks, lifted } from "./knocking";

const [SOUTH, EAST, WEST] = [0, Math.PI / 2, -Math.PI / 2];
/** Everybody as the board sees them: metres to the east and to the south of it. */
const HERO = { from: [-1.75, 4.4], at: [-1.75, 0.95] } as const;
const MASON = [-3.0, 1.45] as const;
const CONTRACTOR = [-0.45, 1.65] as const;
/** What the player can do with a brick in his hands. */
const [AGAIN, GOOD] = [0, 1];
const ANSWERS = ["আবার ঠোকো", "ভালো ইট, টন টন করে বাজে", "খারাপ ইট, ভোঁতা শব্দ"];
const NUMBERS = ["প্রথম", "দ্বিতীয়", "তৃতীয়", "চতুর্থ", "শেষ"];

/** Mission থ, first step: Shanto knocks bricks against each other and hears which ones are bad. */
export class BricksScene extends TalkScene {
  readonly name = "bricks";
  override readonly ridesIn = true;
  private readonly cycling: Cycling;
  private readonly crew: BribeCrew;
  private readonly bricks: TestBricks;
  private readonly site: WorkSite;
  private readonly nightfall: () => Promise<void>;
  private readonly holds = new Action();
  private answered: number | null = null;
  /** Seconds since a test began, and how many of its blows one has heard. */
  private time = TEST;
  private blows = BLOWS.length;
  private good = true;

  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    mark: THREE.Vector3,
    letter: string,
    folk: Townsfolk,
    cycling: Cycling,
    crew: BribeCrew,
    bricks: TestBricks,
    site: WorkSite,
    nightfall: () => Promise<void>,
  ) {
    super(game, hero, screen, mark, letter, folk, [
      { body: crew.contractor, seated: false, stranger: true },
      { body: crew.mason, seated: false, stranger: true },
    ]);
    this.cycling = cycling;
    this.crew = crew;
    this.bricks = bricks;
    this.site = site;
    this.nightfall = nightfall;
    this.stage.room = 5;
    this.axis.set(0, 0, 1);
  }

  hint(at: THREE.Vector3): string | null {
    const near = this.tmp.subVectors(at, this.marker.root.position).length() < 10;
    return near && this.marker.shown ? "ইট পরখ করতে লাল চিহ্নের কাছে যাও" : null;
  }

  override answer(i: number): void {
    if (this.screen.view.part === "menu") this.answered = i;
  }

  protected override halt(): void {
    if (this.cycling.busy) this.cycling.halt();
    else super.halt();
  }

  protected override settle(): void {
    if (this.cycling.busy) this.cycling.parkAt(...SITES[useMissions.getState().built ?? "bridge"].parking);
  }

  // ---- the story ----

  protected *visit(): Story {
    const { crew } = this;
    yield* this.open();
    yield* until(() => crew.loaded);
    yield* this.complaint();
    yield* this.test();
    yield* this.sendsBack();
    yield* this.pass("সন্ধ্যায়", () => this.nightfall());
    const [x, z] = this.beside(0.6, 3);
    yield* this.close([x, z], SOUTH);
  }

  private *complaint(): Story {
    const { hero, screen, film, crew } = this;
    const { contractor, mason } = crew;
    crew.show(contractor, mason);
    this.put(mason, this.beside(...MASON), EAST);
    this.put(contractor, this.beside(...CONTRACTOR), WEST);
    this.put(hero, this.beside(...HERO.from), Math.PI);
    for (const who of [mason, contractor]) this.face(who, hero);
    this.look(hero, mason);
    this.fold(contractor);
    this.feel("worried", mason);
    this.feel("happy", contractor);
    this.feel("calm", hero);
    this.shoot([-4.1, 2.3, 6.4], [-3.9, 2.25, 6.1], [-1.2, 1.0, 0.9], 44, 5);
    this.send(hero, this.beside(...HERO.at));
    yield* wait(0.3);
    screen.set({ black: false });
    yield* until(() => !this.walks(hero));
    this.face(hero, mason);
    yield* wait(0.3);
    yield* this.tell(mason, hero, SAYS.dust, "worried");
    this.look(hero, contractor);
    yield* this.tell(contractor, hero, SAYS.some, "happy");
    film.silence();
  }

  /** One brick after the other; a wrong answer, and he hears it once more. */
  private *test(): Story {
    const { hero, screen, crew, bricks, holds } = this;
    this.put(hero, this.beside(...HERO.at), SOUTH);
    this.face(hero, this.on(this.beside(HERO.at[0], HERO.at[1] + 5)));
    this.still(hero);
    this.feel("curious", hero);
    this.look(crew.contractor, hero);
    this.look(crew.mason, hero);
    this.good = BRICKS[0];
    bricks.take(this.good);
    bricks.root.visible = true;
    holds.on = true;
    holds.far = 1;
    this.shoot([-1.35, 1.72, 2.35], [-1.38, 1.7, 2.3], [-1.75, 1.3, 1.1], 40, 60, 1.3);
    yield* wait(0.5);
    for (let i = 0; i < BRICKS.length; i++) {
      let help: string | null = null;
      this.good = BRICKS[i];
      bricks.take(this.good);
      yield* this.knock();
      for (;;) {
        this.answered = null;
        screen.set({
          part: "menu",
          hint: help,
          ask: `${NUMBERS[i]} ইট: শব্দটা কেমন?`,
          answers: ANSWERS.map((text) => ({ text, used: false })),
        });
        yield* until(() => this.answered !== null);
        const said = this.answered!;
        screen.set({ part: "busy", ask: null, answers: null, hint: null });
        help = null;
        if (said !== AGAIN && (said === GOOD) === this.good) break;
        if (said !== AGAIN) help = "কান পেতে শোনো। ভালো ইট টন টন করে বাজে, খারাপ ইট থেকে গুঁড়া ঝরে";
        screen.set({ hint: help });
        yield* this.knock();
      }
      const last = i === BRICKS.length - 1;
      screen.set({ hint: this.good ? "ঠিক, এটা ভালো ইট" : "ঠিক, এটা খারাপ ইট" });
      yield* wait(last ? 0.9 : 0.6);
    }
    screen.set({ hint: null });
  }

  /** Two blows, and what one hears. */
  private *knock(): Story {
    this.time = 0;
    this.blows = 0;
    yield* until(() => this.time >= TEST);
    yield* wait(0.15);
  }

  private *sendsBack(): Story {
    const { hero, crew, bricks, holds } = this;
    const { contractor, mason } = crew;
    holds.stop();
    bricks.root.visible = false;
    this.put(hero, this.beside(...HERO.at), EAST);
    this.face(hero, contractor);
    this.face(contractor, hero);
    this.unfold(contractor);
    this.feel("worried", contractor);
    this.feel("happy", mason);
    yield* this.tell(hero, contractor, SAYS.back, "angry");
    this.feel("angry", hero);
    this.portrait(contractor, hero, 3, 29);
    this.feel("scornful", contractor);
    yield* wait(1.5);
  }

  // ---- small things ----

  /** A point beside the board, wherever that stands. */
  private beside(dx: number, dz: number): Point {
    const { x, z } = this.site.root.position;
    return [x + dx, z + dz];
  }

  private shoot(...[from, to, look, fov, length, light]: Parameters<TalkScene["film"]["shoot"]>): void {
    const { x, y, z } = this.site.root.position;
    const at = ([a, b, c]: readonly number[]): [number, number, number] => [x + a, y + b, z + c];
    this.film.shoot(at(from), at(to), at(look), fov, length, light);
  }

  protected override tidy(): void {
    this.holds.stop();
    this.time = TEST;
    this.blows = BLOWS.length;
    this.bricks.root.visible = false;
    this.crew.show();
    this.screen.set({ ask: null, answers: null, hint: null });
  }

  protected override hands(dt: number): void {
    const { hero, bricks } = this;
    if (!bricks.root.visible) return;
    this.time += dt;
    while (this.blows < BLOWS.length && this.time >= BLOWS[this.blows]) {
      this.blows++;
      AudioManager.get().playEffect(this.good ? "ring.mp3" : "thud.mp3", this.good ? 0.75 : 1);
      bricks.knock();
    }
    holdBricks(hero, bricks, lifted(this.time), this.holds.update(dt, 6));
    hero.pose.lookAt(bricks.lower.position, hero.root.rotation.y, 0.55);
    bricks.update(dt);
  }
}
