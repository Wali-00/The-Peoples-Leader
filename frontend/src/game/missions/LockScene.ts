import * as THREE from "three";
import { AudioManager } from "../../audio/AudioManager";
import type { Game } from "../../engine/Game";
import type { Player } from "../../entities/Player";
import type { LockedTrunk } from "../../world/props/LockedTrunk";
import type { Point } from "../../world/valopur/plan";
import type { Cycling } from "../Cycling";
import type { Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { type Story, until, wait } from "../story";
import { SOUTH, WEST } from "../villagers";
import type { FileCrew } from "./FileCrew";
import { HERO_START, MEN_START } from "./FileFight";
import { Action } from "./FilmScene";
import { TalkScene } from "./TalkScene";
import { CODE, TRUNK } from "./file";

/** He bends over the trunk beside the camera. */
const HERO: Point = [58.75, -84.35];
/** If he does not know the number yet he goes back to look for it. */
const AWAY: Point = [56.6, -81.4];
const MEN_FROM: Point[] = [[54.6, -71.4], [58.4, -71.0]];

/** Mission ধ, second step: the trunk of the thief has a lock with three wheels, and his van has a number. */
export class LockScene extends TalkScene {
  readonly name = "lock";
  override readonly ridesIn = true;
  private readonly cycling: Cycling;
  private readonly crew: FileCrew;
  private readonly trunk: LockedTrunk;
  private readonly opens = new Action();
  private rattle = 0;
  private tried: number | null = null;
  /** The lock is open: the mission goes on. */
  private solved = false;

  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    mark: THREE.Vector3,
    letter: string,
    folk: Townsfolk,
    cycling: Cycling,
    crew: FileCrew,
    trunk: LockedTrunk,
  ) {
    super(game, hero, screen, mark, letter, folk, crew.men.map((body) => ({ body, seated: false, stranger: true })));
    this.cycling = cycling;
    this.crew = crew;
    this.trunk = trunk;
    this.stage.room = 6;
  }

  hint(at: THREE.Vector3): string | null {
    const near = this.tmp.subVectors(at, this.marker.root.position).length() < 12;
    return near && this.marker.shown ? "চোরের ট্রাঙ্কে তালা দেওয়া। আশেপাশে ভ্যানের নম্বর দেখো, তারপর তালা খোলো" : null;
  }

  /** Below 0 he goes away once more. */
  override answer(code: number): void {
    if (this.screen.view.lock) this.tried = code;
  }

  protected override halt(): void {
    if (this.cycling.busy) this.cycling.halt();
    else super.halt();
  }

  protected override settle(): void {
    if (this.cycling.busy) this.cycling.parkAt(50.8, -75.6, 0.4);
  }

  protected *visit(): Story {
    const { hero, crew, film, screen } = this;
    const [x, z] = TRUNK;
    yield* this.open();
    yield* until(() => crew.loaded);
    this.solved = false;
    this.put(hero, HERO, WEST);
    this.look(hero, this.on(TRUNK));
    film.shoot([x + 0.2, 0.72, z + 1.12], [x + 0.14, 0.66, z + 1.02], [x, 0.24, z + 0.24], 34, 6);
    yield* wait(0.2);
    screen.set({ black: false });
    yield* this.unlock();
    if (!this.solved) return yield* this.close(AWAY, 0.4);

    // the lid goes up, and there it is
    AudioManager.get().playEffect("ring.mp3", 0.5);
    this.opens.on = true;
    film.shoot([x + 0.1, 1.0, z + 0.82], [x + 0.05, 0.92, z + 0.62], [x, 0.2, z - 0.02], 38, 4);
    yield* wait(3);
    yield* this.caught();
    yield* this.close([HERO_START[0], HERO_START[1]], SOUTH);
  }

  private *unlock(): Story {
    const { screen } = this;
    let wrong = false;
    for (;;) {
      this.tried = null;
      screen.set({ part: "menu", lock: { wrong } });
      yield* until(() => this.tried !== null);
      const code = this.tried!;
      if (code < 0) break;
      this.trunk.turnWheels(code);
      if (code === CODE) {
        this.solved = true;
        break;
      }
      wrong = true;
      this.rattle = 1;
      AudioManager.get().playEffect("bump.mp3", 0.45);
    }
    screen.set({ part: "busy", lock: null });
  }

  /** The thieves come back. */
  private *caught(): Story {
    const { hero, crew, film } = this;
    const { men } = crew;
    crew.show(...men);
    men.forEach((man, i) => {
      crew.line(man, [...MEN_FROM[i], SOUTH + Math.PI]);
      this.put(man, MEN_FROM[i], Math.PI);
      this.still(man);
      this.look(man, hero);
    });
    this.feel("angry", hero, ...men);
    this.put(hero, [HERO_START[0], HERO_START[1]], SOUTH);
    this.look(hero, men[0]);
    film.shoot([59.5, 2.0, -84.0], [59.4, 1.95, -83.8], [57.4, 1.0, -76.5], 44, 4);
    men.forEach((man, i) => this.send(man, [MEN_START[i][0], MEN_START[i][1]], 2.7));
    yield* wait(2.3);
  }

  protected override goOn(): void {
    if (this.solved) super.goOn();
  }

  protected override hands(dt: number): void {
    this.rattle = Math.max(0, this.rattle - dt * 2.2);
    this.trunk.set(this.opens.update(dt, 3), this.rattle);
  }

  protected override tidy(): void {
    this.screen.set({ lock: null });
    this.opens.stop();
    this.rattle = 0;
  }
}
