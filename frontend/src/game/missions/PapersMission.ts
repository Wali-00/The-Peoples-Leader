import * as THREE from "three";
import { freeMemory } from "../../engine/freeMemory";
import type { Game } from "../../engine/Game";
import type { Player } from "../../entities/Player";
import { ClothBag } from "../../world/props/ClothBag";
import { ProfessorPapers } from "../../world/props/ProfessorPapers";
import type { ValopurWorld } from "../../world/valopur/ValopurWorld";
import { drawMap } from "../../world/valopur/mapPicture";
import type { ShopVisit, Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { DeskScene } from "./DeskScene";
import type { Family } from "./Family";
import { MissionPlay } from "./MissionPlay";
import { MituScene } from "./MituScene";
import { MISSIONS } from "./missions";

/** The middle of the table top in Shanto's room. */
const TABLE = new THREE.Vector3(-9.3, 1.262, 39.35);

export interface Things {
  papers: ProfessorPapers;
  bag: ClothBag;
}

/**
 * Mission ক, অধ্যাপকের কাগজ: Shanto packs the papers of the professor into a bag at his
 * table and brings them to Mitu.
 */
export class PapersMission extends MissionPlay {
  readonly desk: DeskScene;
  protected readonly parts: ShopVisit[];
  private readonly hero: Player;
  private readonly family: Family;
  private readonly bag: ClothBag;
  private readonly papers: ProfessorPapers;

  /** Makes the papers and the bag, before the graphics card gets everything. */
  static async prepare(game: Game, world: ValopurWorld): Promise<Things> {
    const papers = await ProfessorPapers.write(drawMap(world.mapParts()));
    papers.root.position.copy(TABLE);
    const bag = new ClothBag();
    game.scene.add(papers.root, bag.root);
    for (const { mesh } of papers.papers) world.air.follow(mesh, 0.05, false);
    world.air.follow(bag.root, -0.2, false);
    return { papers, bag };
  }

  constructor(
    game: Game,
    hero: Player,
    folk: Townsfolk,
    family: Family,
    { papers, bag }: Things,
    screen: Screen,
  ) {
    super(game, 0);
    this.hero = hero;
    this.family = family;
    this.papers = papers;
    this.bag = bag;
    const { letter } = this;
    const [table, house] = MISSIONS[this.index].steps.map(({ at: [x, z] }) => new THREE.Vector3(x, 0, z));
    table.y = hero.ground(table.x, table.z);
    house.y = game.groundAt(house.x, house.z);
    this.desk = new DeskScene(game, hero, screen, table, letter, TABLE, papers, bag);
    this.parts = [
      this.desk,
      new MituScene(game, hero, screen, house, letter, folk, family.mitu, bag),
    ];
  }

  protected begin(step: number): void {
    this.papers.root.visible = step === 0;
    if (step === 0) this.papers.reset();
    if (step === 1) this.showWay();
  }

  protected during(): void {
    this.family.stayIn();
  }

  protected end(): void {
    this.papers.root.visible = false;
    this.family.goHome();
  }

  /** Unless he walks or rides he has put the bag down. */
  finish(dt: number, free: boolean): void {
    if (this.scenes.some((scene) => scene.running)) return;
    const { hero, bag } = this;
    const shown = this.step === 1 && free && hero.root.visible && !hero.inWater;
    bag.root.visible = shown;
    if (shown) bag.carry(hero, "Left", dt);
  }

  dispose(): void {
    for (const { root } of [this.papers, this.bag]) freeMemory(root);
  }
}
