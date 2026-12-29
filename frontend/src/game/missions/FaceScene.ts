import type * as THREE from "three";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Mood } from "../../entities/Face";
import type { Player } from "../../entities/Player";
import type { Point } from "../../world/valopur/plan";
import type { Cycling } from "../Cycling";
import type { Answer, Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { useMissions } from "../missionStore";
import { wayTo } from "../steer";
import { type Story, until, wait } from "../story";
import { Action } from "./FilmScene";
import type { Party } from "./SuspectScene";
import { TalkScene } from "./TalkScene";
import { touchShoulder } from "./gestures";
import { SAYS } from "./traitorLines";
import { FIRST_TRAP, LOOKOUTS, SENTENCES, SUSPECTS, SUSPECT_NAMES, type Suspect, TRAITOR } from "./trap";

/** In front of the ironmonger's shop, beside the road. */
const IRONMAN: Point = [28.8, 12];
const HERO: Point = [28.6, 10.65];
/** So near he can lay his hand on his shoulder. */
const NEAR: Point = [28.75, 11.2];
const FROM: Point = [26.2, 9.6];
const MITU: Point = [27.1, 11.1];
const KALU: Point = [30.4, 11.2];
const TEAMAN: Point = [30.5, 9.8];
const NORTH = Math.PI;
/** The shop throws its shadow on them. */
const SHADE = 1.35;

/** Mission ট, last step: who was it, and what happens to him? */
export class FaceScene extends TalkScene {
  readonly name = "face";
  override readonly ridesIn = true;
  private readonly party: Party;
  private readonly cycling: Cycling;
  private readonly comforts = new Action();
  private answered: number | null = null;

  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    mark: THREE.Vector3,
    letter: string,
    folk: Townsfolk,
    cycling: Cycling,
    party: Party,
  ) {
    super(game, hero, screen, mark, letter, folk, [
      { body: party.mitu, seated: false },
      { body: party.kalu, seated: false },
      { body: party.teaman, seated: false },
      { body: party.crew.ironman, seated: false, stranger: true },
    ]);
    this.party = party;
    this.cycling = cycling;
    this.stage.room = 5;
    this.axis.set(0, 0, -1);
  }

  hint(at: THREE.Vector3): string | null {
    const near = this.tmp.subVectors(at, this.marker.root.position).length() < 9;
    return near && this.marker.shown ? "সবার সামনে সত্যিটা বলতে লাল চিহ্নের কাছে যাও" : null;
  }

  protected override halt(): void {
    if (this.cycling.busy) this.cycling.halt();
    else super.halt();
  }

  protected override settle(): void {
    if (this.cycling.busy) this.cycling.parkAt(23.4, 9.4, 0.4);
  }

  override answer(i: number): void {
    if (this.screen.view.part === "menu") this.answered = i;
  }

  protected *visit(): Story {
    yield* this.open();
    yield* this.gather();
    yield* this.accuse();
    yield* this.confess();
    yield* this.decide();
    yield* this.warned();
    yield* this.close(HERO, NORTH);
  }

  private *gather(): Story {
    const { hero, film, screen, party, folk } = this;
    const { mitu, kalu, teaman, crew } = party;
    const { ironman } = crew;
    void crew.load();
    yield* until(() => crew.loaded);
    crew.show(ironman);
    folk.clearRoad(true);
    const middle = this.on(HERO);
    const ring: [Character, Point, Mood][] = [
      [mitu, MITU, "calm"],
      [kalu, KALU, "calm"],
      [teaman, TEAMAN, "curious"],
      [ironman, IRONMAN, "worried"],
    ];
    for (const [who, at, mood] of ring) {
      this.put(who, at, wayTo(this.on(at), middle));
      this.fold(who);
      this.feel(mood, who);
      this.look(who, hero);
    }
    this.put(hero, FROM, wayTo(this.on(FROM), middle));
    this.feel("calm", hero);
    const { y } = middle;
    film.shoot([26.6, y + 2, 6.6], [27, y + 1.9, 7], [29, y + 1.2, 11.2], 46, 6, 1.15);
    this.send(hero, HERO);
    yield* wait(0.3);
    screen.set({ black: false });
    yield* until(() => !this.walks(hero));
    this.face(hero, teaman);
    yield* wait(0.4);
    yield* this.tell(hero, teaman, SAYS.one, "calm");
  }

  /** The player says who it was. Whoever is blamed for nothing does not forget it. */
  private *accuse(): Story {
    const { hero, party, film } = this;
    const { mitu, kalu, teaman } = party;
    const { y } = this.on(HERO);
    const trap = useMissions.getState().trap ?? FIRST_TRAP;
    film.shoot([25.8, y + 1.85, 7.4], [25.9, y + 1.84, 7.5], [28.9, y + 1.25, 10.9], 42, 30, 1.2);
    const names = SUSPECTS.map((who) => `${SUSPECT_NAMES[who]}। তাকে বলেছিলাম: ${LOOKOUTS[trap[who]].name}`);
    const who: Suspect = SUSPECTS[yield* this.ask(names)];
    useMissions.getState().blame(who === TRAITOR ? undefined : who);
    if (who === TRAITOR) return;
    const body = who === "kalu" ? kalu : teaman;
    this.face(hero, body);
    this.unfold(body);
    this.feel("angry", hero);
    this.pair(hero, body, 2.6, 38, 3, 1.15);
    yield* wait(0.9);
    yield* this.tell(body, hero, who === "kalu" ? SAYS.hurtKalu : SAYS.hurtTeaman, "angry");
    this.look(hero, mitu);
    this.feel("surprised", hero);
    this.unfold(mitu);
    yield* this.tell(mitu, hero, SAYS.wrong, "worried");
    this.feel("sad", hero, body);
    this.face(hero, body);
    yield* this.tell(hero, body, SAYS.sorry, "sad");
  }

  private *confess(): Story {
    const { hero, party } = this;
    const { mitu, kalu, teaman, crew } = party;
    const { ironman } = crew;
    this.face(hero, ironman);
    this.face(ironman, hero);
    for (const who of [mitu, kalu, teaman]) this.look(who, ironman);
    this.feel("surprised", kalu, teaman);
    this.feel("worried", ironman);
    this.pair(hero, ironman, 2.6, 40, 3, SHADE);
    yield* wait(0.7);
    yield* this.tell(hero, ironman, SAYS.why, "angry");
    this.unfold(ironman);
    yield* this.tell(ironman, hero, SAYS.debt, "sad");
  }

  /** He may stay in the party, or he has to go. */
  private *decide(): Story {
    const { hero, party, comforts } = this;
    const { ironman } = party.crew;
    this.portrait(ironman, hero, 30);
    const keeps = SENTENCES[yield* this.ask([SAYS.keep.text, SAYS.out.text])] === "keep";
    useMissions.getState().sentenceTo(keeps ? "keep" : "out");
    if (keeps) {
      yield* this.tell(hero, ironman, SAYS.keep, "calm");
      comforts.on = true;
      this.feel("happy", hero);
      this.feel("sad", ironman);
      this.put(hero, NEAR, wayTo(this.on(NEAR), this.on(IRONMAN)));
      const { y } = this.on(NEAR);
      this.film.shoot([27.5, y + 1.74, 9.7], [27.55, y + 1.73, 9.77], [28.85, y + 1.36, 11.6], 40, 5, SHADE);
      yield* wait(0.5);
      yield* this.film.say(ironman, SAYS.kept);
      comforts.on = false;
    } else {
      yield* this.tell(hero, ironman, SAYS.out, "angry");
      yield* this.tell(ironman, hero, SAYS.gone, "sad");
    }
  }

  /** What he knows about the plans of Moti Sardar. */
  private *warned(): Story {
    const { hero, party, film } = this;
    const { mitu, kalu, teaman, crew } = party;
    this.feel("worried", hero, mitu, kalu, teaman);
    yield* this.tell(crew.ironman, hero, SAYS.warns, "worried");
    this.feel("surprised", kalu, teaman);
    for (const who of [mitu, kalu, teaman, crew.ironman]) this.look(who, hero);
    this.face(hero, teaman);
    yield* this.tell(hero, teaman, SAYS.march, "angry");
    this.feel("happy", mitu, kalu);
    const { y } = this.on(HERO);
    film.shoot([27, y + 1.9, 7], [26.4, y + 2.1, 6.4], [29, y + 1.2, 11.2], 46, 4, 1.15);
    yield* wait(1.8);
  }

  /** The player chooses one of these; gives back which. */
  private *ask(texts: string[]): Generator<void, number, number> {
    const { screen } = this;
    const answers: Answer[] = texts.map((text) => ({ text, used: false }));
    this.answered = null;
    screen.set({ part: "menu", answers });
    yield* until(() => this.answered !== null);
    screen.set({ part: "busy", answers: null });
    return this.answered!;
  }

  protected override tidy(): void {
    this.comforts.stop();
    this.folk.clearRoad(false);
  }

  protected override hands(dt: number): void {
    touchShoulder(this.hero, "Right", this.party.crew.ironman, this.comforts.update(dt, 4));
  }
}
