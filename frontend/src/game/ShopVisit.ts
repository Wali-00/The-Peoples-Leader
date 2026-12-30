import * as THREE from "three";
import type { Game } from "../engine/Game";
import type { Player } from "../entities/Player";
import { MissionMarker } from "../world/MissionMarker";
import type { Offer } from "./missions/choice";
import type { ElectionSymbol, Form } from "./missions/nomination";
import type { Purchase } from "./missions/roofWork";
import type { Trap } from "./missions/trap";
import type { Share, Voter } from "./missions/vote";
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
export type MeetingScene = "summons" | "invite" | "meeting";
/** The scenes of the seventh mission. */
export type ReliefScene = "card" | "register" | "store" | "photo" | "gift";
/** The scenes of the eighth mission. */
export type StormScene = "storm" | "jetty" | "rescue" | "shelter";
/** The scenes of the ninth mission. */
export type RoofScene = "ruin" | "give" | "budget" | "haul" | "nailing" | "opening";
/** The scenes of the tenth mission. */
export type PosterScene = "tear" | "accounts" | "press" | "watch" | "catch" | "proof";
/** The scenes of the eleventh mission. */
export type TraitorScene = "suspect" | "ask" | "trap" | "spot" | "face";
/** The scenes of the twelfth mission. */
export type PeaceScene = "elder" | "signs" | "gather" | "block";
/** The scenes of the thirteenth mission. */
export type SirScene = "bedside" | "errand" | "office";
/** The scenes of the fourteenth mission. */
export type PollScene = "canvass" | "tour" | "debate";
/** The scenes of the fifteenth mission. */
export type VoteStep = "ballot" | "voters" | "guard" | "result";
/** The scenes of the sixteenth mission. */
export type BribeStep = "bricks" | "envelope" | "opens";
/** The scenes of the seventeenth mission. */
export type DamStep = "dam" | "breach" | "fireside";
/** The scenes of the eighteenth mission. */
export type FileStep = "clues" | "lock" | "eaten" | "threat";
/** The scenes of the nineteenth mission. */
export type MpStep = "rally" | "ride" | "won" | "hearth";
/** The scenes of the last mission. */
export type EndStep = "tracks" | "captive" | "freed" | "orphaned" | "ending";
export type ChoiceStep = "funds" | "sako" | "mud" | "decide";
/** Places where a mission goes on. */
export type SceneName =
  | "desk" | "mitu" | "bed" | "letter" | "headman" | LandScene | NightScene | BazaarScene | MeetingScene
  | ReliefScene | StormScene | RoofScene | PosterScene | TraitorScene | PeaceScene | SirScene | PollScene
  | VoteStep | ChoiceStep | BribeStep | DamStep | FileStep | MpStep | EndStep
  | "retry";

/** In these scenes the player clicks on something in the picture itself. */
export const CLICKED: ReadonlySet<ShopName | SceneName | null> = new Set(["desk", "trunk", "register", "photo", "accounts", "clues"]);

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
  /** What it is about, over the answers; null = just "what does he say". */
  ask: string | null;
  /** Minutes since midnight, while something has to be done in time; null = no hurry. */
  clock: number | null;
  /** Its first and its last minute; null = from noon to the evening. */
  hours: [from: number, to: number] | null;
  /** Whom he has to bring somewhere before that time, and who is on the van already; null = nobody. */
  riders: { name: string; done: boolean }[] | null;
  /** It has gone wrong: he can only begin once more. */
  failed: Failure | null;
  /** Metres to those whom he follows in secret; null = he follows nobody. */
  gap: number | null;
  /** One of them looks round just now. */
  watched: boolean;
  /** One looks through Mitu's camera and has taken so many pictures; null = no camera. */
  photos: number | null;
  /** He fetches people with the boat; null = he does something else. */
  rescue: Rescue | null;
  /** He collects money for the roof; null = he does not. */
  fund: Fund | null;
  /** He buys what the roof needs, with so much money; null = he is not in that shop. */
  budget: number | null;
  /** He drives the van with the tin; null = he does something else. */
  load: Load | null;
  /** He works on the roof; null = he does not. */
  nailing: Nailing | null;
  /** He decides who hears of which place; null = he does something else. */
  trap: Trap | null;
  /** He chooses what stands on the placards; null = he does something else. */
  signs: number[] | null;
  /** So many people walk with him in the march; null = there is no march. */
  march: number | null;
  /** The form of a candidate, large on the screen; null = he does not look at it. */
  form: Form | null;
  /** A guard is near him at night; null = nobody. */
  sneak: Sneak | null;
  /** He drives through the village with the loudspeaker; null = he does something else. */
  tour: Tour | null;
  /** He is in the booth and has his symbol on the ballot; null = he does not vote. */
  ballot: ElectionSymbol | null;
  /** The line of the voter list that he looks at; null = none. */
  voter: Voter | null;
  /** The result of the election is shown; null = not yet. */
  tally: Share[] | null;
  /** He walks over the swaying bridge of bamboo; null = he does something else. */
  balance: Balance | null;
  /** What can be built with the money of this year, while he has to choose; null = nothing. */
  offers: Offer[] | null;
  /** He closes the holes in the bank of the river; null = he does something else. */
  dam: Flood | null;
  /** He turns the wheels of a lock; wrong = the last number did not open it. null = there is no lock. */
  lock: { wrong: boolean } | null;
  /** The story of the game is over: the last words, and who has made it. */
  ending: boolean;
}

