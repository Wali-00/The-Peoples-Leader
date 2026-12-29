import * as THREE from "three";
import { AudioManager } from "../../audio/AudioManager";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import type { Hammer } from "../../world/props/Hammer";
import { ROWS, type RoofGround, SHEETS } from "../../world/props/RoofGround";
import type { Point } from "../../world/valopur/plan";
import type { Cycling } from "../Cycling";
import type { Nailing, Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { explain } from "../learned";
import { useMissions } from "../missionStore";
import { type Story, until, wait } from "../story";
import type { RoofCrew } from "./RoofCrew";
import { TalkScene } from "./TalkScene";
import { kneel, press, strike } from "./hammering";
import { climb } from "./onLadder";
import { SAYS } from "./roofLines";

/** The teacher holds the ladder, and Shanto comes to it. */
const TEACHER: Point = [-18.95, -56.35];
const HERO: Point = [-18.45, -55.6];
const WEST = -Math.PI / 2;
/** One sees him climb so high, in metres, so many seconds. */
const CLIMB = { high: 1.75, seconds: 4.2 };
/** He kneels so far below the nail, and below the lower edge of a sheet that he pushes into its place. */
const KNEELS = { nail: 0.66, sheet: 3.92 };
const EDGE = 3.25;
/** Metres that the sheet moves to each side while it hangs over its place. */
const SWAYS = 0.7;
/** Seconds the needle needs from one side to the other, and half the width of the green part. */
const NEEDLE = { sheet: 1.7, nail: 1.3 };
const GREEN = { sheet: 0.1, nail: 0.105, helped: 0.165 };
/** Strokes until a nail is in the wood. */
const STROKES = 3;

/** Mission ঝ, fifth step: on the roof of the school Shanto puts the sheets into their places and nails them. */
export class RoofScene extends TalkScene {
  readonly name = "nailing";
  override readonly ridesIn = true;
  private readonly teacher: Character;
  private readonly crew: RoofCrew;
  private readonly roof: RoofGround;
  private readonly hammer: Hammer;
  private readonly cycling: Cycling;
  /** What his body does now. */
  private does: "stands" | "climbs" | "lays" | "nails" = "stands";
  private climbed = 0;
  private sheet = 0;
  private row = 0;
  /** How far the sheet is from its place, in metres to the north, and above it. */
  private readonly hangs = { beside: 0, high: 0 };
  /** How high the hammer is, 0..1, how deep the nail is, and how far beside it he strikes. */
  private raised = 0.7;
  private deep = 0;
  private aside = 0;
  private bent = 0;
  private helped = false;

  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    mark: THREE.Vector3,
    letter: string,
    folk: Townsfolk,
    cycling: Cycling,
    teacher: Character,
    crew: RoofCrew,
    roof: RoofGround,
    hammer: Hammer,
  ) {
    super(game, hero, screen, mark, letter, folk, [
      { body: teacher, seated: false },
      { body: crew.villager, seated: false, stranger: true },
    ]);
    this.cycling = cycling;
    this.teacher = teacher;
    this.crew = crew;
    this.roof = roof;
    this.hammer = hammer;
    this.marker.reach = 1.4;
    this.stage.room = 4;
    this.axis.set(0.5, 0, 1).normalize();
  }

  hint(at: THREE.Vector3): string | null {
    const near = this.tmp.subVectors(at, this.marker.root.position).length() < 10;
    return near && this.marker.shown ? "ছাদে উঠতে মইয়ের সামনে লাল চিহ্নে দাঁড়াও" : null;
  }

  protected override halt(): void {
    if (this.cycling.busy) this.cycling.halt();
    else super.halt();
  }

  protected override settle(): void {
    if (this.cycling.busy) this.cycling.parkAt(-14.4, -52.6, -0.3);
  }

  // ---- the story ----

  protected *visit(): Story {
    const { screen, crew, roof } = this;
    yield* this.open();
    yield* until(() => crew.loaded);
    const work = useMissions.getState().roof!;
    this.helped = work.help === 1;
    this.bent = 0;
    this.sheet = this.row = 0;
    roof.set("works");
    yield* this.goesUp();
    screen.set({ film: false, part: "walk" });
    for (this.sheet = 0; this.sheet < SHEETS; this.sheet++) {
      yield* this.putSheet();
      // from the lower edge up to the ridge
      for (this.row = ROWS.length - 1; this.row >= 0; this.row--) yield* this.driveNail();
    }
    useMissions.getState().build({ ...work, bent: this.bent });
    yield* this.looksAtIt();
    yield* this.close(HERO, -WEST);
  }

  /** The teacher holds the ladder, and Shanto climbs it. */
  private *goesUp(): Story {
    const { hero, teacher, crew, film, screen } = this;
    this.put(hero, [-17.3, -55.1], WEST);
    this.put(teacher, TEACHER, WEST + 0.9);
    if (this.helped) {
      crew.show(crew.villager);
      this.put(crew.villager, [-17.0, -56.3], WEST);
      this.face(crew.villager, hero);
    } else crew.show();
    this.look(teacher, hero);
    this.feel("worried", teacher);
    this.feel("calm", hero);
    film.shoot([-15.1, 1.9, -52.6], [-15.4, 1.85, -52.9], [-19.0, 1.6, -55.8], 46, 5);
    this.send(hero, HERO);
    yield* wait(0.3);
    screen.set({ black: false });
    yield* until(() => !this.walks(hero));
    this.face(hero, teacher);
    yield* this.tell(teacher, hero, SAYS.ladder, "worried");
    this.lies(hero);
    this.look(hero, null);
    hero.play("idle", 0);
    hero.lying = true;
    this.does = "climbs";
    this.climbed = 0;
    film.shoot([-16.2, 1.5, -53.2], [-16.3, 2.2, -53.3], [-19.3, 2.1, -55.6], 44, CLIMB.seconds);
    for (let t = 0; t < CLIMB.seconds; t += yield) {
      this.climbed = (t / CLIMB.seconds) * CLIMB.high;
      if (t > CLIMB.seconds - 0.5) screen.set({ black: true });
    }
    this.hammer.root.visible = true;
    hero.play("crouch", 0);
    if (!this.helped) return;
    const { villager } = crew;
    this.lies(villager);
    villager.lying = true;
    villager.play("crouch", 0);
  }

  /** He pushes a sheet to and fro over its place until the player lets it down. */
  private *putSheet(): Story {
    const { roof, hangs, sheet, film, screen } = this;
    this.does = "lays";
    hangs.high = 0.1;
    this.hammer.root.visible = false;
    const green = { at: 0.35 + Math.random() * 0.3, half: GREEN.sheet };
    const [from, to, look] = [roof.point(sheet, -2.1, -0.3, 1.7), roof.point(sheet, -1.9, -0.2, 1.65), roof.point(sheet, 0, 2.3, 0.35)];
    film.shoot(from.toArray(), to.toArray(), look.toArray(), 52, 6);
    screen.set({ black: false });
    for (;;) {
      const off = yield* this.aim("sheet", green, NEEDLE.sheet, (at) => {
        hangs.beside = (at - green.at) * SWAYS * 2;
      });
      if (off <= green.half) break;
      AudioManager.get().playEffect("dent.mp3", 0.35);
      screen.set({ hint: "টিনটা জায়গামতো হয়নি, কাঁটা সবুজ ঘরে এলে চাপো" });
      yield* wait(0.5);
    }
    const { beside } = hangs;
    for (let t = 0; t < 0.22; t += yield) {
      const k = Math.min(1, t / 0.22);
      hangs.beside = beside * (1 - k);
      hangs.high = 0.1 * (1 - k * k);
    }
    hangs.beside = hangs.high = 0;
    AudioManager.get().playEffect("sheet.mp3", 0.3);
    yield* wait(0.35);
    this.hammer.root.visible = true;
  }

  /** One nail: when he hits it, it goes in; else the tin is bent, and he takes a new one. */
  private *driveNail(): Story {
    const { film, roof, sheet, row, screen } = this;
    this.does = "nails";
    this.raised = 0.7;
    this.deep = this.aside = 0;
    roof.drive(sheet, row, 0);
    const down = ROWS[row];
    const [from, to, look] = [roof.point(sheet, -1.05, down - 1.05, 0.95), roof.point(sheet, -1, down - 1, 0.92), roof.point(sheet, 0.12, down + 0.3, 0.32)];
    film.shoot(from.toArray(), to.toArray(), look.toArray(), 38, 5);
    const half = this.helped ? GREEN.helped : GREEN.nail;
    for (;;) {
      const green = { at: 0.28 + Math.random() * 0.44, half };
      const off = yield* this.aim("nail", green, NEEDLE.nail - sheet * 0.05);
      if (off <= half) break;
      this.aside = Math.random() < 0.5 ? 0.05 : -0.05;
      yield* this.blow();
      this.bent++;
      roof.bend(sheet, row);
      roof.drive(sheet, row, 0.25, 0.6);
      AudioManager.get().playEffect("dent.mp3", 0.8);
      this.tellMeter("nail", green);
      screen.set({ hint: "পেরেক বেঁকে গেল, টিনে টোল পড়ল!" });
      yield* wait(0.75);
      this.aside = 0;
      this.raised = 0.7;
      roof.drive(sheet, row, 0);
    }
    for (let i = 1; i <= STROKES; i++) {
      yield* this.blow();
      this.deep = i / STROKES;
      roof.drive(sheet, row, this.deep);
      AudioManager.get().playEffect("hammer.mp3", 0.75);
      yield* wait(0.05);
    }
    yield* wait(0.2);
  }

  /** The hammer goes up and comes down. */
  private *blow(): Story {
    const from = this.raised;
    for (let t = 0; t < 0.14; t += yield) this.raised = THREE.MathUtils.lerp(from, 1, t / 0.14);
    for (let t = 0; t < 0.08; t += yield) this.raised = 1 - (t / 0.08) ** 2;
    this.raised = 0;
  }

  /** The needle runs until he presses the key. Gives back how far it was from the green middle. */
  private *aim(
    part: Nailing["part"],
    green: Nailing["green"],
    seconds: number,
    moves: (at: number) => void = () => {},
  ): Generator<void, number, number> {
    const { game, screen, needle } = this;
    this.tellMeter(part, green);
    const start = Math.random() < 0.5 ? 0 : 1;
    for (let t = 0; ; ) {
      const way = (start + t / seconds) % 2;
      needle.at = way > 1 ? 2 - way : way;
      moves(needle.at);
      if (part === "nail") this.raised = 0.7 + Math.sin(t * 5) * 0.04;
      if (t > 0.6 || screen.view.hint === null) screen.set({ hint: explain("nail", "কাঁটা সবুজ ঘরে এলে F অথবা Space চাপো") });
      t += yield;
      if (t > 0.15 && (game.input.wasPressed("KeyF") || game.input.wasPressed("Space"))) break;
    }
    screen.set({ hint: null });
    return Math.abs(needle.at - green.at);
  }
  private readonly needle = { at: 0 };

  private tellMeter(part: Nailing["part"], green: Nailing["green"]): void {
    const { needle, sheet, bent, row } = this;
    const nails = part === "nail" ? ROWS.length - 1 - row : 0;
    this.screen.set({ nailing: { part, needle, green, sheets: sheet, nails, bent } });
  }

  /** The new roof from outside. */
  private *looksAtIt(): Story {
    const { film, screen } = this;
    screen.set({ nailing: null, hint: null, film: true, part: "busy" });
    this.sheet = SHEETS - 1;
    this.row = 0;
    film.shoot([-14.2, 4.4, -49.4], [-14.8, 4.6, -49.9], [-23.2, 3.5, -54.4], 44, 4);
    this.feel("happy", this.hero);
    yield* wait(2.8);
  }

  protected override tidy(): void {
    const { hero, crew, hammer, screen } = this;
    this.does = "stands";
    hammer.root.visible = false;
    for (const who of [hero, crew.villager]) {
      this.stands(who);
      who.lying = false;
      who.root.rotation.set(0, WEST, 0, "XYZ");
      who.play("idle", 0);
    }
    crew.show();
    screen.set({ nailing: null });
  }

  // ---- every frame ----

  protected override hands(): void {
    const { does, hero, roof, sheet, row, hangs, hammer, crew } = this;
    if (does === "climbs") return climb(hero, this.climbed);
    if (does === "stands") return;
    const { up } = roof;
    if (does === "lays") {
      roof.lay(sheet, hangs.beside, hangs.high);
      kneel(hero, roof.point(sheet, 0, KNEELS.sheet));
      for (const [side, way] of [["Left", -1], ["Right", 1]] as const)
        press(hero, side, roof.point(sheet, hangs.beside * 0.6 + way * 0.24, EDGE - 0.12, 0.03 + hangs.high), up);
    } else {
      const down = ROWS[row] + KNEELS.nail;
      kneel(hero, roof.point(sheet, 0.16, down));
      const nail = roof.head(sheet, row, this.deep);
      nail.z -= this.aside;
      strike(hero, hammer, nail, up, this.raised);
      press(hero, "Left", roof.point(sheet, -0.2, ROWS[row] + 0.16, 0.03), up);
      hero.pose.lookAt(nail, hero.root.rotation.y, 0.7);
    }
    if (this.helped) kneel(crew.villager, roof.point(sheet, 1.15, 2.5));
  }
}
