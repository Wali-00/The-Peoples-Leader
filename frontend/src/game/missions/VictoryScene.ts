import * as THREE from "three";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import type { Point } from "../../world/valopur/plan";
import type { Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { wayTo } from "../steer";
import { type Story, until, wait } from "../story";
import type { DenCrew } from "./DenCrew";
import type { DenFight } from "./DenFight";
import { Action, FilmScene } from "./FilmScene";
import type { Filming } from "./Filming";
import { axes } from "./body";
import { SAYS } from "./nightLines";

const EAST = Math.PI / 2;
/** Shanto stands before the fire, the four lie at his feet. */
const HERO: Point = [11.5, -94.9];
const LYING: [x: number, z: number, turned: number][] = [
  [13.7, -96.0, -1.1],
  [13.6, -93.5, -2.0],
  [12.4, -97.7, 0.9],
  [15.3, -94.8, 0.3],
];
/** The two who speak sit up for it: the place, and the moment of the animation. */
const SITTING: [at: Point, moment: number][] = [
  [[13.35, -95.95], 0.08],
  [[13.3, -93.65], 0.36],
];
const MITU: Point = [17.3, -94.3];
/** Afterwards she comes to him; there the fire lights both faces from the side. */
const MEETING: { hero: Point; from: Point; mitu: Point } = {
  hero: [16.6, -92.1],
  from: [18.3, -95.4],
  mitu: [16.9, -93.15],
};
/** Then both stand beside the bicycle. */
const AFTER: { hero: Point; mitu: Point } = { hero: [19.4, -88.7], mitu: [18.9, -87.1] };

/** Mission ঘ, after the fight: nobody will take drugs in Valopur any more. */
export class VictoryScene extends FilmScene {
  readonly name = "victory";
  private readonly mitu: Character;
  private readonly crew: DenCrew;
  private readonly fight: DenFight;
  private readonly filming: Filming;
  private readonly begs = [new Action(), new Action()];

  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    mark: THREE.Vector3,
    letter: string,
    folk: Townsfolk,
    mitu: Character,
    crew: DenCrew,
    fight: DenFight,
    filming: Filming,
  ) {
    super(game, hero, screen, mark, letter, folk, [
      { body: mitu, seated: false, stays: true },
      ...crew.men.map((body) => ({ body, seated: true, stranger: true })),
    ]);
    this.mitu = mitu;
    this.crew = crew;
    this.fight = fight;
    this.filming = filming;
    this.stage.at.set(14.5, 0, -94.5);
    this.stage.room = 5.5;
  }

  /** It begins by itself when the last one has fallen. */
  override get called(): boolean {
    return false;
  }

  protected override starts(): boolean {
    return this.fight.won;
  }

  hint(): string | null {
    return null;
  }

  protected *visit(): Story {
    const { hero, mitu, film, screen, crew, filming, fight } = this;
    const { boss, second, men } = crew;
    yield* this.open();
    fight.end();
    hero.health.refill();
    men.forEach((man, i) => {
      const [x, z, turned] = LYING[i];
      crew.lay(man, [x, z], turned);
    });
    this.put(hero, HERO, EAST);
    this.put(mitu, MITU, -EAST);
    this.face(mitu, hero);
    this.look(hero, boss);
    filming.target = hero;
    filming.atOnce();
    this.feel("angry", hero);
    this.feel("sad", boss, second);

    // Mitu's picture of him
    screen.set({ records: true });
    film.shoot([17.2, 1.55, -94.4], [16.7, 1.52, -94.45], [11.6, 0.8, -95.0], 42, 4);
    yield* wait(0.4);
    screen.set({ black: false });
    yield* wait(0.9);
    film.speak(hero, SAYS.never);
    yield* wait(1.35);
    screen.set({ records: false });
    film.shoot([12.95, 1.38, -94.2], [12.8, 1.4, -94.3], [11.52, 1.5, -94.88], 28, 4);
    yield* wait(SAYS.never.length - 1.1);
    film.silence();

    // they stay on the ground, but they have understood
    [boss, second].forEach((man, i) => {
      const [at, moment] = SITTING[i];
      crew.prop(man, at, wayTo(this.on(at), hero.root.position), moment);
      this.look(man, hero);
    });
    this.begs[0].on = true;
    film.shoot([12.25, 0.95, -94.9], [12.35, 0.9, -95.0], [13.55, 0.52, -96.0], 38, 5);
    yield* wait(0.6);
    yield* film.say(boss, SAYS.sorry);
    this.begs[1].on = true;
    film.shoot([12.3, 0.95, -94.75], [12.4, 0.9, -94.65], [13.5, 0.5, -93.6], 38, 5);
    yield* wait(0.35);
    yield* film.say(second, SAYS.mercy);
    film.shoot([9.4, 2.0, -97.6], [9.1, 2.1, -97.9], [13.6, 0.5, -94.9], 46, 4);
    yield* wait(1.4);
    for (const one of this.begs) one.on = false;

    // is he all right?
    this.put(hero, MEETING.hero, Math.PI - 0.3);
    this.put(mitu, MEETING.from, -0.5);
    filming.target = null;
    this.fold(mitu, true);
    filming.atOnce();
    this.send(mitu, MEETING.mitu);
    this.face(hero, mitu);
    this.look(mitu, hero);
    this.feel("worried", mitu);
    this.feel("calm", hero);
    film.shoot([14.4, 1.65, -91.0], [14.5, 1.62, -91.1], [17.2, 1.3, -93.4], 40, 4);
    yield* until(() => !this.walks(mitu));
    this.face(mitu, hero);
    film.shoot([15.85, 1.52, -92.0], [15.9, 1.52, -92.05], [16.9, 1.24, -93.15], 40, 6);
    yield* film.say(mitu, SAYS.hurt);
    this.feel("happy", hero);
    film.shoot([15.95, 1.55, -93.45], [16.0, 1.55, -93.4], [16.6, 1.53, -92.1], 30, 6);
    yield* wait(0.2);
    yield* film.say(hero, SAYS.fine);
    this.feel("happy", mitu);
    yield* wait(0.3);
    yield* this.close(AFTER.hero, 0.6);
  }

  protected tidy(): void {
    const { mitu, folk } = this;
    for (const one of this.begs) one.stop();
    this.screen.set({ records: false });
    this.put(mitu, AFTER.mitu, 2.4);
    folk.giveBack(mitu);
    folk.keep(mitu, true);
  }

  /** The two who speak hold up the free hand: no more blows. */
  protected hands(dt: number): void {
    [this.crew.boss, this.crew.second].forEach((man, i) => {
      const weight = this.begs[i].update(dt, 3);
      if (weight < 0.02) return;
      const { pose } = man;
      const chest = pose.worldPosition("Spine2", new THREE.Vector3());
      const to = this.hero.root.position.clone().sub(chest).setY(0).normalize();
      const { right } = axes(Math.atan2(to.x, to.z));
      const shake = Math.sin(performance.now() / 160) * 0.012;
      const hand = chest.addScaledVector(to, 0.38).addScaledVector(right, 0.2 + shake);
      hand.y += 0.12;
      pose.reach("Right", hand, right.clone().setY(-0.9), weight);
      pose.aimHand("Right", { fingers: new THREE.Vector3(0, 1, 0).addScaledVector(to, 0.2), palm: to }, weight);
      pose.curlFingers("Right", 0.12, weight);
    });
  }
}
