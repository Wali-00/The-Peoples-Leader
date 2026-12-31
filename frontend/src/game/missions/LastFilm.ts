import * as THREE from "three";
import { AudioManager } from "../../audio/AudioManager";
import { BORN_LONG, type Mix } from "../../audio/Song";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import type { Hurt, Wound } from "../../world/props/Blood";
import type { ValopurWorld } from "../../world/valopur/ValopurWorld";
import type { Point } from "../../world/valopur/plan";
import type { Cycling } from "../Cycling";
import type { Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { type Story, wait } from "../story";
import type { EndCrew } from "./EndCrew";
import type { EndThings } from "./EndThings";
import { Grip } from "./Grip";
import { Procession } from "./Procession";
import { StormFilm, type StormLight } from "./StormFilm";

/** Those who live in the village and play in the last film. */
export interface EndCast {
  kalu: Character;
  mitu: Character;
  teacher: Character;
  rahim: Character;
  majhi: Character;
}

/** Sounds that go on; the film says how loud they are. */
const SOUNDS = { river: "bank.mp3", crowd: "murmur.mp3", car: "car.mp3", siren: "siren.mp3" };
/** The song stays low; under a voice the singer is silent, and only when Raju dies it is loud. */
const MIX: Record<"plain" | "tune" | "voice" | "death", Mix> = {
  plain: { voice: 0.4, music: 0.3 },
  tune: { voice: 0, music: 0.32 },
  voice: { voice: 0, music: 0.1 },
  death: { voice: 1.1, music: 0.6 },
};
/** So near to a corner of his way he already turns to the next one. */
const CORNER = 0.7;
/** The light of a shot. */
const FLASH = { color: "#ffd9a0", strong: 9 };

/** What all parts of the last film need: the people, the things, ways with corners, blood and sounds. */
export abstract class LastFilm extends StormFilm {
  override readonly ridesIn = true;
  protected readonly light: StormLight;
  protected readonly crew: EndCrew;
  protected readonly people: EndCast;
  protected readonly things: EndThings;
  protected readonly world: ValopurWorld;
  protected readonly grip: Grip;
  protected readonly lastWay: Procession;
  protected readonly loud: Record<keyof typeof SOUNDS, number> = { river: 0, crowd: 0, car: 0, siren: 0 };
  /** What hands do in the picture of just now. */
  protected gesture: ((dt: number) => void) | null = null;
  private readonly cycling: Cycling;
  /** false = only the instruments, as in the scenes of Mitu. */
  protected singer = true;
  /** Seconds that the line of a death still lasts. */
  private mourns = 0;
  private readonly ways = new Map<Character, { corners: Point[]; pace: number }>();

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
      ...[crew.raju, crew.granny, crew.sardar, ...crew.men, ...crew.police].map((body) => ({ body, seated: false, stranger: true })),
    ]);
    this.cycling = cycling;
    this.crew = crew;
    this.people = people;
    this.things = things;
    this.world = world;
    this.light = light;
    this.grip = new Grip((x, z) => hero.ground(x, z));
    this.lastWay = new Procession(things.bier, (x, z) => hero.ground(x, z));
    this.axis.set(0, 0, 1);
  }

  protected override halt(): void {
    if (this.cycling.busy) this.cycling.halt();
    else super.halt();
  }

  protected override settle(): void {
    if (this.cycling.busy) this.cycling.parkAt(3.4, 49.6, 0.6);
  }

  // ---- what the story says ----

  /** He goes round all these corners without a stop. */
  protected goes(who: Character, corners: Point[], pace: number): void {
    this.ways.set(who, { corners: corners.slice(1), pace });
    this.send(who, corners[0], pace);
  }

  protected arrived(who: Character): boolean {
    return !this.ways.has(who) && !this.walks(who);
  }

  /** These hold somebody now, and the film leaves their bodies alone. */
  protected seize(who: Character, men: Parameters<Grip["take"]>[1], turned: number, atOnce = false): void {
    for (const one of [who, ...Object.values(men)]) {
      this.ways.delete(one);
      this.lies(one);
    }
    this.grip.take(who, men, turned, atOnce);
  }

  /** Behind a cut: he is on his feet and does nothing. */
  protected fresh(...who: Character[]): void {
    for (const one of who) {
      this.ways.delete(one);
      this.stands(one);
      one.lying = false;
      one.play("idle", 0);
      one.setAnimationSpeed(1);
      this.look(one, null);
    }
  }

  /** Behind the black picture: he can be hurt here now. Everybody has to stand upright. */
  protected hurt(who: Character, where: Hurt): Wound {
    who.update(0);
    return this.things.blood.wound(who, where);
  }

  /** The dead do not get up: he lies as the end of his fall has him. */
  protected lieDead(who: Character, clip: "death_backward" | "death_forward", at: Point, turned: number): void {
    this.lies(who);
    who.play(clip, 0, true, true);
    who.setAnimationTime(9);
    who.setAnimationSpeed(0);
    who.update(0);
    this.crew.lay(who, at, turned);
  }

  protected sound(file: string, volume = 1): void {
    AudioManager.get().playEffect(file, volume);
  }

  /** The song goes on at this second, softly out of the part before, or after a moment without any sound. */
  protected sings(at: number, fade?: number, silent?: number): void {
    AudioManager.get().song.jump(at, fade, silent);
  }

  /** Raju dies: for a moment nothing is heard, then জন্ম আমার ধন্য হলো. */
  protected mourn(at: number, silent = 0.45): void {
    AudioManager.get().song.jump(at, 0, silent);
    this.mourns = silent + BORN_LONG;
  }

  /** The hour changes behind the black picture. */
  protected hour(now: "day" | "evening" | "night"): void {
    const { world, folk } = this;
    if (now !== (world.night ? "night" : world.evening ? "evening" : "day")) world.setHour(now);
    folk.setNight(now === "night");
  }

  protected *black(seconds: number): Story {
    this.screen.set({ black: true });
    yield* wait(seconds);
  }

  // ---- every frame ----

  override update(dt: number, free: boolean): boolean {
    const runs = super.update(dt, free);
    if (runs && this.holdsCamera) {
      for (const [who, way] of this.ways) this.turnCorner(who, way);
      this.grip.update(dt);
      this.things.car.update(dt);
      this.things.truck.update(dt);
      this.lastWay.update(dt);
    }
    return runs;
  }

  private turnCorner(who: Character, { corners, pace }: { corners: Point[]; pace: number }): void {
    if (corners.length === 0) {
      if (!this.walks(who)) this.ways.delete(who);
      return;
    }
    const { x, z } = who.root.position;
    const goal = this.goalOf(who);
    if (goal && Math.hypot(goal.x - x, goal.z - z) > CORNER) return;
    this.send(who, corners.shift()!, pace);
  }

  protected override hands(dt: number): void {
    super.hands(dt);
    this.grip.finish(dt);
    this.gesture?.(dt);
    this.lastWay.finish(dt);
    this.things.finish(dt);
    const { pistol } = this.things;
    if (pistol.flashes) {
      const { key } = this.light;
      pistol.root.updateMatrixWorld(true);
      key.color.set(FLASH.color);
      key.parent!.worldToLocal(pistol.root.localToWorld(key.position.set(0, 0.1, 0.42)));
      key.intensity = FLASH.strong;
    }
    this.playSounds();
    this.mourns = Math.max(0, this.mourns - dt);
    const speaks = this.film.speaks;
    const mix = speaks ? "voice" : this.mourns > 0 ? "death" : this.singer ? "plain" : "tune";
    AudioManager.get().song.mix(MIX[mix], speaks ? 0.25 : 0.8);
  }

  private playSounds(): void {
    for (const [name, file] of Object.entries(SOUNDS))
      AudioManager.get().playNearby(file, this.loud[name as keyof typeof SOUNDS]);
  }

  /** Behind the black picture: nothing of a scene is left for the next one. */
  protected sweep(): void {
    this.gesture = null;
    this.grip.loose();
    this.lastWay.leave();
    this.dark();
    this.ways.clear();
    this.loud.river = this.loud.crowd = this.loud.car = this.loud.siren = 0;
    this.crew.masked = false;
    this.things.clear();
  }

  protected override tidy(): void {
    super.tidy();
    this.sweep();
    this.playSounds();
    this.fresh(this.hero, ...Object.values(this.people), this.crew.raju, this.crew.granny, this.crew.sardar, ...this.crew.men, ...this.crew.police);
    this.crew.show();
  }
}
