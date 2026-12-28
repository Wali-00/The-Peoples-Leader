import * as THREE from "three";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import { Money } from "../../world/props/LetterAndMoney";
import { FaceMask } from "../../world/props/FaceMask";
import { ReliefBook } from "../../world/props/ReliefBook";
import { ReliefCard } from "../../world/props/ReliefCard";
import { ReliefGround } from "../../world/props/ReliefGround";
import { RiceVan } from "../../world/props/RiceVan";
import type { VideoCamera } from "../../world/props/VideoCamera";
import type { Point } from "../../world/valopur/plan";
import type { ValopurWorld } from "../../world/valopur/ValopurWorld";
import type { Cycling } from "../Cycling";
import type { Resting } from "../Resting";
import type { Failure, Screen, ShopVisit } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { CHASE } from "../chase";
import { useGuide } from "../guideStore";
import { useMissions } from "../missionStore";
import { wayTo } from "../steer";
import { type Villager, WEST } from "../villagers";
import { CardScene, GRANNY } from "./CardScene";
import { Crime, DEALER } from "./Crime";
import type { Family } from "./Family";
import { Filming } from "./Filming";
import { GiftScene } from "./GiftScene";
import { MissionPlay } from "./MissionPlay";
import { PhotoScene } from "./PhotoScene";
import { RegisterScene } from "./RegisterScene";
import { ReliefCrew } from "./ReliefCrew";
import { RetryScene } from "./RetryScene";
import { DRIVER, START, START_WAY, StoreScene } from "./StoreScene";
import { type Caught, VanChase } from "./VanChase";
import { MISSIONS } from "./missions";
import { SAYS } from "./reliefLines";

/** The steps of this mission; before these he is at granny's and in the office. */
const [STORE, CHASING, PHOTOS, GIFT] = [2, 3, 4, 5];
/** Those who wait for their rice, and where they usually are. */
const CROWD: [who: Villager, x: number, z: number][] = [
  ["apa1", -47.6, 56.9],
  ["sohel", -17.9, -9.1],
  ["apa2", -6.2, 49.6],
  ["rickshawala", -62.8, 52.3],
  ["chele1", 49.2, 25.7],
];
/** Dark clouds hang over the village when the mission is over. */
const AFTERWARDS = 0.65;
/** So often the map shows anew where the van is, in seconds. */
const LEADS = 0.8;

const FAILED: Record<Caught, Failure> = {
  seen: {
    title: "ভ্যানওয়ালা দেখে ফেলেছে",
    text: "বেশি কাছে যেও না। ভ্যান থামলে কালু পেছনে তাকায়, তখন আরও দূরে থাকো।",
  },
  lost: {
    title: "ভ্যান হারিয়ে গেছে",
    text: "বেশি পেছনে পড়ে গেছ। সাইকেল নিয়ে যাও, আর ম্যাপে ভ্যানের দিকে খেয়াল রাখো।",
  },
};

export interface ReliefThings {
  ground: ReliefGround;
  card: ReliefCard;
  book: ReliefBook;
  van: RiceVan;
  crime: Crime;
  mask: FaceMask;
}

/**
 * Mission ছ, ত্রাণের চাল: the rice for the poor disappears. Shanto finds the false names in the
 * register, follows the stolen rice to an old house and takes pictures as a proof.
 */
export class ReliefMission extends MissionPlay {
  protected readonly parts: (ShopVisit | null)[];
  private readonly host: Game;
  private readonly hero: Player;
  private readonly folk: Townsfolk;
  private readonly world: ValopurWorld;
  private readonly things: ReliefThings;
  private readonly screen: Screen;
  private readonly rest: Resting;
  private readonly crew: ReliefCrew;
  private readonly kalu: Character;
  private readonly chase: VanChase;
  private readonly store: StoreScene;
  private readonly failed: RetryScene;
  private readonly filming: Filming;
  private loading: Promise<void> | null = null;
  private sinceLed = 0;
  private cloudy = false;

  /** Makes everything that this mission brings to the village, before the graphics card gets it. */
  static async prepare(game: Game, world: ValopurWorld, hero: Player): Promise<ReliefThings> {
    const [ground, card, book, money] = await Promise.all([
      ReliefGround.make(world.surfaces, (x, z) => world.ground(x, z)),
      ReliefCard.print(),
      ReliefBook.write(),
      Money.print(),
    ]);
    const van = new RiceVan(world.surfaces, ground.bag, ground.cloth.relief);
    const crime = new Crime(ground, money);
    game.scene.add(ground.root, card.root, card.page, book.root, van.root, crime.root);
    game.world.addObstacle(ground);
    game.world.addObstacle(van);
    return { ground, card, book, van, crime, mask: new FaceMask(hero) };
  }

