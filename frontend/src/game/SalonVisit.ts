import * as THREE from "three";
import { AudioManager } from "../audio/AudioManager";
import type { Game } from "../engine/Game";
import type { HeroLook } from "../entities/HeroLook";
import type { Player } from "../entities/Player";
import { Salon } from "../world/salon/Salon";
import type { Barber } from "./Barber";
import { ShopVisit, type Screen } from "./ShopVisit";
import { useHero } from "./heroStore";
import { until, wait, type Story } from "./story";
import { priceOf, type Look } from "./styles";

/** Where he stands after getting up. */
const UP = new THREE.Vector3(-0.35, 0, -2.6);
/** The seat is this much higher than that of the bench he learned to sit on. */
const SEAT = 0.13;
const CUT_SECONDS = 5.2;
/** The camera may not go through the mirror. */
const MIRROR_X = -2.32;

/**
 * The visit to the barber: Shanto steps on the red signal, sits down, tries on
 * hair and beard, pays, and the barber cuts.
 */
export class SalonVisit extends ShopVisit {
  readonly name = "salon";
  private readonly look: HeroLook;
  private readonly barber: Barber;
  private trying: Look = useHero.getState().look;
  private seated = false;
  /** The camera goes round his head: angle from the mirror, and where it wants to be. */
  private angle = 0.35;
  private angleWanted = 0.35;
  private readonly head = new THREE.Vector3();
  private readonly eye = new THREE.Vector3();

  constructor(
    game: Game,
    hero: Player,
    look: HeroLook,
    barber: Barber,
    screen: Screen,
  ) {
    super(game, hero, screen, Salon.MARK);
    this.look = look;
    this.barber = barber;
  }

  hint(at: THREE.Vector3): string | null {
    if (Math.abs(at.x) < 2.6 && at.z < 0)
      return "লাল চিহ্নে গিয়ে দাঁড়াও, চুল-দাড়ি কাটা যাবে";
    return Math.hypot(at.x, at.z) < 7
      ? "সামনে সেলুন। দরজা দিয়ে ভেতরে ঢোকো"
      : null;
  }

  // ------------------------------------------------------------- the visit

  protected *visit(): Story {
    const { hero, game } = this;
    this.holdsHero = true;
    this.choice = null;
    this.screen.set({ part: "busy", shop: "salon", hint: null });
    this.marker.visible = false;
    this.trying = useHero.getState().look;

    // two steps to the chair
    yield* this.walkTo(
      new THREE.Vector3(-0.72, 0, Salon.CHAIR.z + 0.62),
    );
    yield* wait(0.25);

    // he sits; the barber stands behind him
    this.seated = true;
    this.holdsCamera = true;
    hero.root.position.copy(Salon.CHAIR);
    hero.root.position.x += 0.06; // back against the leather
    hero.root.position.y = SEAT;
    hero.root.rotation.y = -Math.PI / 2;
    hero.play("sit", 0);
    hero.setAnimationSpeed(0.5);
    this.barber.attend();
    this.angle = this.angleWanted = 0.35;
    yield* wait(0.35);
    this.screen.set({ black: false, part: "menu" });

    for (;;) {
      yield* until(() => this.choice !== null);
      const choice = this.choice;
      this.choice = null;
      if (choice === "leave") break;
      yield* this.cut();
    }

    // up again
    this.screen.set({ black: true, part: "busy" });
    yield* wait(0.5);
    void this.look.show(useHero.getState().look);
    this.barber.rest();
    this.seated = false;
    hero.root.position.copy(UP);
    hero.root.rotation.y = -0.14; // towards the door
    hero.stand(0, null, false);
    this.holdsCamera = false;
    game.setLens(50);
    game.cameraBehindHero();
    yield* wait(0.3);
    this.screen.set({ black: false, part: "walk", shop: null });
    this.marker.visible = true;
    this.holdsHero = false;
  }

  private *cut(): Story {
    const old = useHero.getState().look;
    const price = priceOf(old, this.trying);
    if (price === 0 || !useHero.getState().pay(price)) return;
    const chosen = this.trying;
    useHero.getState().setLook(chosen);
    this.screen.set({ part: "work", black: true });
    yield* wait(0.4);
    void this.look.show(old);
    this.barber.work(chosen.hair !== old.hair);
    yield* wait(0.25);
    this.screen.set({ black: false });
    AudioManager.get().playEffect("scissors.mp3", 0.8);
    yield* wait(CUT_SECONDS - 0.4);
    this.screen.set({ black: true });
    yield* wait(0.45);
    void this.look.show(chosen);
    this.barber.attend();
    this.angle = -0.9; // the camera comes round to show the result
    this.angleWanted = 0.3;
    yield* wait(0.3);
    this.screen.set({ black: false, part: "menu" });
  }

  // ------------------------------------------------------------- the menu

  /** Shows a style on his head before he pays for it. */
  tryOn(look: Look): void {
    this.trying = look;
    void this.look.show(look);
  }

  turnCamera(by: number): void {
    this.angleWanted = THREE.MathUtils.clamp(this.angleWanted + by, -2.3, 2.3);
  }

  // ------------------------------------------------------------- after everybody moved

  finish(dt: number): void {
    const { hero } = this;
    if (this.seated) {
      hero.root.updateMatrixWorld(true);
      hero.pose.lookAt(this.tmp.set(-4, 1.2, Salon.CHAIR.z), -Math.PI / 2, 0.9);
      hero.root.updateMatrixWorld(true);
      this.head.copy(hero.pose.worldPosition("Head"));
      this.head.y += 0.07;
    }
    this.barber.finish(dt, this.head, this.game.camera.position);
    if (this.holdsCamera) this.film(dt);
  }

  private film(dt: number): void {
    const { camera } = this.game;
    const working = this.screen.view.part === "work";
    this.angle = THREE.MathUtils.damp(this.angle, this.angleWanted, 5, dt);
    const a = working ? -0.75 : this.angle;
    const far = working ? 1.25 : 0.86 + 0.16 * Math.min(1, Math.abs(a));
    this.eye.set(
      Math.max(MIRROR_X, this.head.x - Math.cos(a) * far),
      this.head.y + (working ? 0.16 : 0.03),
      this.head.z + Math.sin(a) * far,
    );
    this.game.setLens(working ? 44 : 38);
    camera.position.copy(this.eye);
    camera.lookAt(this.tmp.copy(this.head).setY(this.head.y - 0.05));
  }

  override dispose(): void {
    super.dispose();
    this.look.dispose();
  }
}
