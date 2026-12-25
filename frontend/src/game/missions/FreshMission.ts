import * as THREE from "three";
import type { Game } from "../../engine/Game";
import type { Player } from "../../entities/Player";
import { useUi } from "../../ui/uiStore";
import { LetterAndMoney } from "../../world/props/LetterAndMoney";
import type { ValopurWorld } from "../../world/valopur/ValopurWorld";
import type { Screen, ShopVisit } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { useHero } from "../heroStore";
import { useMissions } from "../missionStore";
import { bangla } from "../styles";
import type { Family } from "./Family";
import { HeadmanScene } from "./HeadmanScene";
import { LetterScene } from "./LetterScene";
import { MissionPlay } from "./MissionPlay";
import { dressed, groomed, needs } from "./looks";
import { MISSIONS } from "./missions";

/** The steps in which he has to change his looks. */
const SALON = 1;
const CLOTH = 2;
/** So much Mitu sends if he has spent everything on other things. */
const HELP = 200;

/**
 * Mission খ, নতুন করে শুরু: Mitu sends Shanto to the headman with a letter, but first he
 * has to look like somebody whom people trust.
 */
export class FreshMission extends MissionPlay {
  protected readonly parts: (ShopVisit | null)[];
  private readonly family: Family;
  private readonly letterAndMoney: LetterAndMoney;
  private readonly screen: Screen;
  private readonly shops: { salon: ShopVisit; cloth: ShopVisit };

  /** Makes the letter and the money, before the graphics card gets everything. */
  static async prepare(game: Game, world: ValopurWorld): Promise<LetterAndMoney> {
    const things = await LetterAndMoney.write();
    game.scene.add(things.root, things.page);
    for (const part of [things.root, things.page]) world.air.follow(part, 0, false);
    return things;
  }

  constructor(
    game: Game,
    hero: Player,
    folk: Townsfolk,
    family: Family,
    things: LetterAndMoney,
    screen: Screen,
    shops: { salon: ShopVisit; cloth: ShopVisit },
  ) {
    super(game, 1);
    this.family = family;
    this.letterAndMoney = things;
    this.screen = screen;
    this.shops = shops;
    const { letter } = this;
    const mark = (step: number) => {
      const [x, z] = MISSIONS[this.index].steps[step].at;
      return new THREE.Vector3(x, game.groundAt(x, z), z);
    };
    this.parts = [
      new LetterScene(game, hero, screen, mark(0), letter, folk, family.mitu, things),
      null,
      null,
      new HeadmanScene(game, hero, screen, mark(3), letter, folk, things),
    ];
  }

  protected begin(step: number): void {
    if (step > 0) this.family.goHome();
    this.showWay();
    this.sign(step);
  }

  protected during(step: number): void {
    if (step === 0) this.family.stayIn();
    // he does his shopping first; whatever he has done before counts, too
    if (this.screen.view.part !== "walk") return;
    if ((step === SALON && groomed()) || (step === CLOTH && dressed()))
      return useMissions.getState().advance();
    if (step !== SALON && step !== CLOTH) return;
    if (useHero.getState().money >= needs()) return;
    useHero.getState().earn(HELP);
    useUi.getState().showToast(`মিতু আরও ${bangla(HELP)} টাকা পাঠিয়েছে`);
  }

  protected end(): void {
    this.family.goHome();
    this.sign(null);
  }

  /** The shop that he needs now has the letter of the mission over its signal. */
  private sign(step: number | null): void {
    this.shops.salon.marker.letter = step === SALON ? this.letter : null;
    this.shops.cloth.marker.letter = step === CLOTH ? this.letter : null;
  }

  finish(): void {
    // the scenes move everything themselves
  }

  dispose(): void {
    this.letterAndMoney.dispose();
  }
}
