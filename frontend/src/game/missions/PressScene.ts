import type * as THREE from "three";
import { AudioManager } from "../../audio/AudioManager";
import type { Game } from "../../engine/Game";
import type { Player } from "../../entities/Player";
import type { PrintShop } from "../../world/bazaar/PrintShop";
import type { Point } from "../../world/valopur/plan";
import type { Cycling } from "../Cycling";
import type { Answer, Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { type Story, until, wait } from "../story";
import { EAST, SOUTH } from "../villagers";
import type { Line } from "./Film";
import { Action } from "./FilmScene";
import type { PosterCrew } from "./PosterCrew";
import { TalkScene } from "./TalkScene";
import { touchShoulder } from "./gestures";
import { SAYS } from "./posterLines";

/** The old printer works at his machine; Shanto comes in from the road. */
const WORKS: Point = [39.35, -2.35];
const PRINTER: Point = [38.95, -1.35];
const FROM: Point = [38.75, 1.7];
const HERO: Point = [38.82, -0.6];

/** What Shanto can say to a man who is afraid; only the last one opens his mouth. */
const ANSWERS: { say: Line; back: Line }[] = [
  { say: SAYS.threat, back: SAYS.threatened },
  { say: SAYS.accuse, back: SAYS.accused },
  { say: SAYS.gentle, back: SAYS.opens },
];
const RIGHT = 2;
/** In the house the picture is brighter. */
const INSIDE = 1.35;

/** Mission ঞ, third step: the printer in the bazaar is afraid, and tells the truth only to a friend. */
export class PressScene extends TalkScene {
  readonly name = "press";
  override readonly ridesIn = true;
  private readonly crew: PosterCrew;
  private readonly cycling: Cycling;
  private readonly shop: PrintShop;
  private readonly comforts = new Action();
  private answered: number | null = null;
  /** The machine runs. */
  private works = false;

  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    mark: THREE.Vector3,
    letter: string,
    folk: Townsfolk,
    cycling: Cycling,
    crew: PosterCrew,
    shop: PrintShop,
  ) {
    super(game, hero, screen, mark, letter, folk, [{ body: crew.printer, seated: false, stranger: true }]);
    this.crew = crew;
    this.cycling = cycling;
    this.shop = shop;
    this.stage.room = 4;
    // the counter stands to the west, the camera has room in the east
    this.axis.set(1, 0, 0.15).normalize();
  }

  hint(at: THREE.Vector3): string | null {
    const near = this.tmp.subVectors(at, this.marker.root.position).length() < 9;
    return near && this.marker.shown ? "ছাপাখানার ভেতরে লাল চিহ্নের কাছে যাও" : null;
  }

  override answer(i: number): void {
    const { view } = this.screen;
    if (view.part === "menu" && !view.answers?.[i].used) this.answered = i;
  }

  protected override halt(): void {
    if (this.cycling.busy) this.cycling.halt();
    else super.halt();
  }

  protected override settle(): void {
    if (this.cycling.busy) this.cycling.parkAt(42.6, 5.2, 1.4);
  }

  protected *visit(): Story {
    const { hero, crew, film, screen, shop } = this;
    const { printer } = crew;
    yield* this.open();
    void crew.load();
    yield* until(() => crew.loaded);
    crew.show(printer);
    this.put(printer, WORKS, EAST);
    this.put(hero, FROM, Math.PI);
    this.look(printer, shop.press.root.getWorldPosition(this.tmp).clone().setY(0.95));
    this.look(hero, printer);
    this.feel("calm", hero, printer);
    this.works = true;
    // the machine first, he comes in behind it
    film.shoot([41.0, 1.8, -3.6], [40.85, 1.78, -3.5], [38.9, 0.95, -0.9], 60, 5, INSIDE);
    yield* wait(0.3);
    screen.set({ black: false });
    yield* wait(0.9);
    this.send(hero, HERO);
    yield* until(() => !this.walks(hero));
    // the machine stops
    this.works = false;
    this.feel("worried", printer);
    this.send(printer, PRINTER);
    yield* until(() => !this.walks(printer));
    this.face(printer, hero);
    this.face(hero, printer);
    yield* wait(0.3);
    yield* this.tell(hero, printer, SAYS.ask, "calm");
    yield* this.tell(printer, hero, SAYS.closed, "worried");

    yield* this.talk();
    yield* this.tell(printer, hero, SAYS.tonight, "worried");
    this.comforts.on = false;
    yield* this.tell(hero, printer, SAYS.watch, "angry");
    yield* wait(0.3);
    yield* this.close([39.2, 3.2], SOUTH);
  }

  /** The player finds out what helps a man who is afraid. */
  private *talk(): Story {
    const { hero, crew, screen } = this;
    const { printer } = crew;
    const used = new Set<number>();
    while (!used.has(RIGHT)) {
      const answers: Answer[] = ANSWERS.map(({ say }, i) => ({ text: say.text, used: used.has(i) }));
      this.answered = null;
      this.portrait(printer, hero, 30);
      screen.set({ part: "menu", answers });
      yield* until(() => this.answered !== null);
      const said = this.answered!;
      screen.set({ part: "busy", answers: null });
      used.add(said);
      const { say, back } = ANSWERS[said];
      const helps = said === RIGHT;
      this.comforts.on = helps;
      this.feel(helps ? "sad" : "worried", printer);
      yield* this.tell(hero, printer, say, helps ? "calm" : "angry");
      this.feel(helps ? "calm" : "doubtful", hero);
      yield* this.tell(printer, hero, back, helps ? "worried" : said === 0 ? "angry" : "sad");
    }
  }

  protected override portrait(...[who, other, seconds, fov]: Parameters<TalkScene["portrait"]>): void {
    super.portrait(who, other, seconds, fov, INSIDE);
  }

  protected override tidy(): void {
    this.comforts.stop();
    this.works = false;
    this.shop.press.speed = 0;
    AudioManager.get().playNearby("press.mp3", 0);
    this.crew.show();
  }

  protected override hands(dt: number): void {
    const { press } = this.shop;
    press.speed += ((this.works ? 1 : 0) - press.speed) * Math.min(1, dt * 2.4);
    AudioManager.get().playNearby("press.mp3", press.speed * 0.5);
    touchShoulder(this.hero, "Right", this.crew.printer, this.comforts.update(dt, 4));
  }
}
