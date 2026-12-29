import * as THREE from "three";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import { FalsePoster } from "../../world/props/FalsePoster";
import { Hammer } from "../../world/props/Hammer";
import type { Money } from "../../world/props/LetterAndMoney";
import { MudGround } from "../../world/props/MudGround";
import { RoofGround } from "../../world/props/RoofGround";
import { TinVan } from "../../world/props/TinVan";
import type { Point } from "../../world/valopur/plan";
import type { ValopurWorld } from "../../world/valopur/ValopurWorld";
import type { Land } from "../CycleDrive";
import type { Cycling } from "../Cycling";
import type { Fund, Screen, ShopVisit } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { useGuide } from "../guideStore";
import { useMissions } from "../missionStore";
import { BudgetScene } from "./BudgetScene";
import type { Family } from "./Family";
import { GiveScene } from "./GiveScene";
import { AFTER, BEFORE, HaulScene } from "./HaulScene";
import { MissionPlay } from "./MissionPlay";
import { MoneyGift } from "./MoneyGift";
import { OpenScene } from "./OpenScene";
import { RoofCrew } from "./RoofCrew";
import { RoofScene } from "./RoofScene";
import { RuinScene } from "./RuinScene";
import { GIFTS, type Giver, OWN, giversOf } from "./givers";
import { MISSIONS } from "./missions";
import { FIRST } from "./roofWork";

/** The steps of this mission. */
const [RUIN, COLLECT, SHOP, HAUL, ROOF, OPEN] = [0, 1, 2, 3, 4, 5];
/** The school with the broken roof: the middle of the building. */
const SCHOOL: Point = [-24.2, -57.5];
/** Whoever is far from the way to the school does not need to know of the mud. */
const KALU = { at: [21.45, 11.35] as Point, turned: -1.7 };

export interface RoofThings {
  ground: RoofGround;
  van: TinVan;
  mud: MudGround;
  hammer: Hammer;
  poster: FalsePoster;
  money: Money;
}

/**
 * Mission ঝ, স্কুলের ছাদ: the storm has broken the roof of the school. Shanto collects money in the
 * village, buys what it is enough for, brings the tin to the school and builds a new roof.
 */
export class RoofMission extends MissionPlay {
  protected readonly parts: (ShopVisit | null)[];
  private readonly gifts: GiveScene[];
  private readonly host: Game;
  private readonly folk: Townsfolk;
  private readonly world: ValopurWorld;
  private readonly things: RoofThings;
  private readonly screen: Screen;
  private readonly crew: RoofCrew;
  private readonly kalu: Character;
  private readonly given = new Set<Giver>();
  private fund: Fund | null = null;

  /** Makes everything that this mission brings to the village, before the graphics card gets it. */
  static async prepare(game: Game, world: ValopurWorld, money: Money): Promise<RoofThings> {
    const [x, z] = SCHOOL;
    const school = world.buildings.find(({ root }) => Math.hypot(root.position.x - x, root.position.z - z) < 1)!;
    const ground = new RoofGround(world.surfaces, school);
    const van = new TinVan(world.surfaces);
    const mud = new MudGround();
    const hammer = new Hammer(world.surfaces);
    const poster = await FalsePoster.print();
    game.scene.add(ground.root, van.root, mud.root, hammer.root, poster.root);
    game.world.addObstacle(van);
    return { ground, van, mud, hammer, poster, money };
  }

  constructor(
    game: Game,
    hero: Player,
    folk: Townsfolk,
    family: Family,
    world: ValopurWorld,
    things: RoofThings,
    screen: Screen,
    cycling: Cycling,
    land: Land,
  ) {
    super(game, 8);
    this.host = game;
    this.folk = folk;
    this.world = world;
    this.things = things;
    this.screen = screen;
    const crew = new RoofCrew(game, world);
    this.crew = crew;
    const { letter } = this;
    const { mitu } = family;
    const { ground, van, mud, hammer, poster } = things;
    const at = ([x, z]: Point) => new THREE.Vector3(x, 0, z);
    const on = ([x, z]: Point) => new THREE.Vector3(x, game.groundAt(x, z), z);
    const mark = (step: number) => on(MISSIONS[this.index].steps[step].at);
    const teacher = folk.find("master_moshai", at([11.2, -57.4]));
    this.kalu = folk.find("goon2", at([12.5, 34.5]));
    const bodies: Record<Giver, Character> = {
      teaman: folk.find("dokandar", at([27, -0.2])),
      headman: folk.find("matbor", at([5.14, 32.65])),
      mother: folk.find("apa1", at([-47.6, 56.9])),
      rahim: folk.find("farmer", at([36.2, -127])),
      majhi: folk.find("majhi", at([81.4, -48.6])),
      kalu: this.kalu,
    };
    const money = new MoneyGift(things.money);
    this.gifts = GIFTS.map(
      (gift) =>
        new GiveScene(
          game, hero, screen, on(gift.at), letter, folk, cycling, bodies[gift.id], gift, money,
          () => this.wants(gift.id), () => this.gives(gift.id),
        ),
    );
    const children = [
      folk.find("chele2", at([48.1, 25.4])),
      folk.find("chele1", at([49.2, 25.7])),
      folk.find("meye1", at([-2.42, -82.1])),
      folk.find("meye2", at([-1.32, -82.9])),
      folk.find("chele3", at([-2.42, -79.3])),
      folk.find("meye3", at([-1.32, -82.1])),
    ];
    this.parts = [
      new RuinScene(game, hero, screen, mark(RUIN), letter, folk, cycling, mitu, teacher),
      null,
      new BudgetScene(game, hero, screen, mark(SHOP), letter, folk, cycling, crew, money),
      new HaulScene(game, hero, screen, mark(HAUL), letter, folk, van, mud, land, this.kalu, () => {
        if (cycling.busy) cycling.alight();
      }),
      new RoofScene(game, hero, screen, mark(ROOF), letter, folk, cycling, teacher, crew, ground, hammer),
      new OpenScene(
        game, hero, screen, mark(OPEN), letter, folk, cycling, { mitu, teacher, children }, crew, world, ground, poster.root,
      ),
    ];
    this.showRoof();
  }

