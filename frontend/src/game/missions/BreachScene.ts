import * as THREE from "three";
import { AudioManager } from "../../audio/AudioManager";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import type { RiverDam } from "../../world/props/RiverDam";
import type { Point } from "../../world/valopur/plan";
import type { Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { type Story, until, wait } from "../story";
import type { DamCrew } from "./DamCrew";
import type { DamWork } from "./DamWork";
import { Action } from "./FilmScene";
import { TalkScene } from "./TalkScene";
import { axes } from "./body";
import { carrySack } from "./carrySack";
import { AFTER } from "./dam";
import { SAYS } from "./damLines";
import { touchShoulder } from "./gestures";

const [EAST, WEST] = [Math.PI / 2, -Math.PI / 2];
const RAJU: { at: Point; back: Point; helps: Point } = { at: [58.7, -112.9], back: [57.4, -114.8], helps: [58.3, -113.0] };
const HERO: { at: Point; near: Point } = { at: [56.6, -110.6], near: [58.55, -110.5] };
const KALU: { at: Point; gap: Point } = { at: [56.1, -112.2], gap: [60.35, -111.5] };
const RAHIM: Point = [55.1, -108.7];

/** Mission দ: the bank breaks. Kalu holds the water back with his own body until the gap is closed. */
export class BreachScene extends TalkScene {
  readonly name = "breach";
  private readonly crew: DamCrew;
  private readonly rahim: Character;
  private readonly kalu: Character;
  private readonly dam: RiverDam;
  private readonly work: DamWork;
  private readonly sacks: [THREE.Mesh, THREE.Mesh];
  private readonly nightfall: () => void;
  private readonly braces = new Action();
  private readonly carries = new Action();
  private readonly touch = new Action();
  private time = 0;

  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    mark: THREE.Vector3,
    letter: string,
    folk: Townsfolk,
    crew: DamCrew,
    rahim: Character,
    kalu: Character,
    dam: RiverDam,
    work: DamWork,
    nightfall: () => void,
  ) {
    super(game, hero, screen, mark, letter, folk, [
      { body: rahim, seated: false },
      { body: kalu, seated: false },
      { body: crew.raju, seated: false, stranger: true },
    ]);
    this.crew = crew;
    this.rahim = rahim;
    this.kalu = kalu;
    this.dam = dam;
    this.work = work;
    this.nightfall = nightfall;
    this.sacks = [dam.sack(), dam.sack()];
    game.scene.add(...this.sacks);
    this.stage.room = 7;
    this.axis.set(0, 0, 1);
  }

  hint(): string | null {
    return null;
  }

  /** It begins by itself, as soon as all holes are closed. */
  protected override starts(): boolean {
    return this.work.won;
  }

  override get called(): boolean {
    return false;
  }

  protected override settle(): void {
    this.work.stop();
  }

  protected *visit(): Story {
    const { crew } = this;
    yield* this.open();
    yield* until(() => crew.loaded);
    yield* this.breaks();
    yield* this.kaluHolds();
    yield* this.pass("কিছুক্ষণ পরে", () => this.patched());
    yield* this.itHolds();
    yield* this.pass("সন্ধ্যায়", () => this.nightfall());
    yield* this.close(AFTER, 2.4);
  }

  private *breaks(): Story {
    const { hero, screen, film, crew, rahim, kalu, dam } = this;
    const { raju } = crew;
    const gap = this.on(KALU.gap);
    this.put(raju, RAJU.at, WEST);
    this.put(hero, HERO.at, EAST);
    this.put(kalu, KALU.at, EAST);
    this.put(rahim, RAHIM, EAST);
    this.face(raju, hero);
    for (const who of [hero, kalu, rahim]) this.face(who, raju);
    this.feel("worried", raju, hero, kalu, rahim);
    this.portrait(raju, hero, 4);
    screen.set({ black: false });
    yield* wait(0.3);
    yield* film.say(raju, SAYS.big);
    film.silence();
    // and there it goes
    film.shoot([56.7, 1.75, -106.5], [56.9, 1.65, -106.9], [60.2, 0.35, -111.4], 40, 5);
    this.send(raju, RAJU.back, 2.6);
    for (const who of [hero, kalu, rahim]) this.face(who, gap);
    yield* wait(0.35);
    dam.burst(true);
    AudioManager.get().playEffect("wade.mp3", 1);
    AudioManager.get().playEffect("splash.mp3", 1);
    yield* wait(1.9);
    this.face(raju, gap);
  }

  private *kaluHolds(): Story {
    const { hero, film, kalu, dam, crew } = this;
    this.face(kalu, hero);
    this.look(hero, kalu);
    yield* this.tell(kalu, hero, SAYS.turn, "angry");
    film.silence();
    film.shoot([56.4, 1.5, -108.0], [56.7, 1.45, -108.3], [59.6, 0.7, -111.6], 42, 5);
    this.send(kalu, KALU.gap, 4.4);
    this.look(hero, kalu);
    this.look(crew.raju, kalu);
    yield* until(() => !this.walks(kalu));
    AudioManager.get().playEffect("splash.mp3", 1);
    // with his back to the river he fills the gap
    this.put(kalu, KALU.gap, WEST);
    kalu.play("idle", 0.2);
    this.lies(kalu);
    this.still(kalu);
    this.braces.on = true;
    dam.braced();
    this.feel("angry", kalu);
    this.look(kalu, hero);
    film.shoot([57.6, 1.25, -110.2], [57.8, 1.25, -110.4], [60.2, 1.0, -111.5], 40, 4);
    yield* wait(2);
    // Shanto comes with the first bag
    this.carries.on = true;
    this.carries.far = 1;
    this.put(hero, HERO.at, EAST);
    this.send(hero, HERO.near, 1.3);
    this.still(hero);
    this.feel("worried", hero);
    film.shoot([59.5, 1.6, -108.6], [59.55, 1.6, -108.75], [57.8, 1.35, -110.6], 40, 5);
    yield* wait(0.5);
    yield* film.say(hero, SAYS.hold);
    film.silence();
    film.shoot([56.9, 1.75, -114.4], [57.2, 1.65, -114.1], [59.8, 0.85, -111.3], 42, 4);
    yield* wait(1.4);
  }

  /** Behind the black picture: the wall of bags is there, and the water has gone down a little. */
  private patched(): void {
    const { hero, kalu, rahim, crew, dam } = this;
    this.stop();
    this.stands(kalu);
    dam.patched();
    dam.level = 0.8;
    this.put(kalu, [58.0, -111.2], WEST);
    this.put(hero, [57.38, -111.2], EAST);
    this.put(rahim, [57.0, -109.2], 2.4);
    this.put(crew.raju, [57.6, -113.2], 0.4);
    this.face(kalu, hero);
    this.face(hero, kalu);
    this.face(crew.raju, kalu);
    this.look(rahim, hero);
    this.feel("happy", hero, rahim, crew.raju, kalu);
  }

  private *itHolds(): Story {
    const { screen, film, rahim, hero, kalu } = this;
    film.shoot([58.0, 1.8, -106.2], [58.1, 1.7, -106.7], [59.7, 0.55, -111.4], 44, 5);
    screen.set({ black: false });
    yield* wait(1.8);
    this.face(rahim, hero);
    yield* this.tell(rahim, hero, SAYS.held, "happy");
    film.silence();
    this.touch.on = true;
    this.pair(kalu, hero, 1.9, 36, 4);
    yield* wait(2.6);
  }

  // ---- small things ----

  private stop(): void {
    for (const action of [this.braces, this.carries, this.touch]) action.stop();
    for (const sack of this.sacks) sack.visible = false;
  }

  protected override tidy(): void {
    this.stop();
    this.stands(this.kalu);
    this.kalu.play("idle", 0);
  }

  protected override hands(dt: number): void {
    const { hero, kalu, sacks } = this;
    this.time += dt;
    carrySack(hero, sacks[0], this.carries.far);
    touchShoulder(hero, "Right", kalu, this.touch.update(dt, 4));
    const far = this.braces.update(dt, 6);
    if (far > 0.02) brace(kalu, this.time, far);
  }
}

/** He leans back against the water, and his hands hold the edges of the gap. */
function brace(who: Character, time: number, weight: number): void {
  const { pose, root } = who;
  const { ahead, right } = axes(root.rotation.y);
  const shakes = Math.sin(time * 23) * 0.006 + Math.sin(time * 9.1) * 0.01;
  pose.bow((-0.1 + shakes) * weight);
  root.updateMatrixWorld(true);
  for (const [side, way] of [["Right", 1], ["Left", -1]] as const) {
    const out = right.clone().multiplyScalar(way);
    const wrist = pose.worldPosition(`${side}Arm`).addScaledVector(out, 0.42).addScaledVector(ahead, 0.02);
    wrist.y -= 0.42;
    pose.reach(side, wrist, out.clone().setY(-0.2).addScaledVector(ahead, 0.3).normalize(), weight);
    pose.aimHand(side, { fingers: out.clone().setY(-0.45), palm: ahead.clone().negate().setY(-0.8) }, weight);
    pose.curlFingers(side, 0.3, weight);
  }
}
