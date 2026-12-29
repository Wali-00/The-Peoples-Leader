import * as THREE from "three";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import { ENTRIES, type Fault, type ReliefBook } from "../../world/props/ReliefBook";
import type { Point } from "../../world/valopur/plan";
import type { Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { type Story, until, wait } from "../story";
import { bangla } from "../styles";
import { SOUTH } from "../villagers";
import type { ReliefCrew } from "./ReliefCrew";
import { TalkScene } from "./TalkScene";
import { SAYS } from "./reliefLines";

/** The secretary on his chair, and Shanto at the end of his table. */
const SECRETARY: Point = [30.4, -39.22];
const FROM: Point = [32.2, -37.2];
const HERO: Point = [32.05, -38.75];
/** The open book on the table. */
const BOOK = { x: 30.37, z: -38.42 };
const TABLE_HIGH = 0.79;
const ALL = 3;

/** What he has found out, in words. */
const FOUND: Record<Fault, string> = {
  dead: "আবদুল গফুর তো মারা গেছেন! তার নামেও চাল উঠেছে",
  thumb: "তিনজনের নামে একই আঙুলের টিপসই!",
  sign: "জমিলা দাদি সই করতে জানেন না। এই সই নকল",
};

/**
 * Mission ছ, second step: the secretary shows him the book of the relief. The player looks at
 * it himself and clicks on the lines in which something is wrong.
 */
export class RegisterScene extends TalkScene {
  readonly name = "register";
  private readonly crew: ReliefCrew;
  private readonly book: ReliefBook;
  /** Those who sit in the office on other days. */
  private readonly usual: Character[];
  private readonly found = new Set<Fault>();
  /** The line that the player has clicked, or the one under the mouse. */
  private clicked: number | null = null;
  private over: number | null = null;
  /** He bends over the book: one sees it through his eyes. */
  private bent = false;
  private readonly ray = new THREE.Raycaster();

  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    mark: THREE.Vector3,
    letter: string,
    folk: Townsfolk,
    crew: ReliefCrew,
    book: ReliefBook,
    usual: Character[],
  ) {
    super(game, hero, screen, mark, letter, folk, [{ body: crew.secretary, seated: true, stranger: true }]);
    this.crew = crew;
    this.book = book;
    this.usual = usual;
    this.stage.room = 3.4;
    this.axis.set(0, 0, 1);
    book.root.position.set(BOOK.x, mark.y + TABLE_HIGH, BOOK.z);
  }

  hint(at: THREE.Vector3): string | null {
    const near = this.tmp.subVectors(at, this.marker.root.position).length() < 12;
    return near && this.marker.shown ? "সচিব সাহেবের ঘরে লাল চিহ্নের কাছে যাও" : null;
  }

  protected *visit(): Story {
    const { hero, film, screen, crew, folk } = this;
    const { secretary } = crew;
    yield* this.open();
    void crew.load();
    yield* until(() => crew.loaded);
    crew.show(secretary);
    for (const body of this.usual) folk.hide(body);
    this.put(secretary, SECRETARY, SOUTH);
    secretary.play("sit", 0);
    this.lies(secretary);
    this.put(hero, FROM, Math.PI);
    this.look(secretary, hero);
    this.look(hero, secretary);
    this.feel("doubtful", secretary);
    this.feel("calm", hero);
    film.shoot([28.9, 2.1, -36.1], [29.0, 2.05, -36.25], [31.2, 1.5, -39], 50, 5);
    this.send(hero, HERO);
    yield* wait(0.3);
    screen.set({ black: false });
    yield* until(() => !this.walks(hero));
    this.face(hero, secretary);
    yield* wait(0.3);
    this.onHim(hero);
    yield* wait(0.2);
    yield* film.say(hero, SAYS.book);
    this.onHim(secretary);
    this.feel("scornful", secretary);
    yield* wait(0.3);
    yield* film.say(secretary, SAYS.fine);

    yield* this.search();

    this.feel("worried", secretary);
    this.feel("angry", hero);
    this.onHim(hero);
    yield* wait(0.35);
    screen.set({ black: false });
    yield* wait(0.3);
    yield* film.say(hero, SAYS.three);
    this.onHim(secretary);
    yield* wait(0.4);
    yield* film.say(secretary, SAYS.ask);
    this.onHim(hero);
    this.feel("doubtful", hero);
    yield* wait(1.1);
    yield* this.close([32, -36.6], 0);
  }

  /** The face of one of the two across the corner of the table. */
  private onHim(who: Character): void {
    if (who === this.hero) this.film.shoot([30.75, 2.07, -38.05], [30.8, 2.07, -38.1], [32.02, 2.0, -38.76], 29, 6);
    else this.film.shoot([31.35, 1.83, -37.95], [31.3, 1.82, -38.0], [30.42, 1.68, -39.1], 33, 6);
  }

  /** Now the player reads the book himself. */
  private *search(): Story {
    const { screen, book, found } = this;
    screen.set({ black: true });
    yield* wait(0.5);
    found.clear();
    this.clicked = this.over = null;
    book.show(found, null);
    book.root.visible = true;
    this.bent = true;
    screen.set({ black: false, film: false, part: "menu" });
    while (found.size < ALL) {
      const count = `${bangla(found.size)}/${bangla(ALL)}`;
      screen.set({ hint: `খাতার ভুল লাইনে ক্লিক করো: মরা মানুষ, এক আঙুলের ছাপ, নকল সই · ${count}` });
      yield* until(() => this.clicked !== null);
      const { fault, name } = ENTRIES[this.clicked!];
      this.clicked = null;
      if (fault && !found.has(fault)) {
        found.add(fault);
        book.show(found, this.over);
        screen.set({ hint: FOUND[fault] });
        yield* wait(2.6);
      } else {
        screen.set({ hint: fault ? "এটা আগেই ধরা পড়েছে" : `${name}: এই লাইনে কোনো ভুল নেই` });
        yield* wait(1.4);
      }
      this.clicked = null;
    }
    screen.set({ part: "busy", hint: null, black: true });
    yield* wait(0.5);
    this.bent = false;
    screen.set({ film: true });
  }

  point(x: number, y: number): boolean {
    const line = this.lineAt(x, y);
    if (line !== this.over) {
      this.over = line;
      this.book.show(this.found, line);
    }
    return line !== null;
  }

  pick(x: number, y: number): void {
    if (this.bent && this.screen.view.part === "menu") this.clicked = this.lineAt(x, y);
  }

  private lineAt(x: number, y: number): number | null {
    this.ray.setFromCamera(new THREE.Vector2(x, y), this.game.camera);
    return this.book.lineUnder(this.ray);
  }

  override finish(dt: number): void {
    super.finish(dt);
    if (!this.running || !this.bent) return;
    const { camera } = this.game;
    const { x, y, z } = this.book.root.position;
    camera.position.set(x, y + 0.6, z + 0.17);
    camera.lookAt(x, y, z + 0.012);
    camera.updateMatrixWorld();
    this.game.setLens(42);
    this.game.filmLight = 0.94;
  }

  protected override tidy(): void {
    this.bent = false;
    this.book.root.visible = false;
    this.stands(this.crew.secretary);
    this.crew.show();
    for (const body of this.usual) this.folk.bringHome(body);
  }
}
