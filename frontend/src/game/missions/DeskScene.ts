import * as THREE from "three";
import type { Game } from "../../engine/Game";
import type { Player } from "../../entities/Player";
import type { ClothBag } from "../../world/props/ClothBag";
import type { ProfessorPapers } from "../../world/props/ProfessorPapers";
import type { Paper } from "../../world/props/paper";
import type { Screen } from "../ShopVisit";
import { useMissions } from "../missionStore";
import { type Story, until, wait } from "../story";
import { bangla } from "../styles";
import { PaperScene, type Place } from "./PaperScene";

/**
 * Mission ক, first step: Shanto sits down at his table. The player sees through his eyes
 * and clicks on the papers of the professor, one after the other; they go into a bag.
 */
export class DeskScene extends PaperScene {
  readonly name = "desk";
  private readonly papers: ProfessorPapers;
  private readonly bag: ClothBag;
  private readonly eye: THREE.Vector3;
  private readonly look: THREE.Vector3;
  private readonly bagAt: THREE.Vector3;

  /** table = the middle of the table top. Shanto sits on its south side. */
  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    mark: THREE.Vector3,
    letter: string,
    table: THREE.Vector3,
    papers: ProfessorPapers,
    bag: ClothBag,
  ) {
    super(game, hero, screen, mark, letter);
    this.papers = papers;
    this.bag = bag;
    this.eye = table.clone().add(new THREE.Vector3(0, 0.8, 0.82));
    this.look = table.clone().add(new THREE.Vector3(0, 0, 0.1));
    this.bagAt = table.clone().add(new THREE.Vector3(0.33, 0.24, 0.42));
  }

  hint(at: THREE.Vector3): string | null {
    const near = this.tmp.subVectors(at, this.marker.root.position).length() < 2.5;
    return near && this.marker.shown ? "স্যারের কাগজ টেবিলে আছে। লাল চিহ্নের কাছে যাও" : null;
  }

  protected *visit(): Story {
    const { hero, game, screen, papers, bag } = this;
    this.holdsHero = true;
    screen.set({ part: "busy", shop: this.name, hint: null, black: true });
    hero.stand(0, null, false);
    yield* wait(0.5);
    hero.compose();
    this.holdsCamera = true;
    papers.reset();
    this.left = [...papers.papers];
    bag.fill(0);
    this.flight = this.pointed = null;
    hero.root.visible = false; // the player sees through his eyes
    bag.root.visible = true;
    yield* wait(0.25);
    screen.set({ black: false, part: "menu" });

    const all = papers.papers.length;
    while (this.left.length > 0) {
      const count = `${bangla(all - this.left.length)}/${bangla(all)}`;
      screen.set({ hint: `স্যারের কাগজে ক্লিক করে ব্যাগে ভরো · ${count}` });
      yield* until(() => this.flight !== null);
      yield* this.pack();
    }

    screen.set({ part: "busy", hint: null });
    yield* wait(0.3);
    screen.set({ black: true });
    yield* wait(0.5);
    // he stands beside his table again, with the bag, and looks at the door
    hero.root.visible = true;
    hero.root.position.copy(this.marker.root.position);
    hero.root.rotation.y = 0;
    hero.compose();
    this.holdsCamera = false;
    game.setLens(50);
    game.cameraBehindHero();
    useMissions.getState().advance();
    yield* wait(0.3);
    screen.set({ black: false, part: "walk", shop: null });
    this.holdsHero = false;
  }

  /** He looks at one of them and puts it into the bag. */
  private *pack(): Story {
    this.screen.set({ hint: this.flight!.paper.name });
    yield* until(() => this.flight === null);
    this.bag.fill(this.papers.papers.length - this.left.length);
  }

  turnCamera(): void {
    // he looks at his table all the time
  }

  finish(dt: number): void {
    if (!this.holdsCamera) return;
    const { camera } = this.game;
    this.game.setLens(46);
    camera.position.copy(this.eye);
    camera.lookAt(this.look);
    camera.updateMatrixWorld();
    this.game.focusPicture(this.look);
    this.bag.hang(this.bagAt, Math.PI / 2, dt);
    this.movePapers(dt);
  }

  protected goal(): Place {
    const at = this.bagAt.clone();
    at.y -= 0.34;
    return { at, turn: new THREE.Quaternion(), size: 0.65 };
  }

  protected reads(): number {
    return 1.5;
  }

  protected arrived({ mesh }: Paper): void {
    mesh.visible = false;
  }
}
