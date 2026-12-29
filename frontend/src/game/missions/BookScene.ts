import * as THREE from "three";
import { AudioManager } from "../../audio/AudioManager";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import { AccountBook, type Clue, type Expense, type Receipt } from "../../world/props/AccountBook";
import type { Point } from "../../world/valopur/plan";
import type { Cycling } from "../Cycling";
import type { Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { useMissions } from "../missionStore";
import { wayTo } from "../steer";
import { type Story, until, wait } from "../story";
import { bangla } from "../styles";
import { TalkScene } from "./TalkScene";
import { SAYS } from "./posterLines";
import { FIRST, PARTS } from "./roofWork";

/** The table in the yard of Mitu's house; its lower edge looks to the west. */
export const BOOK_TABLE: { at: Point; turned: number } = { at: [-51.9, 22.9], turned: -Math.PI / 2 };
const HERO: Point = [-52.75, 22.75];
const FROM: Point = [-54.6, 24.3];
const MITU: Point = [-51.95, 24.05];

/** The words on the receipts: what, and from whom. */
const SHOP = "ভালোপুর লোহা ঘর";
const CARPENTER = "মিস্ত্রির মজুরি";
/** Somebody has put this one between the others. */
const FALSE: Receipt = { what: "টিন (৮টা)", kind: "ভালো টিন", price: 9600, shop: "মতি ট্রেডার্স", line: null };
/** Which receipt lies at which place: the order must not give it away. */
const ORDER = [3, 0, 4, 2, 1];

const FOUND: Record<Clue, string> = {
  letter: "একটা হরফ ভাঙা! পুরোনো সিসার হরফে ছাপা",
  name: "ছাপাখানার নাম ঘষে তুলেছে, তবু \"ভালো… ছাপা…, বাজার\" পড়া যায়",
  corner: "কোনাটা উল্টে আছে, পেছনে অন্য কিছু ছাপা!",
};
const CLUES: Clue[] = ["letter", "name", "corner"];

/** What he has really bought for the roof, as lines of the book. */
function expenses(): Expense[] {
  const bought = useMissions.getState().roof ?? FIRST;
  return PARTS.map(({ id, name, goods }) => {
    const { name: kind, price } = goods[bought[id]];
    return id === "help" ? { what: CARPENTER, kind: "পেরেক মারার কাজ", price } : { what: name, kind, price };
  }).filter(({ price }) => price > 0);
}

/**
 * Mission ঞ, second step: Mitu's account book. The player puts every receipt beside its line,
 * and then finds out from the poster itself where it was printed.
 */
export class BookScene extends TalkScene {
  readonly name = "accounts";
  override readonly ridesIn = true;
  private readonly mitu: Character;
  private readonly cycling: Cycling;
  private readonly book: AccountBook;
  private readonly ray = new THREE.Raycaster();
  /** He bends over the table: one sees it through his eyes. */
  private bent = false;
  private part: "receipts" | "poster" = "receipts";
  private clicked = false;
  private over: number | null = null;
  private line = 0;
  private readonly at = new THREE.Vector2();

  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    mark: THREE.Vector3,
    letter: string,
    folk: Townsfolk,
    cycling: Cycling,
    mitu: Character,
    book: AccountBook,
  ) {
    super(game, hero, screen, mark, letter, folk, [{ body: mitu, seated: false }]);
    this.mitu = mitu;
    this.cycling = cycling;
    this.book = book;
    this.stage.room = 4;
    this.axis.set(-1, 0, 0.5).normalize();
    const [x, z] = BOOK_TABLE.at;
    book.root.position.set(x, game.groundAt(x, z), z);
    book.root.rotation.y = BOOK_TABLE.turned;
  }

  hint(at: THREE.Vector3): string | null {
    const near = this.tmp.subVectors(at, this.marker.root.position).length() < 10;
    return near && this.marker.shown ? "মিতুর হিসাবের খাতা দেখতে লাল চিহ্নের কাছে যাও" : null;
  }

  protected override halt(): void {
    if (this.cycling.busy) this.cycling.halt();
    else super.halt();
  }

  protected override settle(): void {
    if (this.cycling.busy) this.cycling.parkAt(-56.4, 26.6, 0.6);
  }

  protected *visit(): Story {
    const { hero, mitu, screen, film } = this;
    yield* this.open();
    this.prepare();
    film.shoot([-55.9, 1.95, 20.4], [-55.5, 1.9, 20.8], [-52.1, 1.0, 23.5], 44, 5);
    this.send(hero, HERO);
    yield* wait(0.3);
    screen.set({ black: false });
    yield* until(() => !this.walks(hero));
    this.face(hero, mitu);
    yield* wait(0.2);
    yield* this.tell(mitu, hero, SAYS.book, "calm");

    yield* this.match();
    this.feel("surprised", mitu);
    this.portrait(mitu, hero, 7);
    screen.set({ black: false });
    yield* wait(0.3);
    yield* film.say(mitu, SAYS.false);
    this.feel("worried", mitu);
    yield* this.tell(hero, mitu, SAYS.aside, "doubtful");

    yield* this.search();
    this.feel("angry", hero);
    this.face(hero, mitu);
    this.portrait(hero, mitu, 4);
    screen.set({ black: false });
    yield* wait(0.35);
    yield* film.say(hero, SAYS.go);
    yield* wait(0.2);
    yield* this.close([-54.2, 24.6], 0.4);
  }

  /** Behind the black picture. */
  private prepare(): void {
    const { hero, mitu } = this;
    this.put(mitu, MITU, wayTo(this.on(MITU), this.on(HERO)));
    this.put(hero, FROM, wayTo(this.on(FROM), this.on(HERO)));
    this.look(mitu, hero);
    this.look(hero, mitu);
    this.fold(mitu);
    this.feel("calm", hero, mitu);
    this.layBook();
  }

  private layBook(): void {
    const { book } = this;
    const lines = expenses();
    const all: Receipt[] = lines.map((expense, line) => ({
      ...expense,
      line,
      shop: expense.what === CARPENTER ? "হাতে লেখা রসিদ" : SHOP,
    }));
    all.push(FALSE);
    const order = ORDER.filter((i) => i < all.length);
    book.lay(lines, order.map((i) => all[i]));
    this.receipts = order.map((i) => all[i]);
    book.root.visible = true;
  }
  private receipts: Receipt[] = [];

  /** The player looks at the table himself, or the film goes on. Ends in a black picture or begins in one. */
  private *bend(on: boolean): Story {
    const { screen } = this;
    screen.set({ part: "busy", hint: null, black: true });
    yield* wait(0.5);
    this.bent = on;
    this.clicked = false;
    this.over = null;
    screen.set({ film: !on });
  }

  /** For every line of the book the right receipt. */
  private *match(): Story {
    const { screen, book } = this;
    const lines = expenses();
    yield* this.bend(true);
    this.part = "receipts";
    this.line = 0;
    book.show(0, null);
    screen.set({ black: false, part: "menu" });
    while (this.line < lines.length) {
      const { what, kind, price } = lines[this.line];
      const count = `${bangla(this.line)}/${bangla(lines.length)}`;
      screen.set({ hint: `হলুদ লাইনের রসিদে ক্লিক করো: ${what}, ${kind}, ${bangla(price)} টাকা · ${count}` });
      yield* until(() => this.clicked);
      this.clicked = false;
      const i = this.receiptAt();
      if (i === null) continue;
      if (this.receipts[i].line === this.line) {
        book.stick(i);
        AudioManager.get().playEffect("paper.mp3", 0.6);
        this.line += 1;
        this.over = null;
        book.show(this.line < lines.length ? this.line : null, null);
        yield* wait(0.6);
      } else {
        const wrong = this.receipts[i];
        const why = wrong.what === what ? "দাম মেলে না, ভালো করে দেখো" : "এটা অন্য জিনিসের রসিদ";
        screen.set({ hint: `${wrong.what}, ${bangla(wrong.price)} টাকা: ${why}` });
        yield* wait(1.5);
      }
      this.clicked = false;
    }
    screen.set({ hint: "সব হিসাব মিলেছে, কিন্তু একটা রসিদ বেশি!" });
    yield* wait(2.2);
    yield* this.bend(false);
  }

  /** Three clues on the poster, then its back. */
  private *search(): Story {
    const { screen, book, film, mitu } = this;
    yield* this.bend(true);
    this.part = "poster";
    book.layPoster();
    screen.set({ black: false, part: "menu" });
    const found: Clue[] = [];
    while (found.length < CLUES.length) {
      const count = `${bangla(found.length)}/${bangla(CLUES.length)}`;
      screen.set({ hint: `পোস্টারটা কোথায় ছাপা? ভালো করে দেখে তিনটা সূত্রে ক্লিক করো · ${count}` });
      yield* until(() => this.clicked);
      this.clicked = false;
      const clue = this.clueAt();
      if (clue === undefined) continue;
      if (clue && !found.includes(clue)) {
        found.push(clue);
        book.ring(found);
        screen.set({ hint: FOUND[clue] });
        yield* wait(2.4);
      } else {
        screen.set({ hint: clue ? "এটা আগেই পেয়েছ" : "এখানে কিছু নেই। ভাঙা হরফ, নিচের ছোট লেখা আর কোনাগুলো দেখো" });
        yield* wait(1.6);
      }
      this.clicked = false;
    }
    screen.set({ part: "busy", hint: null, film: true });
    AudioManager.get().playEffect("paper.mp3", 0.7);
    for (let t = 0; t < 0.9; t += yield) book.flip(THREE.MathUtils.smootherstep(t / 0.9, 0, 1));
    book.flip(1);
    yield* wait(0.5);
    yield* film.say(mitu, SAYS.clue);
    screen.set({ black: true });
    yield* wait(0.5);
    this.bent = false;
  }

  // ---- the mouse ----

  point(x: number, y: number): boolean {
    this.at.set(x, y);
    if (!this.bent) return false;
    if (this.part === "poster") return this.clueAt() !== undefined;
    const i = this.receiptAt();
    if (i !== this.over) {
      this.over = i;
      this.book.show(this.line, i);
    }
    return i !== null;
  }

  pick(x: number, y: number): void {
    this.at.set(x, y);
    if (this.bent && this.screen.view.part === "menu") this.clicked = true;
  }

  private aim(): THREE.Raycaster {
    this.ray.setFromCamera(this.at, this.game.camera);
    return this.ray;
  }

  private receiptAt(): number | null {
    return this.book.receiptUnder(this.aim());
  }

  private clueAt(): Clue | null | undefined {
    return this.book.clueUnder(this.aim());
  }

  override finish(dt: number): void {
    super.finish(dt);
    if (!this.running) return;
    this.book.update(dt);
    if (!this.bent) return;
    const { camera } = this.game;
    const { x, y, z } = this.book.root.position;
    const top = y + AccountBook.HIGH;
    const far = this.part === "poster" ? 1.22 : 0.98;
    // he stands on the side of the lower edge, to the west
    camera.position.set(x - far * 0.24, top + far, z);
    camera.up.set(1, 0, 0);
    camera.lookAt(x - 0.01, top, z);
    camera.up.set(0, 1, 0);
    camera.updateMatrixWorld();
    this.game.setLens(42);
    this.game.filmLight = 0.96;
  }

  protected override tidy(): void {
    this.bent = false;
    this.book.root.visible = false;
  }
}
