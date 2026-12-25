import * as THREE from "three";
import type { Game } from "../engine/Game";
import type { HeroClothes } from "../entities/HeroClothes";
import type { Player } from "../entities/Player";
import { VerandaShop } from "../world/rooms/VerandaShop";
import type { Shopkeeper } from "./Shopkeeper";
import { ShopVisit, type Screen } from "./ShopVisit";
import { useHero } from "./heroStore";
import { until, wait, type Story } from "./story";
import { outfitPrice, sameOutfit, type Outfit } from "./styles";

/** How the camera looks at him while he tries things on. */
export interface Shot {
  /** Measured from the shop. */
  eye: THREE.Vector3;
  lens: number;
  /** Height of the middle of the picture. */
  aim: number;
  /** So far to the left of the picture he stands, because the menu is on the right. */
  aside: number;
}

/**
 * A visit to a shop where he can try on what he buys: Shanto steps on the red signal,
 * puts things on in front of the counter, pays and walks out in them.
 */
export abstract class FittingVisit extends ShopVisit {
  protected abstract readonly shot: Shot;
  /** What helps him in front of the red signal, and in front of the shop. */
  protected abstract readonly help: { inside: string; outside: string };
  protected readonly clothes: HeroClothes;
  private readonly owner: Shopkeeper;
  private readonly shop: VerandaShop;
  private trying: Outfit = useHero.getState().wears;
  /** How far he has turned from the camera, and how far he wants to. */
  private angle = 0;
  private angleWanted = 0;

  constructor(
    game: Game,
    hero: Player,
    clothes: HeroClothes,
    owner: Shopkeeper,
    shop: VerandaShop,
    screen: Screen,
  ) {
    super(game, hero, screen, shop.place(VerandaShop.MARK));
    this.clothes = clothes;
    this.owner = owner;
    this.shop = shop;
  }

  hint(at: THREE.Vector3): string | null {
    const p = this.tmp.copy(at).sub(this.shop.root.position);
    if (Math.abs(p.x) < 3.1 && p.z < 0) return this.help.inside;
    return Math.hypot(p.x, p.z) < 5 ? this.help.outside : null;
  }

  protected *visit(): Story {
    const { hero, game, screen } = this;
    this.holdsHero = true;
    this.choice = null;
    screen.set({ part: "busy", shop: this.name, hint: null });
    this.marker.visible = false;
    this.trying = useHero.getState().wears;
    const at = this.shop.place(VerandaShop.FITTING);
    yield* this.walkTo(at);
    yield* wait(0.25);

    // he turns to the light of the door; the owner watches from behind the counter
    this.holdsCamera = true;
    this.shop.attention = 1;
    hero.root.position.copy(at);
    hero.stand(0, null, false);
    this.angle = this.angleWanted = 0;
    this.owner.serve(true);
    yield* wait(0.35);
    screen.set({ black: false, part: "menu" });

    for (;;) {
      yield* until(() => this.choice !== null);
      const choice = this.choice;
      this.choice = null;
      if (choice === "leave") break;
      yield* this.buy();
    }

    screen.set({ black: true, part: "busy" });
    yield* wait(0.5);
    void this.clothes.show(useHero.getState().wears);
    this.owner.serve(false);
    hero.root.rotation.y = 0; // towards the door
    hero.stand(0, null, false);
    this.holdsCamera = false;
    this.shop.attention = 0;
    game.setLens(50);
    game.cameraBehindHero();
    yield* wait(0.3);
    screen.set({ black: false, part: "walk", shop: null });
    this.marker.visible = true;
    this.holdsHero = false;
  }

  /** He pays, and turns round once to show what he has bought. */
  private *buy(): Story {
    const { owned, pay, wear, wears } = useHero.getState();
    if (sameOutfit(this.trying, wears)) return;
    if (!pay(outfitPrice(this.trying, owned))) return;
    wear(this.trying);
    this.screen.set({ part: "work" });
    const from = this.angle;
    const seconds = 2.6;
    for (let t = 0; t < seconds; t += yield) {
      const k = THREE.MathUtils.smootherstep(t / seconds, 0, 1);
      this.angle = this.angleWanted = from + (Math.PI * 2 - from) * k;
    }
    this.angle = this.angleWanted = 0;
    this.screen.set({ part: "menu" });
  }

  /** Puts something on him before he pays for it. */
  tryOn(outfit: Outfit): void {
    this.trying = outfit;
    void this.clothes.show(outfit);
  }

  turnCamera(by: number): void {
    this.angleWanted += by * 1.4;
  }

  finish(dt: number): void {
    const { hero, game, shot } = this;
    this.owner.finish(dt, hero.pose.worldPosition("Head"), game.camera.position);
    if (!this.holdsCamera) return;
    this.angle = THREE.MathUtils.damp(this.angle, this.angleWanted, 8, dt);
    const { camera } = game;
    game.setLens(shot.lens);
    camera.position.copy(this.shop.place(shot.eye));
    const to = hero.root.position;
    hero.root.rotation.y =
      Math.atan2(camera.position.x - to.x, camera.position.z - to.z) +
      0.12 +
      this.angle;
    camera.lookAt(this.tmp.set(to.x + shot.aside, shot.aim, to.z));
  }
}
