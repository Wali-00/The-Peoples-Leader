import * as THREE from "three";
import type { Game } from "../../engine/Game";
import type { Player } from "../../entities/Player";
import type { Boundary, Spot } from "../../world/props/Boundary";
import { plotPicture } from "../../world/props/Deed";
import type { ValopurWorld } from "../../world/valopur/ValopurWorld";
import { ShopVisit, type Screen } from "../ShopVisit";
import { explain, learn } from "../learned";
import { useMissions } from "../missionStore";
import { type Story, wait } from "../story";
import { bangla } from "../styles";
import { Film } from "./Film";
import { SAYS } from "./landLines";

/** So near he stands to loose earth when he can move it away, in metres. */
const REACH = 1.15;
/** From here on he searches by himself: no red signal, but the drawing of the deed. */
const NEAR = 13;

/**
 * Mission গ, third step: the deed shows where the posts stood. Shanto looks for loose
 * earth there and finds the broken foot of each old post.
 */
export class FieldScene extends ShopVisit {
  readonly name = "field";
  private readonly boundary: Boundary;
  private readonly world: ValopurWorld;
  private readonly film: Film;
  /** The old posts he has found, and the heaps under which there was nothing. */
  private found: number[] = [];
  private empty: Spot[] = [];
  private spot: Spot | null = null;
  /** The drawing with the posts he has found so far. */
  private map = "";
  /** This step goes on now. */
  private active = false;

  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    mark: THREE.Vector3,
    letter: string,
    boundary: Boundary,
    world: ValopurWorld,
  ) {
    super(game, hero, screen, mark, letter);
    this.boundary = boundary;
    this.world = world;
    this.film = new Film(game, screen, [hero]);
    this.stage.room = 1.5;
  }

  /** The step begins, or it is over. */
  search(on: boolean): void {
    this.active = on;
    this.found = [];
    this.empty = [];
    if (on) this.map = plotPicture([]);
  }

  override get called(): boolean {
    return !this.close;
  }

  private get close(): boolean {
    const { position } = this.hero.root;
    return this.tmp.subVectors(position, this.marker.root.position).setY(0).length() < NEAR;
  }

  override update(dt: number, free: boolean): boolean {
    if (this.active) {
      const seen = this.close && !this.running && this.screen.view.part === "walk";
      this.screen.set({ map: seen ? this.map : null });
    }
    return super.update(dt, free);
  }

  protected override starts(): boolean {
    this.spot = this.active && this.hero.steady ? this.nearest() : null;
    return this.spot !== null && this.game.input.wasPressed("KeyE");
  }

  private nearest(): Spot | null {
    const { position } = this.hero.root;
    const far = ({ at }: Spot) => Math.hypot(at.x - position.x, at.z - position.z);
    const open = this.boundary.spots.filter(
      (spot) => !this.empty.includes(spot) && !(spot.post !== null && this.found.includes(spot.post)),
    );
    const best = open.reduce((a, b) => (far(b) < far(a) ? b : a));
    return far(best) < REACH ? best : null;
  }

  hint(): string | null {
    if (!this.active || !this.close) return null;
    if (this.spot) return explain("dig", "এখানে মাটি আলগা। E চেপে মাটি সরাও") ?? "এখানে মাটি আলগা";
    const count = `${bangla(this.found.length)}/${bangla(3)}`;
    return `দলিলের নকশা দেখে আলগা মাটি খোঁজো। পুরোনো খুঁটি ${count}`;
  }

  protected *visit(): Story {
    const { hero, game, screen, film, boundary } = this;
    learn("dig");
    const { at, post } = this.spot!;
    this.stage.at.copy(at);
    this.holdsHero = this.holdsCamera = true;
    screen.set({ part: "busy", shop: this.name, hint: null, film: true, map: null });

    // he bends down to the loose earth
    const { x, z } = at;
    hero.root.position.set(x - 0.12, hero.ground(x - 0.12, z + 0.62), z + 0.62);
    hero.root.rotation.y = Math.PI;
    hero.stand(0, null, false);
    film.feel(hero, "curious");
    film.shoot([x + 2.6, 1.4, z - 0.85], [x + 2.3, 1.25, z - 0.7], [x, 0.82, z + 0.25], 47, 3);
    yield* wait(0.25);
    hero.play("pickup", 0.3, true, true);
    hero.setAnimationSpeed(1);
    yield* wait(hero.clipDuration("pickup") * 0.45);
    this.world.dust.puff(x, z, 0.7);
    if (post === null) yield* this.nothing();
    else yield* this.dugOut(at, post);

    if (this.found.length < 3) {
      film.end();
      hero.stand(0, null, false);
      this.holdsCamera = this.holdsHero = false;
      game.setLens(50);
      game.cameraBehindHero();
      screen.set({ part: "walk", shop: null, film: false });
      return;
    }
    // all three: the deed is right
    film.shoot([x + 1.6, 1.5, z - 0.3], [x + 1.5, 1.5, z - 0.25], [x - 0.12, 1.45, z + 0.55], 34, 5);
    hero.stand(0, null, false);
    film.feel(hero, "happy");
    yield* wait(0.3);
    yield* film.say(hero, SAYS.stub);
    screen.set({ black: true });
    yield* wait(0.55);
    film.end();
    hero.stand(0, null, false);
    this.holdsCamera = false;
    game.setLens(50);
    game.cameraBehindHero();
    useMissions.getState().advance();
    yield* wait(0.3);
    screen.set({ black: false, film: false, part: "walk", shop: null });
    this.holdsHero = false;
    boundary.show(true, [0, 1, 2]);
  }

  /** Only earth: he gets up again. */
  private *nothing(): Story {
    const { hero, film, screen } = this;
    this.empty.push(this.spot!);
    film.feel(hero, "doubtful");
    screen.set({ hint: "এখানে কিছু নেই। দলিলের নকশার সাথে মিলিয়ে খোঁজো" });
    yield* wait(hero.clipDuration("pickup") * 0.55 + 0.9);
  }

  /** The foot of the old post; he marks it with a stick and a red cloth. */
  private *dugOut({ x, z }: THREE.Vector3, post: number): Story {
    const { hero, film, screen, boundary } = this;
    this.found.push(post);
    boundary.show(true, this.found);
    this.map = plotPicture(this.found);
    film.feel(hero, "surprised");
    film.shoot([x + 0.85, 1.0, z - 0.6], [x + 0.7, 0.85, z - 0.5], [x, 0.06, z], 40, 2.6);
    screen.set({ hint: `পুরোনো খুঁটির গোড়া! ${bangla(this.found.length)}/${bangla(3)}` });
    yield* wait(2.7);
    screen.set({ hint: null });
  }

  turnCamera(): void {
    // the film has its own camera
  }

  finish(dt: number): void {
    if (this.running && this.holdsCamera) this.film.finish(dt);
  }
}
