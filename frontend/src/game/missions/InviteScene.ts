import * as THREE from "three";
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
import type { Line } from "./Film";
import { Action } from "./FilmScene";
import { TalkScene } from "./TalkScene";
import { greet, touchShoulder } from "./gestures";
import type { Guest } from "./guests";
import { SAYS } from "./meetingLines";

/** Something in a talk: who says it, and how both look meanwhile. */
type Part = [who: "guest" | "shanto", line: Line, speaks: Mood, listens: Mood];

/** How Shanto calls one of the five to the meeting: where both stand, and what they say. */
interface Invite {
  /** Words of help for somebody who comes near. */
  hint: string;
  guest: Point;
  from: Point;
  hero: Point;
  /** The camera looks from this side. */
  side: Point;
  /** Here his bicycle stands meanwhile: its hind wheel, and the way it looks. */
  parking: [x: number, z: number, turned: number];
  parts: Part[];
  /** Somebody who usually stands where the film plays. */
  hides?: Character;
  /** The film plays on the edge of the main road. */
  byRoad?: boolean;
}

export const INVITES: Record<Guest, Invite> = {
  mitu: {
    hint: "মিতুকে সভার কথা বলতে লাল চিহ্নে দাঁড়াও",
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
    hint: "চাচাকে সভার কথা বলতে লাল চিহ্নে দাঁড়াও",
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
    hint: "মাস্টার মশাইকে সভার কথা বলতে লাল চিহ্নে দাঁড়াও",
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
    hint: "রহিম চাচাকে সভার কথা বলতে লাল চিহ্নে দাঁড়াও",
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
    hint: "মাঝি চাচাকে সভার কথা বলতে লাল চিহ্নে দাঁড়াও",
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
export class InviteScene extends TalkScene {
  readonly name = "invite";
  override readonly ridesIn = true;
  /** He has said something that did not help, and that took time. */
  onWrong: () => void = () => {};
  private readonly guest: Guest;
  private readonly body: Character;
  private readonly cycling: Cycling;
  private readonly plan: Invite;
  private readonly salam = new Action();
  private readonly comforts = new Action();
  private rode = false;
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
    super(game, hero, screen, mark, letter, folk, [{ body, seated: false }]);
    this.guest = guest;
    this.body = body;
    this.cycling = cycling;
    this.plan = { ...INVITES[guest], hides };
    this.axis.set(this.plan.side[0], 0, this.plan.side[1]).normalize();
    this.stage.room = 4.2;
    this.marker.reach = 1.3;
  }

  /** Whoever is invited needs no second visit. */
  override get called(): boolean {
    return !useMissions.getState().invited.includes(this.guest);
  }

  hint(at: THREE.Vector3): string | null {
    const near = this.tmp.subVectors(at, this.marker.root.position).length() < 9;
    return near && this.marker.shown ? this.plan.hint : null;
  }

  override answer(i: number): void {
    const { view } = this.screen;
    if (view.part === "menu" && !view.answers?.[i].used) this.answered = i;
  }

  protected override halt(): void {
    this.rode = this.cycling.busy;
    if (this.rode) this.cycling.halt();
    else super.halt();
  }

  protected override settle(): void {
    if (this.rode) this.cycling.parkAt(...this.plan.parking);
  }

  protected *visit(): Story {
    const { hero, body, screen, plan } = this;
    yield* this.open();
    if (plan.hides) this.folk.hide(plan.hides);
    // nobody walks before the camera
    if (plan.byRoad) this.folk.clearRoad(true);
    this.put(body, plan.guest, wayTo(this.on(plan.guest), this.on(plan.hero)));
    this.put(hero, plan.from, wayTo(this.on(plan.from), this.on(plan.hero)));
    this.face(body, hero);
    this.look(hero, body);
    this.fold(body);
    this.feel("happy", hero);
    this.feel("curious", body);

    this.arrives();
    this.send(hero, plan.hero);
    yield* wait(0.3);
    screen.set({ black: false });
    yield* wait(0.5);
    this.salam.on = this.guest !== "mitu";
    yield* until(() => !this.walks(hero));
    this.face(hero, body);
    this.salam.on = false;
    yield* wait(0.3);

    for (const [who, line, speaks, listens] of plan.parts) {
      const [one, other] = who === "guest" ? [body, hero] : [hero, body];
      this.feel(listens, other);
      yield* this.tell(one, other, line, speaks);
    }
    if (this.guest === "majhi") yield* this.convince();
    yield* wait(0.4);
    yield* this.close(plan.hero, wayTo(this.on(plan.guest), this.on(plan.hero)));
  }

  /** The first picture: both of them, and Shanto comes up. */
  private arrives(): void {
    const { guest, hero } = this.plan;
    const [gx, gz] = guest;
    const [hx, hz] = hero;
    const ground = this.on(hero).y;
    const { x, z } = this.axis;
    const [mx, mz] = [(gx + hx) / 2, (gz + hz) / 2];
    this.film.shoot(
      [mx + x * 3.5 + (hx - gx) * 0.5, ground + 1.8, mz + z * 3.5 + (hz - gz) * 0.5],
      [mx + x * 3.2 + (hx - gx) * 0.4, ground + 1.72, mz + z * 3.2 + (hz - gz) * 0.4],
      [mx + (hx - gx) * 0.3, ground + 1.2, mz + (hz - gz) * 0.3],
      42,
      4,
    );
  }

  /** The boatman is afraid of Moti Sardar: what does he have to hear? */
  private *convince(): Story {
    const { hero, body, screen } = this;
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
    this.salam.stop();
    this.comforts.stop();
    if (this.plan.hides) this.folk.bringHome(this.plan.hides);
    if (this.plan.byRoad) this.folk.clearRoad(false);
  }

  protected override hands(dt: number): void {
    greet(this.hero, this.salam.update(dt, 5));
    touchShoulder(this.hero, "Right", this.body, this.comforts.update(dt, 4));
  }
}
