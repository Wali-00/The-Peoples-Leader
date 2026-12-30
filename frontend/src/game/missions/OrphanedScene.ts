import type * as THREE from "three";
import { AudioManager } from "../../audio/AudioManager";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import type { TiedChair } from "../../world/props/TiedChair";
import type { Cycling } from "../Cycling";
import type { Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { type Story, until, wait } from "../story";
import type { EndCrew } from "./EndCrew";
import { Action } from "./FilmScene";
import { StormFilm, type StormLight } from "./StormFilm";
import { axes, eyesOf } from "./body";
import { HOME } from "./end";
import { SAYS } from "./endLines";
import { touchKnee } from "./gestures";

/** So much brighter the picture is under the moon. */
const MOON = 1.5;

/** Mission প, fourth step: Shanto comes too late to the house of Raju. */
export class OrphanedScene extends StormFilm {
  readonly name = "orphaned";
  override readonly ridesIn = true;
  protected readonly light: StormLight;
  private readonly cycling: Cycling;
  private readonly crew: EndCrew;
  private readonly mitu: Character;
  private readonly chair: TiedChair;
  private readonly comforts = new Action();

  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    mark: THREE.Vector3,
    letter: string,
    folk: Townsfolk,
    cycling: Cycling,
    crew: EndCrew,
    mitu: Character,
    chair: TiedChair,
    light: StormLight,
  ) {
    super(game, hero, screen, mark, letter, folk, [
      { body: mitu, seated: false },
      { body: crew.raju, seated: false, stranger: true },
    ]);
    this.cycling = cycling;
    this.crew = crew;
    this.mitu = mitu;
    this.chair = chair;
    this.light = light;
    this.stage.room = 6;
    this.axis.set(1, 0, 0.2).normalize();
  }

  hint(at: THREE.Vector3): string | null {
    const near = this.tmp.subVectors(at, this.marker.root.position).length() < 26;
    return near && this.marker.shown ? "রাজু! দৌড়াও" : null;
  }

  protected override halt(): void {
    if (this.cycling.busy) this.cycling.halt();
    else super.halt();
  }

  protected override settle(): void {
    if (this.cycling.busy) this.cycling.parkAt(-83.2, -50.6, -2.2);
  }

  protected *visit(): Story {
    const { hero, mitu, crew, film, screen, chair } = this;
    const { raju } = crew;
    const [x, z, turned] = HOME;
    yield* this.open();
    yield* until(() => crew.loaded);
    crew.show(raju);
    this.sit(raju, [x, z], turned);
    // his head hangs down
    this.look(raju, this.on([x, z + 1.0]).add({ x: 0, y: 0.35, z: 0 }));
    this.feel("sad", raju);
    this.feel("worried", hero);
    this.put(hero, [x + 1.4, z + 5.6], Math.PI);
    this.send(hero, [x + 0.5, z + 1.25], 2.4);
    this.look(hero, raju);
    const ground = this.on([x, z]).y;
    film.shoot([x - 3.6, ground + 1.5, z + 4.2], [x - 3.2, ground + 1.45, z + 3.8], [x + 0.2, ground + 0.95, z + 0.6], 40, 5, MOON);
    this.lightAt(this.on([x - 0.9, z + 1.6]).setY(ground + 1.9), 1.5);
    yield* wait(0.3);
    screen.set({ black: false });
    yield* wait(2.8);
    screen.set({ black: true });
    yield* wait(0.55);
    // the ropes are cut, and he kneels before his friend
    chair.loosen();
    this.put(hero, [x + 0.36, z + 1.0], Math.PI + 0.35);
    hero.play("crouch", 0);
    this.lies(hero);
    this.look(raju, hero);
    this.feel("sad", hero);
    this.comforts.on = true;
    this.comforts.far = 1;
    this.nearFace(raju, SAYS.unheard.length + 3);
    screen.set({ black: false });
    yield* wait(0.9);
    yield* film.say(raju, SAYS.unheard);
    this.feel("asleep", raju);
    this.look(raju, this.on([x + 0.1, z + 0.7]).add({ x: 0, y: 0.5, z: 0 }));
    yield* wait(2.2);
    this.nearFace(hero, 5);
    yield* wait(2.6);
    // Mitu has come after him
    this.put(mitu, [x + 1.5, z + 0.6], -1.9);
    this.look(mitu, raju);
    this.feel("sad", mitu);
    this.fold(mitu);
    film.shoot([x - 2.3, ground + 1.6, z + 3.5], [x - 2.1, ground + 1.54, z + 3.25], [x + 0.55, ground + 0.95, z + 0.6], 40, 5, MOON);
    this.lightAt(this.on([x - 0.5, z + 2.3]).setY(ground + 1.9), 1.7);
    yield* wait(2.4);
    // he stands up again
    screen.set({ black: true });
    yield* wait(0.5);
    this.comforts.stop();
    this.stands(hero);
    hero.play("idle", 0);
    this.put(hero, [x + 0.7, z + 1.5], 1.2);
    this.put(mitu, [x + 1.9, z + 1.95], -1.95);
    this.face(hero, mitu);
    this.face(mitu, hero);
    this.feel("angry", hero);
    this.portrait(hero, mitu, SAYS.promise.length + 1, 30, 1.4);
    screen.set({ black: false });
    yield* wait(0.8);
    yield* film.say(hero, SAYS.promise);
    yield* wait(0.8);
    yield* this.close([10.6, -56], 1.2);
  }

  /** The face of one of the two, over the shoulder of the other. */
  private nearFace(who: Character, seconds: number): void {
    const { raju } = this.crew;
    const { ahead, right } = axes(who.root.rotation.y);
    const eyes = eyesOf(who);
    const side = who === raju ? -0.62 : 0.6;
    const from = eyes.clone().addScaledVector(ahead, 0.98).addScaledVector(right, side);
    from.y += who === raju ? 0.12 : 0.02;
    const look = eyes.clone().setY(eyes.y - 0.06);
    this.film.shoot(from.toArray(), from.clone().lerp(look, 0.06).toArray(), look.toArray(), 33, seconds, 1.4);
    this.lightAt(eyes.clone().addScaledVector(ahead, 0.75).addScaledVector(right, side * 1.3).setY(eyes.y + 0.35), 1.2);
  }

  protected override tidy(): void {
    super.tidy();
    this.comforts.stop();
    this.stands(this.crew.raju);
    this.stands(this.hero);
    this.hero.play("idle", 0);
    this.crew.show();
    AudioManager.get().playNearby("wind.mp3", 0);
  }

  protected override hands(dt: number): void {
    super.hands(dt);
    AudioManager.get().playNearby("wind.mp3", 0.18);
    touchKnee(this.hero, "Left", this.crew.raju, this.comforts.update(dt));
  }
}
