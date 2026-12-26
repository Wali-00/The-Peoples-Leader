import * as THREE from "three";
import type { Game } from "../../engine/Game";
import type { Player } from "../../entities/Player";
import { Boundary } from "../../world/props/Boundary";
import { Deed } from "../../world/props/Deed";
import { TinTrunk } from "../../world/props/TinTrunk";
import type { ValopurWorld } from "../../world/valopur/ValopurWorld";
import type { ShopVisit, Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { BoatmanScene } from "./BoatmanScene";
import { FieldScene } from "./FieldScene";
import { MissionPlay } from "./MissionPlay";
import { PromiseScene } from "./PromiseScene";
import { RahimScene } from "./RahimScene";
import { TrunkScene } from "./TrunkScene";
import { VerdictScene } from "./VerdictScene";
import { MISSIONS } from "./missions";

/** The trunk stands at the edge of Rahim's veranda, open towards his yard. */
const TRUNK: [x: number, z: number] = [35.4, -123];
/** Where the headman sits, Rahim rests, and the boatman and the man of Moti Sardar stand. */
const HEADMAN = new THREE.Vector3(5.14, 0.6, 32.65);
const RAHIM = new THREE.Vector3(36.2, 0.42, -127);
const MAJHI = new THREE.Vector3(81.4, 0, -48.6);
const GOON = new THREE.Vector3(12.5, 0, 34.5);
/** The steps of this mission. */
const DEED_STEP = 1;
const FIELD_STEP = 2;

export interface LandThings {
  trunk: TinTrunk;
  boundary: Boundary;
  deed: Deed;
}

/**
 * Mission গ, রহিম চাচার জমি: the men of Moti Sardar have moved the posts of a poor farmer
 * at night. Shanto finds the deed, the old posts and a witness, and the headman decides.
 */
export class LandMission extends MissionPlay {
  readonly trunkScene: TrunkScene;
  readonly boatmanScene: BoatmanScene;
  protected readonly parts: ShopVisit[];
  private readonly field: FieldScene;
  private readonly things: LandThings;
  private readonly screen: Screen;

  /** Makes the trunk, the posts and the deed, before the graphics card gets everything. */
  static async prepare(game: Game, world: ValopurWorld): Promise<LandThings> {
    const trunk = await TinTrunk.fill();
    const [x, z] = TRUNK;
    trunk.root.position.set(x, world.ground(x, z, 1), z);
    trunk.root.rotation.y = -Math.PI / 2;
    const boundary = new Boundary((x, z) => world.ground(x, z));
    const deed = new Deed();
    game.scene.add(trunk.root, boundary.root, deed.root, deed.page);
    for (const part of [deed.root, deed.page]) world.air.follow(part, 0, false);
    game.world.addObstacle(boundary);
    game.world.addObstacle(trunk);
    return { trunk, boundary, deed };
  }

  constructor(
    game: Game,
    hero: Player,
    folk: Townsfolk,
    world: ValopurWorld,
    things: LandThings,
    screen: Screen,
  ) {
    super(game, 2);
    this.things = things;
    this.screen = screen;
    const { trunk, boundary, deed } = things;
    const { letter } = this;
    const mark = (step: number) => {
      const [x, z] = MISSIONS[this.index].steps[step].at;
      return new THREE.Vector3(x, game.groundAt(x, z), z);
    };
    const rahim = folk.find("farmer", RAHIM);
    const majhi = folk.find("majhi", MAJHI);
    const court = {
      headman: folk.find("matbor", HEADMAN),
      guest: folk.find("henna_dada", HEADMAN),
      rahim,
      majhi,
      goon: folk.find("goon2", GOON),
    };
    folk.hide(court.goon);
    this.trunkScene = new TrunkScene(game, hero, screen, mark(DEED_STEP), letter, trunk);
    this.field = new FieldScene(game, hero, screen, mark(FIELD_STEP), letter, boundary, world);
    this.boatmanScene = new BoatmanScene(game, hero, screen, mark(4), letter, folk, majhi);
    this.parts = [
      new RahimScene(game, hero, screen, mark(0), letter, folk, rahim),
      this.trunkScene,
      this.field,
      new PromiseScene(game, hero, screen, mark(3), letter, folk, rahim),
      this.boatmanScene,
      new VerdictScene(game, hero, screen, mark(5), letter, folk, court, deed),
    ];
    this.end();
  }

  protected begin(step: number): void {
    const { trunk, boundary } = this.things;
    trunk.reset();
    trunk.deed.mesh.visible = step <= DEED_STEP;
    boundary.show(true, step > FIELD_STEP ? [0, 1, 2] : []);
    this.field.search(step === FIELD_STEP);
    if (step !== FIELD_STEP) this.screen.set({ map: null });
    this.showWay();
  }

  protected during(): void {
    // the scenes do everything themselves
  }

  /** The posts stand where they belong. */
  protected end(): void {
    const { trunk, boundary } = this.things;
    trunk.reset();
    boundary.show(false, []);
    this.field.search(false);
    this.screen.set({ map: null });
  }

  finish(): void {
    // the scenes move everything themselves
  }

  dispose(): void {
    const { trunk, boundary, deed } = this.things;
    for (const thing of [trunk, boundary, deed]) thing.dispose();
  }
}
