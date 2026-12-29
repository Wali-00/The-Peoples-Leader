import type * as THREE from "three";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import type { Point } from "../../world/valopur/plan";
import type { Cycling } from "../Cycling";
import type { Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { useMissions } from "../missionStore";
import { wayTo } from "../steer";
import { type Story, until, wait } from "../story";
import type { Line } from "./Film";
import { INVITES } from "./InviteScene";
import type { Party } from "./SuspectScene";
import { TalkScene } from "./TalkScene";
import { MEETINGS } from "./suspects";
import { SAYS } from "./traitorLines";
import { FIRST_TRAP, SUSPECTS, type Suspect, type Trap } from "./trap";

const HOME = INVITES.mitu;
const PROMISES: Record<Suspect, Line> = { kalu: SAYS.okKalu, teaman: SAYS.okTeaman, ironman: SAYS.okIronman };

/** Mission ট, third step: each of the three hears of another place, and then it gets dark. */
export class TrapScene extends TalkScene {
  readonly name = "trap";
  override readonly ridesIn = true;
  private readonly party: Party;
  private readonly cycling: Cycling;
  private readonly night: { at: Point; turned: number };
  private readonly nightFalls: () => Promise<void>;
  /** Those who usually stand where these films play. */
  private readonly neighbours: Character[];
  private laid: Trap | null = null;

  /** night = where Shanto is when it is dark; nightFalls = makes it dark, behind a black picture. */
  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    mark: THREE.Vector3,
    letter: string,
    folk: Townsfolk,
    cycling: Cycling,
    party: Party,
    night: { at: Point; turned: number },
    nightFalls: () => Promise<void>,
    neighbours: Character[],
  ) {
    super(game, hero, screen, mark, letter, folk, [
      { body: party.mitu, seated: false },
      { body: party.kalu, seated: false },
      { body: party.teaman, seated: false },
      { body: party.crew.ironman, seated: false, stranger: true },
    ]);
    this.party = party;
    this.cycling = cycling;
    this.night = night;
    this.nightFalls = nightFalls;
    this.neighbours = neighbours;
    this.stage.room = 4.2;
  }

  hint(at: THREE.Vector3): string | null {
    const near = this.tmp.subVectors(at, this.marker.root.position).length() < 9;
    return near && this.marker.shown ? "মিতুর সাথে বুদ্ধি করতে লাল চিহ্নের কাছে যাও" : null;
  }

  protected override halt(): void {
    if (this.cycling.busy) this.cycling.halt();
    else super.halt();
  }

  protected override settle(): void {
    if (this.cycling.busy) this.cycling.parkAt(...HOME.parking);
  }

  override lay(trap: Trap): void {
    if (this.screen.view.trap) this.laid = trap;
  }

  protected *visit(): Story {
    const { hero, screen, party, film, night } = this;
    const { mitu, crew } = party;
    yield* this.open();
    void crew.load();
    yield* until(() => crew.loaded);
    for (const one of this.neighbours) this.folk.hide(one);
    this.axis.set(HOME.side[0], 0, HOME.side[1]);
    this.meet(mitu, HOME.guest, HOME.from, HOME.hero);
    this.feel("worried", mitu);
    this.feel("calm", hero);
    this.pair(mitu, hero, 3.1, 40, 4);
    yield* wait(0.3);
    screen.set({ black: false });
    yield* until(() => !this.walks(hero));
    this.face(hero, mitu);
    yield* wait(0.2);
    yield* this.tell(mitu, hero, SAYS.circle, "worried");
    this.feel("curious", mitu);
    yield* this.tell(hero, mitu, SAYS.trap, "calm");
    this.feel("happy", hero);
    yield* this.tell(mitu, hero, SAYS.comes, "happy");

    // the list is on the right half of the picture
    this.laid = null;
    const [x, z] = HOME.guest;
    const { y } = this.on(HOME.guest);
    film.shoot([x - 1.3, y + 1.58, z - 0.6], [x - 1.25, y + 1.57, z - 0.55], [x + 0.1, y + 1.38, z + 0.62], 48, 40);
    screen.set({ part: "menu", trap: useMissions.getState().trap ?? FIRST_TRAP });
    yield* until(() => this.laid !== null);
    const trap = this.laid!;
    screen.set({ part: "busy", trap: null });
    useMissions.getState().setTrap(trap);
    for (const who of SUSPECTS) yield* this.whisper(who, trap);

    film.silence();
    yield* this.pass("রাত ১০টা", this.nightFalls);
    yield* this.close(night.at, night.turned);
  }

  /** Both take their places, and Shanto comes up. */
  private meet(who: Character, guest: Point, from: Point, at: Point): void {
    const { hero } = this;
    this.put(who, guest, wayTo(this.on(guest), this.on(at)));
    this.put(hero, from, wayTo(this.on(from), this.on(at)));
    this.look(who, hero);
    this.look(hero, who);
    this.fold(who);
    this.send(hero, at);
  }

  /** He tells one of them the secret, and the other one promises to keep it. */
  private *whisper(who: Suspect, trap: Trap): Story {
    const { hero, screen, party, stage, folk } = this;
    const { call } = MEETINGS[who];
    const body = who === "ironman" ? party.crew.ironman : party[who];
    screen.set({ black: true });
    yield* wait(0.5);
    if (body === party.crew.ironman) party.crew.show(body);
    stage.at.copy(this.on(call.hero));
    if (call.byRoad) folk.clearRoad(true);
    this.axis.set(call.side[0], 0, call.side[1]).normalize();
    this.meet(body, call.guest, call.hero, call.hero);
    this.face(hero, body);
    this.face(body, hero);
    this.feel("curious", body);
    this.pair(hero, body, 2.5, 38, 7, who === "ironman" ? 1.4 : 1);
    yield* wait(0.45);
    screen.set({ black: false });
    yield* wait(0.25);
    this.still(hero);
    this.feel("calm", hero);
    yield* this.film.say(hero, SAYS[trap[who]]);
    // the ironmonger promises it too quickly
    yield* this.tell(body, hero, PROMISES[who], who === "ironman" ? "doubtful" : "happy");
  }

  protected override tidy(): void {
    this.folk.clearRoad(false);
    for (const one of this.neighbours) this.folk.bringHome(one);
    this.stage.at.copy(this.marker.root.position);
  }
}
