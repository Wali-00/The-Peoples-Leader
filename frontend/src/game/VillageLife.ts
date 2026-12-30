import * as THREE from "three";
import type { Player } from "../entities/Player";
import { LANDMARKS } from "../world/valopur/places";
import { touchLeaves } from "../world/yielding";
import type { MissionMarker } from "../world/MissionMarker";
import type { ClothVisit } from "./ClothVisit";
import type { Cycling } from "./Cycling";
import type { Resting } from "./Resting";
import type { SalonVisit } from "./SalonVisit";
import type { ShoeVisit } from "./ShoeVisit";
import type { Screen, ShopVisit, VisitView } from "./ShopVisit";
import type { Townsfolk } from "./Townsfolk";
import type { TeaVisit } from "./TeaVisit";
import type { VillageSound } from "./VillageSound";
import { useMissions } from "./missionStore";
import type { MissionPlay } from "./missions/MissionPlay";
import type { ElectionSymbol } from "./missions/nomination";
import type { Purchase } from "./missions/roofWork";
import type { Trap } from "./missions/trap";
import type { Director } from "./story";

/** While he is served, nobody pushes him aside. */
const FAR_AWAY = new THREE.Vector3(0, 0, -50);

/** The name of a place, for somebody who comes near it. */
function placeAt(at: THREE.Vector3): string | null {
  let name: string | null = null;
  let nearest = 9;
  for (const { door, name: here } of LANDMARKS) {
    const away = Math.hypot(door[0] - at.x, door[1] - at.z);
    if (away >= nearest) continue;
    nearest = away;
    name = here;
  }
  return name;
}

/** What the screen of the village shows; tells React only about real changes. */
export class VillageScreen implements Screen {
  view: VisitView = {
    part: "walk",
    shop: null,
    hint: null,
    black: false,
    film: false,
    records: false,
    card: null,
    line: null,
    map: null,
    answers: null,
    ask: null,
    clock: null,
    hours: null,
    failed: null,
    gap: null,
    watched: false,
    photos: null,
    rescue: null,
    fund: null,
    budget: null,
    load: null,
    nailing: null,
    trap: null,
    signs: null,
    march: null,
    form: null,
    sneak: null,
    tour: null,
    ballot: null,
    voter: null,
    tally: null,
    balance: null,
    offers: null,
    dam: null,
    lock: null,
    ending: false,
    riders: null,
  };
  private readonly show: (view: VisitView) => void;

  constructor(show: (view: VisitView) => void) {
    this.show = show;
  }

  set(change: Partial<VisitView>): void {
    const next = { ...this.view, ...change };
    const keys = Object.keys(next) as (keyof VisitView)[];
    if (keys.every((k) => next[k] === this.view[k])) return;
    this.view = next;
    this.show(next);
  }
}

/** Two signals are so near to each other that he would come to both. */
const besides = (a: MissionMarker, b: MissionMarker) => a.root.position.distanceTo(b.root.position) < 4;

/** Free walking through ভালোপুর: its people, and the shops one can visit. */
export class VillageLife implements Director {
  readonly timeSpeed = 1;
  readonly salon: SalonVisit;
  readonly cloth: ClothVisit;
  readonly shoes: ShoeVisit;
  readonly tea: TeaVisit;
  readonly rest: Resting;
  readonly cycling: Cycling;
  private readonly missions: MissionPlay[];
  private readonly sound: VillageSound;
  private readonly visits: ShopVisit[];
  private readonly scenes: ShopVisit[];
  /** The shops: they are always there, whatever the mission is. */
  private readonly shops: ShopVisit[];
  private readonly hero: Player;
  private readonly folk: Townsfolk;
  private readonly screen: Screen;
  private now: ShopVisit | null = null;
  private readonly top = new THREE.Vector3();

  constructor(
    hero: Player,
    folk: Townsfolk,
    screen: Screen,
    rest: Resting,
    cycling: Cycling,
    sound: VillageSound,
    missions: MissionPlay[],
    shops: { salon: SalonVisit; cloth: ClothVisit; shoes: ShoeVisit; tea: TeaVisit },
  ) {
    this.hero = hero;
    this.folk = folk;
    this.screen = screen;
    this.rest = rest;
    this.cycling = cycling;
    this.sound = sound;
    this.missions = missions;
    this.salon = shops.salon;
    this.cloth = shops.cloth;
    this.shoes = shops.shoes;
    this.tea = shops.tea;
    this.scenes = this.missions.flatMap((mission) => mission.scenes);
    this.shops = [shops.salon, shops.cloth, shops.shoes, shops.tea];
    this.visits = [...this.scenes, ...this.shops];
  }