/** How high the water stands, 0..100, and how many holes are not closed yet. */
export interface Flood {
  water: number;
  left: number;
}

/** On the bridge of bamboo. */
export interface Balance {
  /** How far he leans, from -1 (he falls to the left) to 1. It moves all the time: read it for every picture. */
  lean: { at: number };
  /** He brings somebody back. */
  leads: boolean;
}

/** How the campaign goes: how many of a hundred trust him, and who has heard him. */
export interface Tour {
  trust: number;
  heard: number;
  spots: number;
  hamlets: number;
}

/** How sure the guard is that somebody is there, and how much Shanto has seen of him; both 0..10. */
export interface Sneak {
  notices: number;
  seen: number;
}

/** Who has given money for the roof; given = null: he has not asked there yet. */
export interface Fund {
  money: number;
  givers: { name: string; given: number | null }[];
}

/** How restless the tin on the van is, 0..10, and how many sheets have fallen. */
export interface Load {
  loose: number;
  fallen: number;
}

/** A blow with the hammer, a sheet that has to be put into its place, or a push for a van in the mud. */
export interface Nailing {
  part: "sheet" | "nail" | "push";
  /** Where the needle is, 0..1. It moves all the time: read it for every picture. */
  needle: { at: number };
  /** The green part: its middle and half its width, 0..1. */
  green: { at: number; half: number };
  /** Sheets that are fixed, nails that are in this one, and nails that were bent; or good pushes and bad ones. */
  sheets: number;
  nails: number;
  bent: number;
}

/** How the rescue with the boat goes; a new object whenever something changes. */
export interface Rescue {
  /** Seconds until the water is too high. */
  left: number;
  /** People in the boat, and people in the school. */
  aboard: number;
  saved: number;
  /** So many hits the boat still bears. */
  whole: number;
}

/** His chest is so high over his feet. */
const CHEST = 1.2;

/** Why something has gone wrong, and what helps. */
export interface Failure {
  title: string;
  text: string;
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
  /** He is on the road meanwhile and drives: people and traffic see him. */
  drivesBy = false;
  /** Its mission is not on, or at another step: nothing begins here, wherever he walks. */
  asleep = false;
  /** While it holds Shanto, but not the camera: the player may look round this point. */
  looksAt: THREE.Vector3 | null = null;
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

  /** The player has chosen the words for the placards. */
  paint?(signs: number[]): void;

  /** The player has chosen his symbol for the election. */
  elect?(symbol: ElectionSymbol): void;

  /** The player has decided what he buys for the roof. */
  spend?(bought: Purchase): void;

  /** The player has decided who hears of which place. */
  lay?(trap: Trap): void;

  /** The mouse is here: -1..1 across and up the picture. True over something he can take. */
  point?(x: number, y: number): boolean;

  /** The player clicks here. */
  pick?(x: number, y: number): void;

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
    if (!this.story && free && this.starts() && !this.asleep) this.story = this.visit();
    if (this.story?.next(dt).done) this.story = null;
    return this.story !== null;
  }

  /** He could walk straight to the signal: he does not stand behind a wall. */
  private readonly free = (): boolean => {
    const from = this.hero.root.position.clone();
    const to = this.marker.root.position.clone();
    from.y = to.y = Math.max(from.y, to.y) + CHEST;
    return this.game.world.clearView(from, to, 0) >= from.distanceTo(to) - 0.05;
  };

  /** What begins the visit: he comes to the red signal. */
  protected starts(): boolean {
    return this.marker.entered(this.hero.root.position, this.free);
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
    hero.stand(0, null, false);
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
