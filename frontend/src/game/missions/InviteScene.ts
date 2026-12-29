import type * as THREE from "three";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import type { Cycling } from "../Cycling";
import type { Answer, Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { useMissions } from "../missionStore";
import { type Story, until, wait } from "../story";
import { type Call, CallScene } from "./CallScene";
import type { Line } from "./Film";
import { Action } from "./FilmScene";
import { touchShoulder } from "./gestures";
import type { Guest } from "./guests";
import { SAYS } from "./meetingLines";

/** How Shanto calls each of the five to the meeting. */
export const INVITES: Record<Guest, Call> = {
  mitu: {
    friend: true,
    hint: "মিতুকে সভার কথা বলতে লাল চিহ্নের কাছে যাও",
    guest: [-49.95, 25.9],
    from: [-53.2, 26.15],
    hero: [-51.05, 25.9],
    side: [0, -1],
    parking: [-55.6, 28, 1.7],
    parts: [
      ["shanto", SAYS.mitu, "happy", "curious"],
      ["guest", SAYS.camera, "happy", "happy"],
    ],
  },
  teaman: {
    hint: "চাচাকে সভার কথা বলতে লাল চিহ্নের কাছে যাও",
    guest: [27.35, 3.3],
    from: [25.5, 6.1],
    hero: [27.3, 4.55],
    side: [1, 0],
    parking: [30.4, 5.2, 1.57],
    byRoad: true,
    parts: [
      ["shanto", SAYS.tea, "calm", "curious"],
      ["guest", SAYS.shut, "happy", "happy"],
    ],
  },
  teacher: {
    hint: "মাস্টার মশাইকে সভার কথা বলতে লাল চিহ্নের কাছে যাও",
    guest: [11.3, -57.3],
    from: [13.9, -54.3],
    hero: [12.1, -56.45],
    side: [1, -1],
    parking: [15, -53.4, -2.2],
    parts: [
      ["shanto", SAYS.sir, "calm", "curious"],
      ["guest", SAYS.bench, "happy", "happy"],
    ],
  },
  rahim: {
    hint: "রহিম চাচাকে সভার কথা বলতে লাল চিহ্নের কাছে যাও",
    guest: [32.95, -125.45],
    from: [29, -127.1],
    hero: [31.85, -125.95],
    side: [-0.4, 1],
    parking: [28.4, -129.4, 1.2],
    parts: [
      ["shanto", SAYS.uncle, "calm", "happy"],
      ["guest", SAYS.land, "happy", "happy"],
    ],
  },
  majhi: {
    hint: "মাঝি চাচাকে সভার কথা বলতে লাল চিহ্নের কাছে যাও",
    guest: [81.4, -48.6],
    from: [78.1, -47.1],
    hero: [80.35, -48.2],
    side: [0.4, 1],
    parking: [76.4, -45.4, 1.8],
    parts: [
      ["shanto", SAYS.boat, "calm", "worried"],
      ["guest", SAYS.sink, "sad", "worried"],
    ],
  },
};

/** What Shanto can say to somebody who is threatened; only one thing helps. */
const ANSWERS: Line[] = [SAYS.brave, SAYS.together, SAYS.buy];
const RIGHT = 1;

/** Mission চ, second step: Shanto calls somebody to the meeting. There are five of these short films. */
export class InviteScene extends CallScene {
  readonly name = "invite";
  /** He has said something that did not help, and that took time. */
  onWrong: () => void = () => {};
  private readonly guest: Guest;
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
    guest: Guest,
    body: Character,
    hides?: Character,
  ) {
    super(game, hero, screen, mark, letter, folk, cycling, body, { ...INVITES[guest], hides });
    this.guest = guest;
  }

  /** Whoever is invited needs no second visit. */
  override get called(): boolean {
    return !useMissions.getState().invited.includes(this.guest);
  }

  override answer(i: number): void {
    const { view } = this.screen;
    if (view.part === "menu" && !view.answers?.[i].used) this.answered = i;
  }

  /** The boatman is afraid of Moti Sardar: what does he have to hear? */
  protected override *more(): Story {
    const { hero, body, screen } = this;
    if (this.guest !== "majhi") return;
    const used = new Set<number>();
    while (!used.has(RIGHT)) {
      const answers: Answer[] = ANSWERS.map(({ text }, i) => ({ text, used: used.has(i) }));
      this.answered = null;
      this.portrait(body, hero, 30);
      screen.set({ part: "menu", answers });
      yield* until(() => this.answered !== null);
      const said = this.answered!;
      screen.set({ part: "busy", answers: null });
      used.add(said);
      this.comforts.on = said === RIGHT;
      yield* this.tell(hero, body, ANSWERS[said], "calm");
      if (said === RIGHT) break;
      this.onWrong();
      this.feel("worried", hero);
      yield* this.tell(body, hero, SAYS.hungry, "doubtful");
    }
    this.feel("happy", hero);
    yield* this.tell(body, hero, SAYS.agree, "happy");
    this.comforts.on = false;
    this.pair(hero, body, 2.7, 36, 3);
    yield* wait(0.8);
  }

  protected override goOn(): void {
    useMissions.getState().invite(this.guest);
  }

  protected override tidy(): void {
    super.tidy();
    this.comforts.stop();
  }

  protected override hands(dt: number): void {
    super.hands(dt);
    touchShoulder(this.hero, "Right", this.body, this.comforts.update(dt, 4));
  }
}