  /** The mission in which he fights just now. */
  get fight(): MissionPlay | null {
    return this.missions.find((mission) => mission.fights) ?? null;
  }

  /** The player has chosen what Shanto says. */
  answer(i: number): void {
    this.now?.answer?.(i);
  }

  /** What he buys for the roof of the school. */
  spend(bought: Purchase): void {
    this.now?.spend?.(bought);
  }

  /** Whom he tells which place. */
  lay(trap: Trap): void {
    this.now?.lay?.(trap);
  }

  /** What stands on the placards. */
  paint(signs: number[]): void {
    this.now?.paint?.(signs);
  }

  /** His symbol for the election. */
  elect(symbol: ElectionSymbol): void {
    this.now?.elect?.(symbol);
  }

  /** The mouse is over the picture in a scene where he takes things. */
  point(x: number, y: number): boolean {
    return this.now?.point?.(x, y) ?? false;
  }

  pick(x: number, y: number): void {
    this.now?.pick?.(x, y);
  }

  /** A scene of a mission is played just now, though he may move in it. */
  get played(): boolean {
    return this.now?.holdsHero ?? false;
  }

  get holdsHero(): boolean {
    return this.now?.holdsHero ?? (this.rest.busy || this.cycling.busy);
  }

  get looksAt(): THREE.Vector3 | null {
    // when a film begins he still rolls to a stop
    if (this.now && !this.now.holdsCamera && this.now.looksAt) return this.now.looksAt;
    if (this.now && (this.now.holdsCamera || !this.cycling.busy)) return null;
    return this.rest.looksAt ?? this.cycling.looksAt;
  }

  get holdsCamera(): boolean {
    return this.now?.holdsCamera ?? false;
  }

  update(dt: number): void {
    const at = this.hero.root.position;
    const { rest, cycling } = this;
    this.sound.update(dt, at);
    this.folk.update(dt, (this.now && !this.now.drivesBy) || rest.busy ? FAR_AWAY : at);
    for (const mission of this.missions) mission.close();
    for (const mission of this.missions) mission.update();
    // in a film or a fight the shops do not call him
    const hush = this.holdsCamera || this.fight !== null;
    for (const { marker } of this.shops) {
      marker.hushed = hush;
      marker.narrow = this.scenes.some((scene) => scene.marker.shown && besides(scene.marker, marker));
    }
    for (const visit of this.visits) {
      const rides = cycling.busy && !visit.ridesIn;
      const runs = visit.update(dt, this.now === null && !rest.busy && !rides);
      if (runs) {
        this.now = visit;
        // behind the black picture, so nobody sees it move
        if (visit.holdsCamera || this.screen.view.black) this.makeRoom(visit.stage);
      }
      else if (this.now === visit) {
        this.now = null;
        this.folk.leaveStage();
        // whatever has happened there: he never stays in the dark
        if (this.screen.view.black) this.screen.set({ black: false, film: false, part: "walk", shop: null });
      }
    }
    // in a fight he neither sits down nor rides away
    const free = this.now === null && this.fight === null;
    rest.update(dt, free && !cycling.busy);
    cycling.update(dt, free && !rest.busy);
    if (this.now) return;
    if (rest.busy) return this.screen.set({ hint: rest.hint() });
    // he has just got up for the first time: these are the missions of the game
    const missions = useMissions.getState();
    if (!missions.shown) missions.setOpen(true);
    const mission = this.missions.map((m) => m.hint).find((h) => h !== null);
    if (cycling.busy)
      return this.screen.set({ hint: mission ?? cycling.hint() ?? placeAt(at) });
    const near = this.fight ? null : this.visits.map((v) => v.hint(at)).find((h) => h !== null);
    this.screen.set({ hint: mission ?? near ?? cycling.hint() ?? rest.hint() ?? placeAt(at) });
  }

  /** Nobody walks through a bicycle or a friend who waits there. */
  private makeRoom({ at, room }: ShopVisit["stage"]): void {
    this.cycling.standAside(at, room);
    this.folk.clear(at, room, this.screen.view.black);
  }

  finish(dt: number): void {
    const { x, y, z } = this.hero.root.position;
    touchLeaves(0, this.top.set(x, y + this.hero.height + 0.05, z), 0.3, dt);
    this.rest.finish(dt);
    this.cycling.finish(dt);
    this.folk.finish(dt, this.hero);
    for (const visit of this.visits) visit.finish(dt);
    for (const mission of this.missions) mission.finish(dt, !this.now && !this.rest.busy);
    if (this.now?.holdsCamera) this.folk.lookAgain();
  }

  dispose(): void {
    this.folk.dispose();
    this.cycling.dispose();
    this.sound.dispose();
    for (const mission of this.missions) mission.dispose();
    for (const visit of this.visits) visit.dispose();
  }
}
