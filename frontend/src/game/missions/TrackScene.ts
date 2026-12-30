import * as THREE from "three";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import type { VideoCamera } from "../../world/props/VideoCamera";
import type { Point } from "../../world/valopur/plan";
import type { Cycling } from "../Cycling";
import type { Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { type Story, until, wait } from "../story";
import { EAST, WEST } from "../villagers";
import type { EndCrew } from "./EndCrew";
import { Action } from "./FilmScene";
import { StormFilm, type StormLight } from "./StormFilm";
import { eyesOf } from "./body";
import { LOST, WHEELS } from "./end";
import { SAYS } from "./endLines";
import { pointAt } from "./gestures";

const HERO: Point = [-23.5, 52.7];
const KALU: Point = [-25.4, 51.4];
const RAJU: Point = [-22.6, 51.0];

/** Mission প, first step: Mitu is gone. Only her camera lies on the lane, and the tracks of a van. */
export class TrackScene extends StormFilm {
  readonly name = "tracks";
  override readonly ridesIn = true;
  protected readonly light: StormLight;
  private readonly cycling: Cycling;
  private readonly crew: EndCrew;
  private readonly kalu: Character;
  private readonly camera: VideoCamera;
  private readonly points = new Action();

  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    mark: THREE.Vector3,
    letter: string,
    folk: Townsfolk,
    cycling: Cycling,
    crew: EndCrew,
    kalu: Character,
    camera: VideoCamera,
    light: StormLight,
  ) {
    super(game, hero, screen, mark, letter, folk, [
      { body: kalu, seated: false },
      { body: crew.raju, seated: false, stranger: true },
    ]);
    this.cycling = cycling;
    this.crew = crew;
    this.kalu = kalu;
    this.camera = camera;
    this.light = light;
    this.stage.room = 6;
    this.axis.set(0.3, 0, -1).normalize();
  }

  hint(at: THREE.Vector3): string | null {
    const near = this.tmp.subVectors(at, this.marker.root.position).length() < 24;
    return near && this.marker.shown ? "চিৎকারটা রান্নাঘরের পেছনের পথ থেকে এসেছে। দৌড়াও" : null;
  }

  protected override halt(): void {
    if (this.cycling.busy) this.cycling.halt();
    else super.halt();
  }

  protected override settle(): void {
    if (this.cycling.busy) this.cycling.parkAt(-20.4, 53.4, WEST);
  }

  protected *visit(): Story {
    const { hero, kalu, crew, film, screen, camera } = this;
    const { raju } = crew;
    yield* this.open();
    yield* until(() => crew.loaded);
    crew.show(raju);
    const lost = this.on(LOST);
    this.put(hero, HERO, WEST);
    this.put(kalu, [-18.4, 50.0], WEST);
    // between the kitchen and the clay stove
    this.put(raju, [-16.6, 50.0], WEST);
    this.look(hero, lost);
    this.feel("worried", hero, kalu, raju);
    // it lies there as it has fallen
    film.shoot([-25.5, 0.5, 51.3], [-25.2, 0.56, 51.25], [-24.1, 0.12, 52.3], 38, 5, 1.7);
    this.lightAt(lost.clone().setY(lost.y + 1.3).add({ x: -0.4, y: 0, z: -0.5 }), 1.1);
    yield* wait(0.3);
    screen.set({ black: false });
    yield* wait(1.9);
    // his face, seen from the lane before him
    const eyes = eyesOf(hero);
    film.shoot([-24.95, eyes.y - 0.1, 51.95], [-24.85, eyes.y - 0.08, 52.0], [eyes.x, eyes.y - 0.06, eyes.z], 32, 3, 1.6);
    this.lightAt(new THREE.Vector3(-24.5, eyes.y + 0.2, 51.9), 1.1);
    this.feel("surprised", hero);
    this.look(hero, lost);
    yield* wait(1.4);
    // his friends have heard it, too
    this.send(kalu, KALU, 3.3);
    this.send(raju, RAJU, 3.3);
    this.look(kalu, lost);
    film.shoot([-28.6, 1.75, 50.4], [-28.2, 1.7, 50.5], [-23.4, 1.0, 52.2], 42, 5, 1.6);
    this.lightAt(this.on([-24.9, 51.6]).setY(lost.y + 2), 1.8);
    yield* until(() => !this.walks(kalu));
    const marks = this.on(WHEELS[1]);
    this.look(kalu, marks);
    this.face(kalu, marks);
    this.points.on = true;
    yield* wait(0.9);
    this.points.on = false;
    this.face(kalu, hero);
    yield* wait(0.25);
    this.portrait(kalu, hero, SAYS.tracks.length + 1, 34);
    this.look(kalu, hero);
    this.look(hero, kalu);
    this.look(raju, kalu);
    this.feel("angry", kalu);
    yield* film.say(kalu, SAYS.tracks);
    this.feel("angry", hero, raju);
    // Raju fetches people, Shanto does not wait for them
    this.look(raju, null);
    this.send(raju, [-14.6, 50.0], 3.6);
    film.shoot([-26.9, 1.7, 50.1], [-26.6, 1.68, 50.3], [-22.6, 1.25, 51.8], 40, 4, 1.6);
    yield* wait(2.1);
    camera.visible = false;
    yield* this.close([-20.6, 51.4], EAST);
  }

  protected override tidy(): void {
    super.tidy();
    this.points.stop();
    this.crew.show();
  }

  protected override hands(dt: number): void {
    super.hands(dt);
    const far = this.points.update(dt);
    if (far > 0.02) pointAt(this.kalu, "Right", this.on(WHEELS[2]), far);
  }
}
