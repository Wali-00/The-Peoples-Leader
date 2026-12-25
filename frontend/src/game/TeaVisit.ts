import * as THREE from "three";
import type { Game } from "../engine/Game";
import type { Player } from "../entities/Player";
import { TEA_X } from "../world/valopur/structures";
import { ShopVisit, type Screen } from "./ShopVisit";
import { FOODS, type FoodId, makeFood } from "./foods";
import { useHero } from "./heroStore";
import { until, wait, type Story } from "./story";

const MARK = new THREE.Vector3(TEA_X + 0.3, 0, 3.75);
/** The bench in front of the counter; he looks at the road. */
const SEAT = new THREE.Vector3(TEA_X + 0.3, 0.05, 1.54);
const UP = new THREE.Vector3(TEA_X + 0.3, 0, 3.1);
/** Three times to the mouth and back. */
const BITE = 1.7;
const BITES = 3;

/**
 * The visit to the tea stall: Shanto steps on the red signal, sits down on the bench,
 * chooses something to eat or drink, pays, and has it.
 */
export class TeaVisit extends ShopVisit {
  readonly name = "tea";
  private wanted: FoodId = "tea";
  private readonly foods = new Map<FoodId, THREE.Object3D>();
  private seated = false;
  /** Seconds since he got his food, or null. */
  private eating: number | null = null;
  private angle = 0.5;
  private angleWanted = 0.5;
  private readonly mouth = new THREE.Vector3();
  private readonly wrist = new THREE.Vector3();

  constructor(game: Game, hero: Player, screen: Screen) {
    super(game, hero, screen, MARK);
    for (const { id } of FOODS) {
      const food = makeFood(id);
      food.visible = false;
      game.scene.add(food);
      this.foods.set(id, food);
    }
  }

  hint(at: THREE.Vector3): string | null {
    return Math.hypot(at.x - MARK.x, at.z - MARK.z) < 5
      ? "মায়ের দোয়া চা ঘর। লাল চিহ্নে দাঁড়ালে চা-নাস্তা খাওয়া যাবে"
      : null;
  }

  protected *visit(): Story {
    const { hero, game, screen } = this;
    this.holdsHero = true;
    this.choice = null;
    screen.set({ part: "busy", shop: "tea", hint: null });
    this.marker.visible = false;
    yield* this.walkTo(UP);
    yield* wait(0.3);
    this.seated = this.holdsCamera = true;
    hero.root.position.copy(SEAT);
    hero.root.rotation.y = 0;
    hero.play("sit", 0);
    hero.setAnimationSpeed(0.6);
    this.angle = this.angleWanted = 0.5;
    yield* wait(0.35);
    screen.set({ black: false, part: "menu" });

    for (;;) {
      yield* until(() => this.choice !== null);
      const choice = this.choice;
      this.choice = null;
      if (choice === "leave") break;
      yield* this.eat();
    }

    screen.set({ black: true, part: "busy" });
    yield* wait(0.5);
    this.seated = this.holdsCamera = false;
    hero.root.position.copy(UP);
    hero.stand(0, null, false);
    game.setLens(50);
    game.cameraBehindHero();
    yield* wait(0.3);
    screen.set({ black: false, part: "walk", shop: null });
    this.marker.visible = true;
    this.holdsHero = false;
  }

  private *eat(): Story {
    const { price } = FOODS.find(({ id }) => id === this.wanted)!;
    if (!useHero.getState().pay(price)) return;
    this.screen.set({ part: "work" });
    const food = this.foods.get(this.wanted)!;
    food.scale.setScalar(1);
    this.eating = 0;
    for (let t = 0; t < BITE * BITES + 0.5; t += yield) {
      this.eating = t;
      // tea stays in its glass; everything else gets smaller
      if (this.wanted !== "tea" && this.wanted !== "muri")
        food.scale.setScalar(1 - 0.24 * Math.min(BITES, Math.floor(t / BITE + 0.5)));
    }
    this.eating = null;
    food.visible = false;
    this.screen.set({ part: "menu" });
  }

  /** What he points at in the menu. */
  order(id: FoodId): void {
    this.wanted = id;
    this.pay();
  }

  turnCamera(by: number): void {
    this.angleWanted = THREE.MathUtils.clamp(this.angleWanted - by, -0.9, 1.1);
  }

  finish(dt: number): void {
    if (!this.seated) return;
    const { hero, game } = this;
    hero.root.updateMatrixWorld(true);
    if (this.eating !== null) this.hold(this.eating);
    this.angle = THREE.MathUtils.damp(this.angle, this.angleWanted, 5, dt);
    const { camera } = game;
    game.setLens(40);
    const far = 2.1;
    camera.position.set(
      SEAT.x + Math.sin(this.angle) * far,
      1.28,
      SEAT.z + Math.cos(this.angle) * far,
    );
    // he sits left of the middle, because the menu is on the right
    camera.lookAt(
      this.tmp.set(
        SEAT.x + Math.cos(this.angle) * 0.3,
        0.9,
        SEAT.z - Math.sin(this.angle) * 0.3,
      ),
    );
  }

  /** The right hand brings the food to the mouth and rests on the knee between two bites. */
  private hold(t: number): void {
    const { pose, root } = this.hero;
    const wave = 0.5 - 0.5 * Math.cos((t / BITE) * Math.PI * 2);
    const up = THREE.MathUtils.smoothstep(wave, 0.15, 0.85);
    const on = Math.min(1, t / 0.4);
    pose.worldPosition("Head", this.mouth);
    this.mouth.x -= 0.13;
    this.mouth.y -= 0.045;
    this.mouth.z += 0.19;
    this.wrist
      .set(root.position.x - 0.2, root.position.y + 0.72, root.position.z + 0.32)
      .lerp(this.mouth, up);
    const elbow = new THREE.Vector3(-0.75, -0.6, 0.1).normalize();
    pose.reach("Right", this.wrist, elbow, on);
    const fingers = new THREE.Vector3(0.8, 0.4, -0.2).normalize();
    const palm = new THREE.Vector3(0.25, 0.1, -0.9).normalize();
    pose.aimHand("Right", { fingers, palm }, on);
    pose.curlFingers("Right", 0.45, on);
    root.updateMatrixWorld(true);
    const food = this.foods.get(this.wanted)!;
    food.visible = true;
    const axes = pose.handAxes("Right");
    food.position
      .copy(pose.worldPosition("RightHand", this.tmp))
      .addScaledVector(axes.fingers, 0.085)
      .addScaledVector(axes.palm, 0.045);
    food.position.y -= 0.02;
    // the glass tips towards the mouth
    food.rotation.x = -0.75 * up * (this.wanted === "tea" ? 1 : 0.3);
  }

  override dispose(): void {
    super.dispose();
    for (const food of this.foods.values())
      food.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        m.geometry.dispose();
        (m.material as THREE.Material).dispose();
      });
  }
}
