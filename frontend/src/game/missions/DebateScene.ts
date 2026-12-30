import * as THREE from "three";
import { AudioManager } from "../../audio/AudioManager";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import type { ProofThings } from "../../world/props/ProofThings";
import type { Point } from "../../world/valopur/plan";
import type { Cycling } from "../Cycling";
import type { Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { useMissions } from "../missionStore";
import { type Story, until, wait } from "../story";
import type { Crowd } from "./Crowd";
import { Action } from "./FilmScene";
import type { PollCrew } from "./PollCrew";
import { TalkScene } from "./TalkScene";
import { LIES, NO_CAMPAIGN, PROOFS, PROOF_NAMES, type Proof } from "./campaign";
import { holdUp } from "./gestures";
import { SAYS } from "./pollLines";

/** In the middle of the bazaar: Moti Sardar with his men, and Shanto with his friends. */
export const RING = {
  sardar: [6.2, 8.3] as Point,
  men: [[4.7, 9.6], [4.6, 7.2]] as Point[],
  kalu: [10.2, 9.6] as Point,
  raju: [10.3, 7.2] as Point,
};
const HERO: { from: Point; at: Point } = { from: [12.4, 8.3], at: [8.3, 8.3] };
/** Kalu steps forward as a witness. */
const WITNESS: Point = [8.1, 9.5];
const EAST = Math.PI / 2;

/** Mission ঢ, last step: before the whole bazaar Moti Sardar tells three lies, and Shanto answers each with a proof. */
export class DebateScene extends TalkScene {
  readonly name = "debate";
  override readonly ridesIn = true;
  private readonly crew: PollCrew;
  private readonly kalu: Character;
  private readonly cycling: Cycling;
  private readonly crowd: Crowd;
  private readonly things: ProofThings;
  private readonly raises = new Action();
  /** What he holds up. */
  private shown: Proof = "deed";
  private answered: number | null = null;
  private murmur = 0;

  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    mark: THREE.Vector3,
    letter: string,
    folk: Townsfolk,
    cycling: Cycling,
    crew: PollCrew,
    kalu: Character,
    crowd: Crowd,
    things: ProofThings,
  ) {
    super(game, hero, screen, mark, letter, folk, [
      { body: kalu, seated: false },
      ...[crew.raju, crew.sardar, ...crew.men].map((body) => ({ body, seated: false, stranger: true })),
    ]);
    this.crew = crew;
    this.kalu = kalu;
    this.cycling = cycling;
    this.crowd = crowd;
    this.things = things;
    this.stage.at.set(7.4, 0, 8.3);
    this.stage.room = 6.5;
    this.axis.set(0, 0, -1);
  }

  hint(at: THREE.Vector3): string | null {
    const near = this.tmp.subVectors(at, this.marker.root.position).length() < 12;
    return near && this.marker.shown ? "মতি সর্দার সবার সামনে মিথ্যা বলছে। লাল চিহ্নের কাছে যাও" : null;
  }

  override answer(i: number): void {
    if (this.screen.view.part === "menu") this.answered = i;
  }

  protected override halt(): void {
    if (this.cycling.busy) this.cycling.halt();
    else super.halt();
  }

  protected override settle(): void {
    this.cycling.parkAt(20.2, 12.4, -EAST);
  }

  protected *visit(): Story {
    const { hero, kalu, crew, screen, film, crowd } = this;
    const { sardar, raju, men } = crew;
    yield* this.open();
    yield* until(() => crew.loaded);
    this.put(sardar, RING.sardar, EAST);
    men.forEach((man, i) => {
      this.put(man, RING.men[i], EAST);
      this.look(man, hero);
      this.fold(man);
    });
    this.put(kalu, RING.kalu, -EAST);
    this.put(raju, RING.raju, -EAST);
    this.put(hero, HERO.from, -EAST);
    for (const who of [kalu, raju, hero]) this.look(who, sardar);
    this.look(sardar, hero);
    this.fold(raju);
    this.feel("scornful", sardar, ...men);
    this.feel("angry", kalu);
    this.feel("worried", raju);
    this.feel("calm", hero);
    crowd.target = this.on(RING.sardar).setY(1.6);
    this.murmur = 0.5;
    film.shoot([14.6, 3.1, 5.4], [13.2, 2.7, 5.8], [6.6, 1.2, 8.8], 46, 5);
    this.send(hero, HERO.at);
    yield* wait(0.3);
    screen.set({ black: false });
    yield* until(() => !this.walks(hero));
    this.face(hero, sardar);
    this.face(sardar, hero);
    yield* wait(0.4);
    this.murmur = 0.1;
    let proofs = 0;
    for (const lie of LIES) if (yield* this.refute(lie)) proofs++;
    const missions = useMissions.getState();
    missions.canvass({ ...(missions.campaign ?? NO_CAMPAIGN), proofs });
    yield* this.witness();
    yield* this.close([13, 11.2], EAST);
  }

  /** One lie, and the proof against it. True = he found the right one at once. */
  private *refute({ says, proof, answer }: (typeof LIES)[number]): Generator<void, boolean, number> {
    const { hero, screen, crowd, film } = this;
    const { sardar } = this.crew;
    crowd.target = this.on(RING.sardar).setY(1.6);
    yield* this.tell(sardar, hero, says, "scornful");
    this.still(hero);
    crowd.target = this.on(HERO.at).setY(1.6);
    const tried = new Set<Proof>();
    for (;;) {
      this.feel("calm", hero);
      this.portrait(hero, sardar, 40, 34);
      this.answered = null;
      screen.set({
        part: "menu",
        ask: "কোন প্রমাণ দেখাবে?",
        answers: PROOFS.map((one) => ({ text: PROOF_NAMES[one], used: tried.has(one) })),
      });
      yield* until(() => this.answered !== null);
      screen.set({ part: "busy", ask: null, answers: null });
      this.shown = PROOFS[this.answered!];
      this.raises.on = true;
      // from the side of Moti Sardar one sees what he holds up, and his face beside it
      film.shoot([6.7, 1.72, 9.1], [6.8, 1.71, 9.05], [8.25, 1.52, 8.15], 38, 6);
      yield* wait(0.6);
      if (this.shown === proof) break;
      tried.add(this.shown);
      this.murmur = 0.7;
      yield* wait(1);
      this.raises.on = false;
      this.feel("scornful", sardar);
      this.feel("worried", hero);
      this.portrait(sardar, hero, 3);
      yield* wait(1.5);
      this.murmur = 0.1;
    }
    yield* film.say(hero, answer);
    this.feel("angry", sardar);
    this.applause(1.9);
    film.shoot([9.9, 2.5, 6.1], [9.6, 2.4, 6.2], [6.6, 1.2, 10.4], 50, 4);
    yield* wait(1.9);
    this.raises.on = false;
    return tried.size === 0;
  }

  /** Kalu himself says where the money of the shopkeepers has gone. */
  private *witness(): Story {
    const { hero, kalu, crowd } = this;
    const { sardar, raju, men } = this.crew;
    this.send(kalu, WITNESS);
    this.look(hero, kalu);
    this.look(raju, kalu);
    this.film.shoot([6.9, 1.85, 6.2], [7.1, 1.8, 6.3], [8.6, 1.35, 9.2], 44, 4);
    yield* until(() => !this.walks(kalu));
    this.face(kalu, sardar);
    this.face(sardar, kalu);
    for (const man of men) this.look(man, kalu);
    crowd.target = this.on(WITNESS).setY(1.6);
    yield* wait(0.3);
    this.feel("surprised", raju, ...men);
    yield* this.tell(kalu, sardar, SAYS.witness, "angry");
    this.murmur = 0.8;
    this.feel("happy", hero);
    yield* wait(0.5);
    this.murmur = 0.3;
    yield* this.tell(sardar, kalu, SAYS.price, "angry");
    this.feel("happy", raju);
    this.murmur = 0;
    this.applause(2.6);
    this.film.shoot([13.4, 2.6, 6.2], [13.9, 2.8, 6.0], [7.4, 1.25, 8.9], 44, 4);
    yield* wait(2.8);
  }

  private applause(seconds: number): void {
    this.murmur = 0;
    this.crowd.applaud(seconds);
    AudioManager.get().playEffect("clap.mp3", 0.65);
  }

  protected override tidy(): void {
    this.raises.stop();
    this.murmur = 0;
    AudioManager.get().playNearby("murmur.mp3", 0);
    for (const thing of Object.values(this.things.all)) thing.visible = false;
  }

  protected override hands(dt: number): void {
    AudioManager.get().playNearby("murmur.mp3", this.murmur);
    holdUp(this.hero, this.things.all[this.shown], this.raises.update(dt, 5));
  }
}
