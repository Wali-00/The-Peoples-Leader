import * as THREE from "three";
import type { Game } from "../engine/Game";
import type { Player } from "../entities/Player";
import { MissionMarker } from "../world/MissionMarker";
import type { Story } from "./story";

/** Shops with a menu. */
export type ShopName = "salon" | "cloth" | "shoes" | "tea";
/** The scenes of the third mission. */
export type LandScene = "rahim" | "trunk" | "field" | "promise" | "ghat" | "verdict";
/** The scenes of the fourth mission. */
export type NightScene = "plan" | "fetch" | "den" | "victory" | "farewell";
/** The scenes of the fifth mission. */
export type BazaarScene =
  | "teaman" | "druggist" | "fruiterer" | "ironman" | "raju" | "unite" | "raid" | "justice" | "party";
/** The scenes of the sixth mission. */
export type MeetingScene = "summons" | "invite" | "late" | "meeting";
/** Places where a mission goes on. */
export type SceneName =
  | "desk" | "mitu" | "bed" | "letter" | "headman" | LandScene | NightScene | BazaarScene | MeetingScene;

/** What the screen shows while he walks through the bazaar and visits a shop. */
export interface VisitView {
  /** walk = the player moves him; menu = he chooses; work = he is being served. */
  part: "walk" | "busy" | "menu" | "work";
  /** The shop he is in, null in the street. */
  shop: ShopName | SceneName | null;
  hint: string | null;
  black: boolean;
  /** A short film runs: black bars, and nothing else on the screen. */
  film: boolean;
  /** One sees the picture of Mitu's video camera. */
  records: boolean;
  /** Words on the black picture, e.g. that a night has gone by. */
  card: string | null;
  /** What somebody says in it. */
  line: { name: string; text: string } | null;
  /** A drawing in the corner that he looks at while he searches: the address of the picture. */
  map: string | null;
  /** What he can say now, in the part "menu". */
  answers: Answer[] | null;
  /** Minutes since midnight, while something has to be done in time; null = no hurry. */
  clock: number | null;
  /** The time is over: he can only begin once more. */
  late: boolean;
}

/** Something Shanto can say. used = he has tried it, and it did not help. */
export interface Answer {
  text: string;
  used: boolean;
}

/** The screen of the village: a visit changes a part of the view. */
export interface Screen {
  readonly view: VisitView;
  set(change: Partial<VisitView>): void;
}

/**
 * One service in a shop: Shanto steps on the red signal, the story of the visit
 * runs, and in the end he walks away again.
 */
export abstract class ShopVisit {
  abstract readonly name: ShopName | SceneName;
  readonly marker: MissionMarker;
  holdsHero = false;
  holdsCamera = false;
  /** It begins also when he comes on his bicycle. */
  readonly ridesIn: boolean = false;
  protected readonly game: Game;
  protected readonly hero: Player;
  protected readonly screen: Screen;
  /** While the visit runs nothing may stand nearer than `room` metres to this point. */
  readonly stage: { at: THREE.Vector3; room: number };
  /** What the player has pressed in the menu. */
  protected choice: "buy" | "leave" | null = null;
  protected readonly tmp = new THREE.Vector3();
  private story: Story | null = null;

  /** letter = the sign of the mission that goes on here. */
  constructor(game: Game, hero: Player, screen: Screen, mark: THREE.Vector3, letter?: string) {
    this.game = game;
    this.hero = hero;
    this.screen = screen;
    this.marker = new MissionMarker(mark, letter);
    this.stage = { at: mark.clone(), room: 2.2 };
    game.scene.add(this.marker.root);
  }

  /** The visit from the first step to the last. */
  protected abstract visit(): Story;

  /** The player has chosen what Shanto says. */
  answer?(i: number): void;

  /** After everybody moved: faces, hands and the camera. */
  abstract finish(dt: number): void;

  /** Words of help for somebody at this place, or null if he is not near. */
  abstract hint(at: THREE.Vector3): string | null;

  /** Its red signal is wanted now; false = he is there already and looks round himself. */
  get called(): boolean {
    return true;
  }

  get running(): boolean {
    return this.story !== null;
  }

  /** True while the visit runs. free = he is not in another shop. */
  update(dt: number, free: boolean): boolean {
    this.marker.update(dt);
    if (!this.story && free && this.starts()) this.story = this.visit();
    if (this.story?.next(dt).done) this.story = null;
    return this.story !== null;
  }

  /** What begins the visit: he steps on the red signal. */
  protected starts(): boolean {
    return this.marker.entered(this.hero.root.position);
  }

  pay(): void {
    if (this.screen.view.part === "menu") this.choice = "buy";
  }

  leave(): void {
    if (this.screen.view.part === "menu") this.choice = "leave";
  }

  /** The player drags the picture: radians. */
  abstract turnCamera(by: number): void;

  /** He walks slowly to a point nearby while the picture turns black. */
  protected *walkTo(to: THREE.Vector3): Story {
    const { hero } = this;
    const from = hero.root.position.clone();
    const seconds = Math.max(0.5, from.distanceTo(to) / 1.25);
    const facing = Math.atan2(to.x - from.x, to.z - from.z);
    hero.play("walk", 0.2);
    hero.setAnimationSpeed(0.75);
    for (let t = 0; t < seconds; t += yield) {
      hero.root.position.lerpVectors(from, to, t / seconds);
      this.turnHero(facing, 0.12);
      if (t > seconds - 0.4) this.screen.set({ black: true });
    }
  }

  protected turnHero(to: number, share: number): void {
    const { rotation } = this.hero.root;
    const off = to - rotation.y;
    rotation.y += Math.atan2(Math.sin(off), Math.cos(off)) * share;
  }

  dispose(): void {
    this.marker.dispose();
  }
}
