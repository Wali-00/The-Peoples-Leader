import * as THREE from "three";
import { AudioManager } from "../../audio/AudioManager";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import type { OfficeClue, OfficeClues } from "../../world/props/OfficeClues";
import type { Point } from "../../world/valopur/plan";
import type { Cycling } from "../Cycling";
import type { Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { bangla } from "../styles";
import { type Story, until, wait } from "../story";
import { EAST, NORTH, SOUTH } from "../villagers";
import type { FileCrew } from "./FileCrew";
import { TalkScene } from "./TalkScene";
import { SAYS } from "./fileLines";

const DOOR: Point = [31.4, -34.9];
const HERO: Point = [32.0, -36.75];
const SECRETARY: Point = [31.95, -38.5];
/** While the player searches the two are behind the camera. */
const ASIDE: { hero: Point; secretary: Point } = { hero: [32.1, -35.2], secretary: [31.2, -34.9] };
/** Behind the office, where the feet of the thief go on. */
const OUTSIDE: Point = [29.4, -44.2];
/** From here he looks over the floor of the room. */
const EYE = new THREE.Vector3(28.8, 2.55, -35.5);
const FLOOR = new THREE.Vector3(29.3, 0.62, -39.3);
const LENS = 56;

/** What Shanto sees in each of them, and from where the camera looks at it. */
const FOUND: Record<OfficeClue, { text: string; from: [number, number, number]; fov: number }> = {
  prints: { text: "জানালার শিক কাটা, নিচে কাদামাখা পায়ের ছাপ! চোর এই পথে ঢুকেছে", from: [-0.35, 1.35, 1.9], fov: 58 },
  folder: { text: "বাঁধের ফাইলের মলাট পড়ে আছে, ভেতরে কিছু নেই", from: [0.12, 0.62, 0.36], fov: 36 },
  note: { text: "চোরের পকেট থেকে পড়া চিরকুট: \"তালার নম্বর আমার ভ্যানের নম্বর\"", from: [-0.06, 0.42, 0.24], fov: 32 },
};
const ALL = Object.keys(FOUND).length;

/** Mission ধ, first step: a file has been stolen in the night, and the player looks for the marks of the thief. */
export class ClueScene extends TalkScene {
  readonly name = "clues";
  override readonly ridesIn = true;
  private readonly cycling: Cycling;
  private readonly crew: FileCrew;
  private readonly clues: OfficeClues;
  /** Those who sit in the office on other days. */
  private readonly usual: Character[];
  private readonly ray = new THREE.Raycaster();
  private searches = false;
  private clicked: OfficeClue | null = null;
  /** The camera is near this one now. */
  private near: OfficeClue | null = null;
  private readonly eye = EYE.clone();
  private readonly looks = FLOOR.clone();
  private lens = LENS;

  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    mark: THREE.Vector3,
    letter: string,
    folk: Townsfolk,
    cycling: Cycling,
    crew: FileCrew,
    clues: OfficeClues,
    usual: Character[],
  ) {
    super(game, hero, screen, mark, letter, folk, [{ body: crew.secretary, seated: false, stranger: true }]);
    this.cycling = cycling;
    this.crew = crew;
    this.clues = clues;
    this.usual = usual;
    this.stage.room = 3.4;
    this.axis.set(-1, 0, 0);
  }

  hint(at: THREE.Vector3): string | null {
    const near = this.tmp.subVectors(at, this.marker.root.position).length() < 9;
    return near && this.marker.shown ? "সচিব সাহেবের ঘরে লাল চিহ্নের কাছে যাও" : null;
  }

  protected override halt(): void {
    if (this.cycling.busy) this.cycling.halt();
    else super.halt();
  }

  protected override settle(): void {
    if (this.cycling.busy) this.cycling.parkAt(38.4, -28.6, 1.4);
  }

  protected *visit(): Story {
    const { hero, crew, film, screen, folk } = this;
    const { secretary } = crew;
    yield* this.open();
    yield* until(() => crew.loaded);
    crew.show(secretary);
    for (const body of this.usual) folk.hide(body);
    this.put(secretary, SECRETARY, SOUTH);
    this.put(hero, DOOR, NORTH);
    this.look(secretary, hero);
    this.look(hero, secretary);
    this.feel("worried", secretary);
    this.feel("calm", hero);
    film.shoot([28.9, 2.15, -36.1], [29.0, 2.1, -36.2], [31.5, 1.45, -37.9], 50, 5);
    this.send(hero, HERO, 1.7);
    yield* wait(0.3);
    screen.set({ black: false });
    yield* until(() => !this.walks(hero));
    this.face(hero, secretary);
    this.face(secretary, hero);
    yield* wait(0.2);
    yield* this.tell(secretary, hero, SAYS.stolen, "worried");
    yield* this.search();
    // where he came in, and where he has gone
    this.feel("doubtful", hero);
    yield* this.tell(hero, secretary, SAYS.prints, "angry");
    yield* this.close(OUTSIDE, EAST);
  }

  /** The player finds the three marks himself. */
  private *search(): Story {
    const { screen, hero, crew } = this;
    screen.set({ black: true });
    yield* wait(0.5);
    this.put(hero, ASIDE.hero, NORTH);
    this.put(crew.secretary, ASIDE.secretary, NORTH);
    this.clicked = this.near = null;
    this.eye.copy(EYE);
    this.looks.copy(FLOOR);
    this.lens = LENS;
    this.searches = true;
    screen.set({ black: false, film: false, part: "menu" });
    const found = new Set<OfficeClue>();
    while (found.size < ALL) {
      screen.set({ hint: `ঘরে চোরের চিহ্ন খোঁজো, মেঝেতে ক্লিক করো · ${bangla(found.size)}/${bangla(ALL)}` });
      yield* until(() => this.clicked !== null);
      const clue = this.clicked!;
      found.add(clue);
      this.near = clue;
      AudioManager.get().playEffect("paper.mp3", clue === "prints" ? 0 : 0.5);
      screen.set({ hint: FOUND[clue].text });
      yield* wait(clue === "prints" ? 2.6 : 3.2);
      this.near = this.clicked = null;
      yield* wait(0.5);
    }
    screen.set({ part: "busy", hint: null, black: true });
    yield* wait(0.5);
    this.searches = false;
    this.put(hero, HERO, NORTH);
    this.put(crew.secretary, SECRETARY, SOUTH);
    screen.set({ film: true, black: false });
  }

  point(x: number, y: number): boolean {
    return this.near === null && this.clueAt(x, y) !== null;
  }

  pick(x: number, y: number): void {
    if (this.searches && this.near === null && this.screen.view.part === "menu") this.clicked = this.clueAt(x, y);
  }

  private clueAt(x: number, y: number): OfficeClue | null {
    this.ray.setFromCamera(new THREE.Vector2(x, y), this.game.camera);
    return this.clues.under(this.ray);
  }

  override finish(dt: number): void {
    super.finish(dt);
    if (!this.running || !this.searches) return;
    const { game, near, eye, looks } = this;
    const at = near && this.clues.places[near];
    const goal = at ? at.clone().add(this.tmp.fromArray(FOUND[near].from)) : EYE;
    const share = 1 - Math.exp(-5 * dt);
    eye.lerp(goal, share);
    looks.lerp(at ?? FLOOR, share);
    this.lens += ((near ? FOUND[near].fov : LENS) - this.lens) * share;
    game.camera.position.copy(eye);
    game.camera.lookAt(looks);
    game.camera.updateMatrixWorld();
    game.setLens(this.lens);
    game.filmLight = 1.15;
  }

  protected override tidy(): void {
    this.searches = false;
    this.crew.show();
    for (const body of this.usual) this.folk.bringHome(body);
  }
}
