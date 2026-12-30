import * as THREE from "three";
import type { Game } from "../../engine/Game";
import type { Player } from "../../entities/Player";
import type { ValopurWorld } from "../../world/valopur/ValopurWorld";
import type { Point } from "../../world/valopur/plan";
import type { Cycling } from "../Cycling";
import type { Screen, ShopVisit } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { useMissions } from "../missionStore";
import { EndCrew } from "./EndCrew";
import { type Borrowed, EndThings } from "./EndThings";
import { EndingScene } from "./EndingScene";
import type { Family } from "./Family";
import type { EndCast } from "./LastFilm";
import { MissionPlay } from "./MissionPlay";
import type { StormLight } from "./StormFilm";
import { MISSIONS } from "./missions";

/** Mission প, জনতার নেতা, the last one: there is nothing to win any more, the story tells itself. */
export class LeaderMission extends MissionPlay {
  protected readonly parts: (ShopVisit | null)[];
  private readonly host: Game;
  private readonly folk: Townsfolk;
  private readonly world: ValopurWorld;
  private readonly things: EndThings;
  private readonly crew: EndCrew;
  private readonly cast: EndCast;
  private loading: Promise<void> | null = null;

  /** Makes everything that this mission brings to the village, before the graphics card gets it. */
  static prepare(game: Game, world: ValopurWorld, folk: Townsfolk, borrowed: Borrowed): Promise<EndThings> {
    return EndThings.bring(game, world, folk.find("mitu", new THREE.Vector3(-49.9, 0, 23.9)), borrowed);
  }

  constructor(
    game: Game,
    hero: Player,
    folk: Townsfolk,
    family: Family,
    world: ValopurWorld,
    things: EndThings,
    light: StormLight,
    screen: Screen,
    cycling: Cycling,
  ) {
    super(game, 20);
    this.host = game;
    this.folk = folk;
    this.world = world;
    this.things = things;
    const near = ([x, z]: Point) => new THREE.Vector3(x, 0, z);
    this.cast = {
      kalu: folk.find("goon2", near([12.5, 34.5])),
      mitu: family.mitu,
      teacher: folk.find("master_moshai", near([11.2, -57.4])),
      rahim: folk.find("farmer", near([36.2, -127])),
      majhi: folk.find("majhi", near([81.4, -48.6])),
    };
    this.crew = new EndCrew(game, world);
    const [x, z] = MISSIONS[this.index].steps[0].at;
    const mark = new THREE.Vector3(x, game.groundAt(x, z), z);
    const { crew, letter, cast } = this;
    this.parts = [new EndingScene(game, hero, screen, mark, letter, folk, cycling, crew, cast, things, world, light)];
  }

  /** The people of this mission come, if a saved game goes on in it. */
  async resume(): Promise<void> {
    const { now, over } = useMissions.getState();
    if (now === this.index && !over) await this.load();
  }

  load(): Promise<void> {
    this.loading ??= this.crew.load().then(() => this.host.welcome());
    return this.loading;
  }

  protected begin(): void {
    this.home();
    void this.load();
    this.showWay();
  }

  protected during(): void {
    this.crew.hideFar();
  }

  protected end(): void {
    this.home();
  }

  /** It is day, and everybody is where he usually is. */
  private home(): void {
    const { folk, world, crew, things } = this;
    if (crew.loaded) crew.show();
    for (const who of Object.values(this.cast)) {
      folk.act(who, false);
      folk.keep(who, false);
      folk.bringHome(who);
    }
    if (world.night || world.evening) world.setHour("day");
    folk.setNight(false);
    folk.takeField(false);
    world.meeting.here = false;
    things.clear();
  }

  finish(): void {
    // the film does everything itself
  }

  dispose(): void {
    this.things.dispose();
  }
}
