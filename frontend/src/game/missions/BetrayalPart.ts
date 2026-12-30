import * as THREE from "three";
import { AudioManager } from "../../audio/AudioManager";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import type { ValopurWorld } from "../../world/valopur/ValopurWorld";
import type { Point } from "../../world/valopur/plan";
import type { Cycling } from "../Cycling";
import type { Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { type Story, until, wait } from "../story";
import type { EndCrew } from "./EndCrew";
import type { EndThings } from "./EndThings";
import { StormFilm, type StormLight } from "./StormFilm";
import { eyesOf } from "./body";
import { DRIFTS, HUNTER, LISTENS, SARDAR } from "./end";
import { SAYS } from "./endLines";

/** Kalu comes from the village, and he does not get back there. */
const COMES: Point = [73.6, -47.2];
const STOPPED: Point = [76.6, -48.8];
const BLOCKS: Point = [74.9, -47.8];
const BEHIND: Point = [78.4, -49.9];

/** Those who live in the village and play in the last film. */
export interface EndCast {
  kalu: Character;
  mitu: Character;
  teacher: Character;
  rahim: Character;
  majhi: Character;
}

/** The last film, first part: at the river Kalu hears what will happen, and does not betray his friend again. */
export abstract class BetrayalPart extends StormFilm {
  override readonly ridesIn = true;
  protected readonly light: StormLight;
  protected readonly crew: EndCrew;
  protected readonly people: EndCast;
  protected readonly things: EndThings;
  protected readonly world: ValopurWorld;
  private readonly cycling: Cycling;
  /** Loudness of the river. */
  protected river = 0;

  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    mark: THREE.Vector3,
    letter: string,
    folk: Townsfolk,
    cycling: Cycling,
    crew: EndCrew,
    people: EndCast,
    things: EndThings,
    world: ValopurWorld,
    light: StormLight,
  ) {
    super(game, hero, screen, mark, letter, folk, [
      ...Object.values(people).map((body: Character) => ({ body, seated: false })),
      ...[crew.granny, crew.jakir, crew.sardar, ...crew.men].map((body) => ({ body, seated: false, stranger: true })),
    ]);
    this.cycling = cycling;
    this.crew = crew;
    this.people = people;
    this.things = things;
    this.world = world;
    this.light = light;
    this.axis.set(0, 0, -1);
  }

  protected override halt(): void {
    if (this.cycling.busy) this.cycling.halt();
    else super.halt();
  }

  protected override settle(): void {
    if (this.cycling.busy) this.cycling.parkAt(13.6, -54.4, 2.2);
  }

  /** By day no lantern lights a face. */
  protected get dim(): boolean {
    return true;
  }

  protected override lightAt(at: THREE.Vector3, strength: number, color?: string): void {
    if (this.dim) this.dark();
    else super.lightAt(at, strength, color);
  }

  protected *betrayal(): Story {
    const { crew, people, film, screen, things, folk } = this;
    const { sardar, men } = crew;
    const { kalu } = people;
    yield* until(() => crew.loaded);
    yield* this.pass("পরের দিন সকালে, নৌকা ঘাটে", () => {
      crew.show(sardar, ...men);
      folk.clear(this.on(LISTENS), 14, true);
      crew.line(men[0], HUNTER);
      crew.line(men[1], [BLOCKS[0], BLOCKS[1], 1.6]);
      men[1].root.visible = false;
      crew.show(sardar, men[0]);
    });
    this.put(sardar, [SARDAR[0], SARDAR[1]], SARDAR[2]);
    this.put(kalu, COMES, 1.8);
    this.still(sardar);
    this.look(sardar, men[0]);
    this.look(men[0], sardar);
    this.feel("angry", sardar);
    this.feel("scornful", men[0]);
    this.feel("calm", kalu);
    things.stands(men[0]);
    this.river = 0.5;
    this.send(kalu, LISTENS, 1.35);
    film.shoot([88.6, 1.5, -57.4], [87.9, 1.45, -56.9], [81.6, 0.95, -53.0], 40, 6);
    yield* wait(0.3);
    screen.set({ black: false });
    yield* wait(2.6);
    // Moti Sardar in front, and behind him somebody who listens
    const eyes = eyesOf(sardar);
    film.shoot([eyes.x + 1.35, eyes.y + 0.02, eyes.z - 0.75], [eyes.x + 1.25, eyes.y + 0.02, eyes.z - 0.7], [eyes.x - 0.2, eyes.y - 0.05, eyes.z + 0.12], 36, 5);
    yield* wait(0.3);
    yield* film.say(sardar, SAYS.bullet);
    this.look(kalu, sardar);
    this.feel("surprised", kalu);
    yield* until(() => !this.walks(kalu));
    const ear = eyesOf(kalu);
    film.shoot([ear.x + 1.1, ear.y + 0.02, ear.z - 0.75], [ear.x + 1.0, ear.y + 0.02, ear.z - 0.68], [ear.x, ear.y - 0.05, ear.z], 33, 4);
    yield* wait(1.5);
    // he has to warn Shanto
    this.look(kalu, null);
    this.feel("worried", kalu);
    this.send(kalu, STOPPED, 4);
    film.shoot([71.8, 1.6, -49.9], [72.3, 1.55, -49.6], [78, 1.0, -49.4], 42, 4);
    yield* wait(0.75);
    crew.show(sardar, ...men);
    this.put(men[1], BLOCKS, 2.1);
    this.face(men[1], kalu);
    this.feel("angry", men[1]);
    this.put(sardar, [81.2, -52.1], -0.9);
    this.send(sardar, BEHIND, 1.6);
    this.look(sardar, kalu);
    yield* until(() => !this.walks(kalu));
    this.face(kalu, sardar);
    yield* wait(1.2);
    this.feel("angry", kalu);
    this.portrait(kalu, sardar, SAYS.brother.length + 1, 31);
    yield* wait(0.2);
    yield* film.say(kalu, SAYS.brother);
    this.face(sardar, kalu);
    this.portrait(sardar, kalu, 3, 31);
    yield* wait(1.3);
    yield* this.drifts();
  }

  /** Nobody sees it: only the river, a shot, and later his red gamcha. */
  private *drifts(): Story {
    const { film, screen, things, world, crew } = this;
    const at = this.on(DRIFTS);
    at.y = world.waterAt(...DRIFTS);
    film.shoot([84.8, 2.5, -62.8], [84.9, 2.45, -62.6], [100, 0.4, -50], 46, 6);
    crew.show();
    yield* wait(1.0);
    AudioManager.get().playEffect("shot.mp3", 0.75);
    yield* wait(1.3);
    AudioManager.get().playEffect("splash.mp3", 0.7);
    yield* wait(1.3);
    screen.set({ black: true });
    yield* wait(0.6);
    world.ripple(DRIFTS[0], DRIFTS[1], 0.6);
    things.floats = at.clone();
    film.shoot([at.x - 1.9, at.y + 1.75, at.z - 1.5], [at.x - 1.6, at.y + 2.0, at.z - 1.2], [at.x + 0.15, at.y, at.z + 0.1], 40, 7);
    screen.set({ black: false });
    yield* wait(4.6);
    screen.set({ black: true });
    yield* wait(0.7);
    things.floats = null;
    things.stands(null);
    this.river = 0;
  }

  protected override hands(dt: number): void {
    super.hands(dt);
    AudioManager.get().playNearby("bank.mp3", this.river);
    this.things.finish(dt);
  }

  protected override tidy(): void {
    super.tidy();
    this.river = 0;
    AudioManager.get().playNearby("bank.mp3", 0);
    this.things.clear();
    this.crew.show();
  }
}
