import type * as THREE from "three";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import type { Placard } from "../../world/props/Placard";
import type { Cycling } from "../Cycling";
import type { Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { useMissions } from "../missionStore";
import { wayTo } from "../steer";
import { type Story, until, wait } from "../story";
import { INVITES } from "./InviteScene";
import { TalkScene } from "./TalkScene";
import { carryPlacard } from "./carryHigh";
import { FIRST_SIGNS } from "./peace";
import { SAYS } from "./peaceLines";

const HOME = INVITES.mitu;

/** Mission ঠ, second step: Shanto chooses what stands on the placards, and Mitu paints them. */
export class SignScene extends TalkScene {
  readonly name = "signs";
  override readonly ridesIn = true;
  private readonly mitu: Character;
  /** She usually stands where this film plays. */
  private readonly mother: Character;
  private readonly cycling: Cycling;
  private readonly placards: Placard[];
  /** Paints the chosen words. */
  private readonly paints: (signs: number[]) => Promise<unknown>;
  private chosen: number[] | null = null;
  private shown = false;
  private time = 0;

  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    mark: THREE.Vector3,
    letter: string,
    folk: Townsfolk,
    cycling: Cycling,
    mitu: Character,
    mother: Character,
    placards: Placard[],
    paints: (signs: number[]) => Promise<unknown>,
  ) {
    super(game, hero, screen, mark, letter, folk, [{ body: mitu, seated: false }]);
    this.mitu = mitu;
    this.mother = mother;
    this.cycling = cycling;
    this.placards = placards;
    this.paints = paints;
    this.stage.room = 4.2;
    this.axis.set(HOME.side[0], 0, HOME.side[1]);
  }

  hint(at: THREE.Vector3): string | null {
    const near = this.tmp.subVectors(at, this.marker.root.position).length() < 9;
    return near && this.marker.shown ? "মিতুর সাথে প্ল্যাকার্ড লিখতে লাল চিহ্নের কাছে যাও" : null;
  }

  protected override halt(): void {
    if (this.cycling.busy) this.cycling.halt();
    else super.halt();
  }

  protected override settle(): void {
    if (this.cycling.busy) this.cycling.parkAt(...HOME.parking);
  }

  override paint(signs: number[]): void {
    if (this.screen.view.signs) this.chosen = signs;
  }

  protected *visit(): Story {
    const { hero, mitu, screen, film, folk } = this;
    const { guest, hero: at, from } = HOME;
    yield* this.open();
    folk.hide(this.mother);
    this.put(mitu, guest, wayTo(this.on(guest), this.on(at)));
    this.put(hero, from, wayTo(this.on(from), this.on(at)));
    this.look(mitu, hero);
    this.look(hero, mitu);
    this.fold(mitu);
    this.feel("calm", mitu, hero);
    this.pair(mitu, hero, 3.1, 40, 4);
    this.send(hero, at);
    yield* wait(0.3);
    screen.set({ black: false });
    yield* until(() => !this.walks(hero));
    this.face(hero, mitu);
    yield* this.tell(mitu, hero, SAYS.signs, "curious");

    // the list is on the right half of the picture
    this.chosen = null;
    const [x, z] = guest;
    const { y } = this.on(guest);
    film.shoot([x - 1.3, y + 1.58, z - 0.6], [x - 1.25, y + 1.57, z - 0.55], [x + 0.1, y + 1.38, z + 0.62], 48, 40);
    screen.set({ part: "menu", signs: useMissions.getState().signs ?? FIRST_SIGNS });
    yield* until(() => this.chosen !== null);
    const signs = this.chosen!;
    screen.set({ part: "busy", signs: null });
    useMissions.getState().setSigns(signs);
    let done = false;
    yield* this.pass("কিছুক্ষণ পরে", () => this.paints(signs).then(() => { done = true; }));
    yield* until(() => done);
    yield* this.show();
    yield* this.close(at, wayTo(this.on(guest), this.on(at)));
  }

  /** Both hold up what they have written. */
  private *show(): Story {
    const { hero, mitu, film, screen } = this;
    const { guest, hero: at } = HOME;
    const middle = this.on([(guest[0] + at[0]) / 2, guest[1]]);
    const lens = middle.clone().addScaledVector(this.axis, 3.1);
    for (const [who, place] of [[mitu, guest], [hero, at]] as const) {
      this.put(who, place, wayTo(this.on(place), lens));
      this.unfold(who);
      this.still(who);
      this.face(who, lens);
      this.look(who, lens.clone().setY(middle.y + 1.5));
    }
    this.feel("happy", hero, mitu);
    this.shown = true;
    const { x, y, z } = lens;
    film.shoot([x, y + 1.5, z], [x, y + 1.52, z + 0.25], [middle.x, y + 1.5, middle.z], 46, 3);
    yield* wait(0.2);
    screen.set({ black: false });
    yield* wait(2.6);
  }

  protected override tidy(): void {
    this.shown = false;
    for (const placard of this.placards) placard.root.visible = false;
    this.folk.bringHome(this.mother);
  }

  protected override hands(dt: number): void {
    if (!this.shown) return;
    this.time += dt;
    [this.mitu, this.hero].forEach((who, i) => {
      this.placards[i].root.visible = true;
      carryPlacard(who, this.placards[i], 0.25, Math.sin(this.time * 1.7 + i * 2) * 0.5);
    });
  }
}