  constructor(
    game: Game,
    hero: Player,
    folk: Townsfolk,
    family: Family,
    world: ValopurWorld,
    things: ReliefThings,
    camera: VideoCamera,
    screen: Screen,
    rest: Resting,
    cycling: Cycling,
  ) {
    super(game, 6);
    this.host = game;
    this.hero = hero;
    this.folk = folk;
    this.world = world;
    this.things = things;
    this.screen = screen;
    this.rest = rest;
    this.crew = new ReliefCrew(game, world);
    const at = ([x, z]: Point) => new THREE.Vector3(x, 0, z);
    this.kalu = folk.find("goon2", at([12.5, 34.5]));
    const { mitu } = family;
    const { letter, crew, kalu } = this;
    this.chase = new VanChase(things.van, crew.vanman, kalu, (x, z) => world.ground(x, z));
    this.filming = new Filming(mitu, camera);
    const { chase, filming } = this;
    const mark = (step: number) => {
      const [x, z] = MISSIONS[this.index].steps[step].at;
      return new THREE.Vector3(x, game.groundAt(x, z), z);
    };
    const office = [folk.find("rakib", at([30.4, -39.22])), folk.find("dokandar", at([30.1, -37.45]))];
    const crowd = CROWD.map(([who, x, z]) => folk.find(who, at([x, z])));
    this.store = new StoreScene(
      game, hero, screen, mark(STORE), letter, folk, cycling, crew, kalu, chase, things.mask, () => this.vanWaits(),
    );
    this.failed = new RetryScene(
      game, hero, screen, new THREE.Vector3(START[0], game.groundAt(...START), START[1]), START_WAY, cycling,
      () => this.store.start(),
    );
    this.parts = [
      new CardScene(game, hero, screen, mark(0), letter, folk, cycling, crew, things.card),
      new RegisterScene(game, hero, screen, mark(1), letter, folk, crew, things.book, office),
      this.store,
      null,
      new PhotoScene(
        game, hero, screen, mark(PHOTOS), letter, folk, cycling, crew, kalu, mitu, chase, things.crime, filming, things.mask,
      ),
      new GiftScene(
        game, hero, screen, mark(GIFT), letter, folk, cycling, crew, mitu, crowd, folk.find("sohel", at([33.2, -29.6])),
        things.ground, world, filming,
      ),
    ];
    chase.leave();
  }

  override get scenes(): ShopVisit[] {
    return [...super.scenes, this.failed];
  }

  /** The people of this mission come; call it while the picture is black. */
  load(): Promise<void> {
    this.loading ??= this.crew.load().then(() => this.host.welcome());
    return this.loading;
  }

  /** A saved game may go on in this mission. */
  async resume(): Promise<void> {
    if (useMissions.getState().now === this.index) await this.load();
  }

  /** While he follows the van he hears what goes wrong before it is too late. */
  override get hint(): string | null {
    const { chase, step } = this;
    if (step === STORE) return this.store.trailHint;
    if (step !== CHASING || !chase.runs) return null;
    if (chase.watches) return "কালু পেছনে তাকাচ্ছে! থামো, দূরে থাকো";
    const gap = chase.gap(this.hero.root.position);
    if (gap < CHASE.near + 1.5) return "বেশি কাছে চলে এসেছ, একটু আস্তে";
    return gap > CHASE.far - 5 ? "ভ্যান দূরে চলে যাচ্ছে, তাড়াতাড়ি চলো" : null;
  }

  override update(): void {
    super.update();
    if (!this.cloudy || useMissions.getState().now === this.index + 1) return;
    // he has chosen another mission: the sky is blue there
    this.cloudy = false;
    this.world.setStorm(0);
  }

  // ---- the steps ----

