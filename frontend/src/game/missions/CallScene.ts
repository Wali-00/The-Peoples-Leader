import * as THREE from "three";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Mood } from "../../entities/Face";
import type { Player } from "../../entities/Player";
import type { Point } from "../../world/valopur/plan";
import type { Cycling } from "../Cycling";
import type { Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { wayTo } from "../steer";
import { type Story, until, wait } from "../story";
import type { Line } from "./Film";
import { Action, type Other } from "./FilmScene";
import { TalkScene } from "./TalkScene";
import { greet } from "./gestures";

/** Something in a talk: who says it, and how both look meanwhile. */
export type Part = [who: "guest" | "shanto", line: Line, speaks: Mood, listens: Mood];

/** Shanto comes to somebody, on foot or on his bicycle, and they talk: where both stand, and what they say. */
export interface Call {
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
  /** An old friend: he does not greet with his hand. */
  friend?: boolean;
  /** He does not live in the village; the mission itself has brought him here. */
  stranger?: boolean;
}

/** A short film in which Shanto visits one of several people, in the order the player likes. */
export abstract class CallScene extends TalkScene {
  override readonly ridesIn = true;
  protected readonly body: Character;
  protected readonly plan: Call;
  private readonly cycling: Cycling;
  private readonly salam = new Action();
  private rode = false;

  /** friends = others who stand beside the one he visits. */
  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    mark: THREE.Vector3,
    letter: string,
    folk: Townsfolk,
    cycling: Cycling,
    body: Character,
    plan: Call,
    friends: Other[] = [],
  ) {
    super(game, hero, screen, mark, letter, folk, [{ body, seated: false, stranger: plan.stranger }, ...friends]);
    this.body = body;
    this.cycling = cycling;
    this.plan = plan;
    this.axis.set(plan.side[0], 0, plan.side[1]).normalize();
    this.stage.room = 4.2;
  }

  hint(at: THREE.Vector3): string | null {
    const near = this.tmp.subVectors(at, this.marker.root.position).length() < 9;
    return near && this.marker.shown ? this.plan.hint : null;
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
    this.begins();

    this.arrives();
    this.send(hero, plan.hero);
    yield* wait(0.3);
    screen.set({ black: false });
    yield* wait(0.5);
    this.salam.on = !plan.friend;
    yield* until(() => !this.walks(hero));
    this.face(hero, body);
    this.salam.on = false;
    yield* wait(0.3);

    for (const [who, line, speaks, listens] of plan.parts) {
      const [one, other] = who === "guest" ? [body, hero] : [hero, body];
      this.feel(listens, other);
      yield* this.tell(one, other, line, speaks);
    }
    yield* this.more();
    yield* wait(0.4);
    yield* this.close(plan.hero, wayTo(this.on(plan.guest), this.on(plan.hero)));
  }

  /** Behind the black picture: friends of his take their places, too. */
  protected begins(): void {
    // usually he is alone
  }

  /** What else happens after they have talked. */
  protected *more(): Story {
    // usually nothing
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

  protected override tidy(): void {
    this.salam.stop();
    if (this.plan.hides) this.folk.bringHome(this.plan.hides);
    if (this.plan.byRoad) this.folk.clearRoad(false);
  }

  protected override hands(dt: number): void {
    greet(this.hero, this.salam.update(dt, 5));
  }
}