  override get scenes(): ShopVisit[] {
    return [...super.scenes, ...this.gifts];
  }

  /** The people of this mission come, if a saved game goes on in the middle of it. */
  async resume(): Promise<void> {
    const { now, step } = useMissions.getState();
    if (now === this.index && step > RUIN) await this.load();
  }

  private load(): Promise<void> {
    return this.crew.load().then(() => this.host.welcome());
  }

  // ---- the money ----

  private wants(giver: Giver): boolean {
    if (this.step !== COLLECT || this.given.has(giver)) return false;
    return giversOf(useMissions.getState()).some(({ id }) => id === giver);
  }

  private gives(giver: Giver): void {
    this.given.add(giver);
    // he has said what he wanted to say, and goes
    if (giver === "kalu") {
      this.folk.keep(this.kalu, false);
      this.folk.hide(this.kalu);
    }
    this.count();
  }

  /** The book of Mitu, and the red discs on the map. */
  private count(): void {
    const { given, letter } = this;
    const state = useMissions.getState();
    const all = giversOf(state);
    const givers = all.map(({ id, name, amount }) => ({ name, given: given.has(id) ? amount(state) : null }));
    this.fund = { money: givers.reduce((sum, one) => sum + (one.given ?? 0), OWN), givers };
    this.screen.set({ fund: this.fund });
    useGuide.getState().setSigns(all.filter(({ id }) => !given.has(id)).map(({ at, place }) => ({ letter, at, place })));
  }

  // ---- the steps ----

  override update(): void {
    super.update();
    for (const scene of this.gifts) {
      scene.asleep = this.step !== COLLECT;
      scene.marker.visible = !scene.asleep && !this.screen.view.film && scene.called;
    }
    // another mission or a loaded game may have changed it
    if (this.step === null) this.showRoof();
  }

  protected begin(step: number): void {
    const { folk, things, crew, screen, kalu } = this;
    const missions = useMissions.getState();
    // a game from somewhere else: he has never been in the shop
    if (step > SHOP && !missions.roof) missions.build({ ...FIRST, fallen: 0, bent: 0 });
    void this.load();
    crew.show();
    this.showRoof();
    things.mud.root.visible = step === HAUL;
    folk.clearRoad(step === HAUL);
    folk.takeField(step >= HAUL);
    screen.set({ fund: null });
    useGuide.getState().setSigns(null);
    folk.keep(kalu, false);
    folk.act(kalu, false);
    folk.bringHome(kalu);
    this.parkVan(step);
    if (step === COLLECT) {
      this.given.clear();
      this.count();
      if (missions.kalu === "first") this.kaluWaits();
      return useGuide.getState().stop(); // he decides himself where to go first
    }
    this.showWay();
  }

  /** The van waits before the shop, and later beside the school. */
  private parkVan(step: number): void {
    const { van } = this.things;
    van.root.visible = step === HAUL || step === ROOF;
    if (!van.root.visible) return;
    const [x, z, turned] = step === HAUL ? BEFORE : AFTER;
    van.solid = true;
    van.loaded = step === HAUL;
    van.tin = useMissions.getState().roof!.tin;
    van.stand(x, this.host.groundAt(x, z), z, turned);
  }

  /** Kalu wants to give something back; he stands beside the road in the bazaar. */
  private kaluWaits(): void {
    const { folk, kalu, host } = this;
    const [x, z] = KALU.at;
    folk.call(kalu);
    folk.keep(kalu, true);
    kalu.root.position.set(x, host.groundAt(x, z), z);
    kalu.root.rotation.y = KALU.turned;
    kalu.going = 0;
  }

  /** The roof as it has to look now, whatever mission he plays. */
  private showRoof(): void {
    const { now, done, step, roof } = useMissions.getState();
    const { ground, poster } = this.things;
    const here = now === this.index;
    const built = here ? step === OPEN : now > this.index;
    const state = built ? "done" : here ? (step === ROOF ? "works" : "ruined") : "whole";
    const work = roof ?? { ...FIRST, tin: 1 };
    const key = `${state} ${work.tin} ${work.wood} ${work.nails}`;
    if (key === this.roofKey) return;
    this.roofKey = key;
    ground.look(work);
    ground.set(state);
    poster.root.visible = now > this.index && done > this.index;
  }
  private roofKey = "";

  protected during(step: number): void {
    this.crew.hideFar();
    if (step === COLLECT && this.gifts.every((scene) => !this.wants(scene.gift.id) && !scene.running)) useMissions.getState().advance();
  }

  protected end(): void {
    const { world, folk, things, screen, crew, kalu } = this;
    world.setLate(0);
    world.setStorm(0);
    world.tempest.shower = 0;
    folk.clearRoad(false);
    folk.takeField(false);
    folk.keep(kalu, false);
    folk.act(kalu, false);
    folk.bringHome(kalu);
    things.mud.root.visible = things.van.root.visible = things.hammer.root.visible = false;
    crew.show();
    screen.set({ fund: null, load: null, nailing: null, budget: null });
    useGuide.getState().setSigns(null);
    this.showRoof();
  }

  finish(): void {
    // its scenes do everything
  }

  dispose(): void {
    const { ground, van, mud, hammer, poster } = this.things;
    for (const thing of [ground, van, mud, hammer, poster]) thing.dispose();
  }
}