  protected begin(step: number): void {
    const { things, chase, rest } = this;
    const missions = useMissions.getState();
    // a game that is loaded begins in his bed: the van has not driven away yet
    if (rest.lies && step === CHASING) return missions.back(STORE);
    void this.load().then(() => this.grannyWaits());
    this.cloudy = false;
    this.world.setStorm(0);
    this.world.setLate(0);
    const parts = { [STORE]: ["store"], [CHASING]: ["store", "river"], [PHOTOS]: ["river"] } as const;
    things.ground.show(...(parts[step as keyof typeof parts] ?? []));
    this.watch(null);
    if (step === STORE) this.store.reset();
    // he wears it until he hides at the old house
    things.mask.on = step === CHASING || (step === PHOTOS && things.mask.on);
    if (step <= STORE || step === GIFT) this.vanLeaves();
    if (step === CHASING) this.crew.show(this.crew.vanman, this.crew.dealer);
    if (step === CHASING || step === PHOTOS) this.dealerWaits();
    if (step === PHOTOS) {
      this.borrowKalu();
      this.crew.show(this.crew.vanman, this.crew.dealer);
      chase.arrive();
    }
    this.showWay();
  }

  /** One sees her before her house until he has talked to her. */
  private grannyWaits(): void {
    const { crew } = this;
    if (this.step !== 0 || this.parts[0]!.running) return;
    crew.show(crew.granny);
    crew.stand(crew.granny, [...GRANNY, WEST]);
  }

  /** At the end of the rice on the ground the van stands; Kalu sits on it, the driver stands beside it. */
  private vanWaits(): void {
    const { chase, crew } = this;
    this.borrowKalu();
    crew.show(crew.vanman);
    chase.ready();
    chase.alight(crew.vanman);
    crew.stand(crew.vanman, [...DRIVER, -Math.PI / 2]);
    useGuide.getState().stop(); // the rice shows him the way
  }

  private borrowKalu(): void {
    const { folk, kalu } = this;
    folk.call(kalu);
    folk.keep(kalu, true);
    folk.act(kalu, true);
  }

  private dealerWaits(): void {
    const { crew } = this;
    const [x, z] = DEALER;
    crew.stand(crew.dealer, [x, z, wayTo(new THREE.Vector3(x, 0, z), new THREE.Vector3(52, 0, -76))]);
  }

  /** The van and Kalu are not needed here. */
  private vanLeaves(): void {
    const { chase, folk, kalu, crew } = this;
    chase.leave();
    folk.act(kalu, false);
    folk.keep(kalu, false);
    folk.bringHome(kalu);
    crew.show();
  }

  protected during(): void {
    this.crew.hideFar();
  }

  protected end(): void {
    const { things, world } = this;
    this.vanLeaves();
    this.watch(null);
    things.ground.show();
    things.card.hide();
    things.crime.show(false);
    things.mask.on = false;
    this.filming.carried = false;
    world.setLate(0);
    // the mission after this one begins with a storm
    this.cloudy = useMissions.getState().now === this.index + 1;
    world.setStorm(this.cloudy ? AFTERWARDS : 0);
  }

  /** What the screen shows about the distance to the van; null = he follows nobody. */
  private watch(gap: number | null): void {
    this.screen.set({ gap: gap === null ? null : Math.round(gap), watched: gap !== null && this.chase.watches });
  }

  finish(dt: number, free: boolean): void {
    const { step, chase, hero, host } = this;
    if (step === null) return;
    if (step >= PHOTOS) this.filming.finish(dt);
    if (step < STORE || step > PHOTOS || !this.crew.loaded) return;
    if (step === CHASING && free) this.follow(dt);
    chase.finish(dt, hero.root.position, host.camera.position);
  }

  private follow(dt: number): void {
    const { chase, hero, failed, things } = this;
    const at = hero.root.position;
    chase.runs = true;
    const ends = chase.update(dt, at);
    this.watch(chase.gap(at));
    this.sinceLed += dt;
    if (this.sinceLed > LEADS) {
      this.sinceLed = 0;
      const { x, z } = things.van.root.position;
      useGuide.getState().lead({ name: "চালের ভ্যান", icon: this.letter, at: [x, z] });
    }
    if (ends === null) return;
    chase.halt();
    this.watch(null);
    if (ends === "there") return useMissions.getState().advance();
    failed.wanted = FAILED[ends];
    failed.cry = ends === "seen" ? SAYS.who : null;
  }

  dispose(): void {
    const { ground, card, book, crime, mask } = this.things;
    for (const thing of [ground, card, book, crime, mask]) thing.dispose();
  }
}
