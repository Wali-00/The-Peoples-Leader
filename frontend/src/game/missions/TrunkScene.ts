import * as THREE from "three";
import type { Game } from "../../engine/Game";
import type { Player } from "../../entities/Player";
import type { TinTrunk } from "../../world/props/TinTrunk";
import type { Paper } from "../../world/props/paper";
import type { Screen } from "../ShopVisit";
import { useMissions } from "../missionStore";
import { type Story, until, wait } from "../story";
import { Film } from "./Film";
import { PaperScene, type Place } from "./PaperScene";
import { SAYS } from "./landLines";

/** What is not the deed goes onto the floor, left and right of the trunk. */
const ASIDE = [0.6, -0.58];

/**
 * Mission গ, second step: the deed is somewhere in an old trunk. The player looks through
 * the eyes of Shanto and takes out one paper after the other.
 */
export class TrunkScene extends PaperScene {
  readonly name = "trunk";
  private readonly trunk: TinTrunk;
  private readonly film: Film;
  private readonly eye: THREE.Vector3;
  private readonly look: THREE.Vector3;
  /** So many papers lie on the floor. */
  private aside = 0;

  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    mark: THREE.Vector3,
    letter: string,
    trunk: TinTrunk,
  ) {
    super(game, hero, screen, mark, letter);
    this.trunk = trunk;
    this.film = new Film(game, screen, [hero]);
    const { position } = trunk.root;
    this.eye = position.clone().add(new THREE.Vector3(-0.72, 1.2, 0));
    this.look = position.clone().add(new THREE.Vector3(-0.02, 0.16, 0));
  }

  hint(at: THREE.Vector3): string | null {
    const near = this.tmp.subVectors(at, this.marker.root.position).length() < 6;
    return near && this.marker.shown ? "দলিলটা ট্রাংকের কাগজের মধ্যে আছে। লাল চিহ্নের কাছে যাও" : null;
  }

  protected *visit(): Story {
    const { hero, game, screen, trunk, film } = this;
    this.holdsHero = true;
    screen.set({ part: "busy", shop: this.name, hint: null, black: true });
    hero.stand(0, null, false);
    yield* wait(0.5);
    hero.compose();
    this.holdsCamera = true;
    trunk.reset();
    this.aside = 0;
    this.left = [...trunk.papers];
    this.flight = this.pointed = null;
    hero.root.visible = false; // the player sees through his eyes
    yield* wait(0.25);
    screen.set({ black: false, part: "menu", hint: "কাগজে ক্লিক করে দেখো, জমির দলিল কোনটা" });

    let paper: Paper;
    do {
      yield* until(() => this.flight !== null);
      paper = this.flight!.paper;
      if (paper !== trunk.deed) screen.set({ hint: `${paper.name}। এটা না, আরও খোঁজো` });
      else {
        screen.set({ part: "busy", hint: null });
        yield* wait(0.6);
        film.speak(hero, SAYS.deed);
      }
      yield* until(() => this.flight === null);
    } while (paper !== trunk.deed);

    film.silence();
    screen.set({ black: true });
    yield* wait(0.5);
    film.end();
    this.left = [];
    trunk.tidy();
    hero.root.visible = true;
    hero.root.position.copy(this.marker.root.position);
    hero.root.rotation.y = -Math.PI / 2; // towards the land
    hero.compose();
    this.holdsCamera = false;
    game.setLens(50);
    game.cameraBehindHero();
    useMissions.getState().advance();
    yield* wait(0.3);
    screen.set({ black: false, part: "walk", shop: null });
    this.holdsHero = false;
  }

  turnCamera(): void {
    // he looks into the trunk all the time
  }

  finish(dt: number): void {
    if (!this.holdsCamera) return;
    const { camera } = this.game;
    this.film.finish(dt);
    this.game.setLens(44);
    camera.position.copy(this.eye);
    camera.lookAt(this.look);
    camera.updateMatrixWorld();
    this.game.focusPicture(this.look);
    this.movePapers(dt);
  }

  protected goal(paper: Paper): Place {
    if (paper === this.trunk.deed) {
      // into his pocket
      const at = this.eye.clone().add(new THREE.Vector3(0.12, -0.75, 0.1));
      return { at, turn: new THREE.Quaternion().setFromEuler(new THREE.Euler(-1.2, -1.5, 0)), size: 0.7 };
    }
    const n = this.aside++;
    const at = this.trunk.root.position.clone();
    at.x += -0.12 + (n % 3) * 0.05;
    at.y += 0.008 + n * 0.006;
    at.z += ASIDE[n % 2] + ((n % 3) - 1) * 0.02;
    // on its back, its top away from him, and never quite straight
    const flat = new THREE.Euler(-Math.PI / 2, 0, -Math.PI / 2 + (((n * 7) % 5) - 2) * 0.12);
    return { at, turn: new THREE.Quaternion().setFromEuler(flat), size: 1 };
  }

  protected reads(paper: Paper): number {
    return paper === this.trunk.deed ? SAYS.deed.length + 0.3 : 0.9;
  }

  protected arrived(paper: Paper): void {
    if (paper === this.trunk.deed) paper.mesh.visible = false;
  }
}
