import * as THREE from "three";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import type { Point } from "../../world/valopur/plan";
import type { Cycling } from "../Cycling";
import type { Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { type Story, until, wait } from "../story";
import { NIGHT, StormFilm, type StormLight } from "./StormFilm";
import { SAYS } from "./stormLines";

const HERO: Point = [10.3, -55.9];
const TEACHER: Point = [10.9, -57.7];
/** Mitu comes running from the river: through the middle of the gate, and round its open wing. */
const FROM: Point = [20.6, -52.1];
const ROUND: Point = [13.2, -52.7];
const MITU: Point = [11.75, -56.3];
/** From here he goes to the landing place. */
export const LEAVES: Point = [13.6, -53.4];
export const EAST = Math.PI / 2;
/** His bicycle stands here. */
export const CYCLE: [x: number, z: number, turned: number] = [15.2, -51.6, EAST];

/** Mission জ, first step: night, and the storm breaks. The river has come into the houses at its bank. */
export class GateScene extends StormFilm {
  readonly name = "storm";
  override readonly ridesIn = true;
  protected readonly light: StormLight;
  private readonly mitu: Character;
  private readonly teacher: Character;
  private readonly cycling: Cycling;
  private readonly breaks: () => Promise<void>;

  /** breaks = the storm begins, while the picture is black. */
  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    mark: THREE.Vector3,
    letter: string,
    folk: Townsfolk,
    cycling: Cycling,
    mitu: Character,
    teacher: Character,
    light: StormLight,
    breaks: () => Promise<void>,
  ) {
    super(game, hero, screen, mark, letter, folk, [
      { body: mitu, seated: false },
      { body: teacher, seated: false },
    ]);
    this.mitu = mitu;
    this.teacher = teacher;
    this.cycling = cycling;
    this.light = light;
    this.breaks = breaks;
    this.marker.reach = 1.6;
    this.stage.room = 5;
    this.axis.set(0.45, 0, 1).normalize();
  }

  hint(at: THREE.Vector3): string | null {
    const near = this.tmp.subVectors(at, this.marker.root.position).length() < 12;
    return near && this.marker.shown ? "আকাশের অবস্থা ভালো না। লাল চিহ্নে দাঁড়াও" : null;
  }

  protected override halt(): void {
    if (this.cycling.busy) this.cycling.halt();
    else super.halt();
  }

  protected override settle(): void {
    this.cycling.parkAt(...CYCLE);
  }

  protected *visit(): Story {
    const { hero, mitu, teacher, film, screen, light } = this;
    const { lightning } = light.tempest;
    yield* this.open();
    yield* this.pass("রাত ৮টা", () => this.breaks());
    light.tempest.directed = true;
    this.put(hero, HERO, EAST);
    this.put(teacher, TEACHER, 1.2);
    this.put(mitu, FROM, -Math.PI / 2);
    this.feel("worried", hero, mitu, teacher);
    const river = new THREE.Vector3(70, 3, -60);
    this.look(hero, river);
    this.look(teacher, river);
    this.still(teacher); // his hand holds the lantern
    this.carries(teacher);
    // past the two of them one sees the black sky over the river
    film.shoot([6.2, 1.55, -57.4], [6.7, 1.6, -57.2], [30, 6.2, -55.2], 58, 6, NIGHT);
    this.lightAt(new THREE.Vector3(11.6, 2, -56.6), 1.6);
    yield* wait(0.3);
    screen.set({ black: false });
    yield* wait(0.9);
    lightning.strike(1.62, 0.7);
    yield* wait(2.2);
    // she comes running through the rain
    this.send(mitu, ROUND, 3.7);
    film.shoot([10.9, 1.5, -52.6], [10.8, 1.5, -52.8], [17, 1.15, -52.9], 42, 3);
    this.look(hero, mitu);
    this.look(teacher, mitu);
    yield* wait(0.5);
    lightning.strike(1.9, 1.4);
    yield* until(() => mitu.root.position.x < ROUND[0] + 1.4);
    this.send(mitu, MITU, 3.7);
    yield* wait(0.45);
    // she reaches the two of them
    film.shoot([8.2, 1.7, -57.9], [8.35, 1.7, -57.8], [12.4, 1.2, -55.3], 46, 3);
    yield* until(() => !this.walks(mitu));
    this.face(mitu, hero);
    this.face(hero, mitu);
    this.face(teacher, mitu);
    yield* wait(0.35);
    yield* this.tell(mitu, hero, SAYS.news, "surprised");
    this.pair(hero, mitu, 2.9, 38, 3);
    lightning.strike(0.9, 0.5);
    yield* wait(1);
    yield* this.tell(hero, mitu, SAYS.school, "calm");
    yield* this.tell(mitu, hero, SAYS.you, "worried");
    yield* this.tell(hero, mitu, SAYS.boat, "angry");
    this.face(hero, teacher);
    this.look(mitu, teacher);
    this.face(teacher, hero);
    yield* wait(0.25);
    yield* this.tell(teacher, hero, SAYS.key, "worried");
    // he runs off into the night
    this.look(teacher, hero);
    this.look(mitu, hero);
    this.dark();
    film.shoot([8.2, 1.7, -57.9], [8.5, 1.72, -57.7], [15, 1.2, -53.9], 48, 4, NIGHT);
    this.lightAt(new THREE.Vector3(12, 2.1, -56), 1.5);
    this.send(hero, LEAVES);
    yield* wait(1.2);
    lightning.strike(1.5, 0.4);
    yield* wait(1.3);
    yield* this.close(LEAVES, EAST);
  }
}
