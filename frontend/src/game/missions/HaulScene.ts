import * as THREE from "three";
import { AudioManager } from "../../audio/AudioManager";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Player } from "../../entities/Player";
import { MissionMarker } from "../../world/MissionMarker";
import type { MudGround } from "../../world/props/MudGround";
import type { TinVan } from "../../world/props/TinVan";
import type { Point } from "../../world/valopur/plan";
import type { Land } from "../CycleDrive";
import { Hauling } from "../Hauling";
import { type Failure, type Screen, ShopVisit } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { useGuide } from "../guideStore";
import { explain } from "../learned";
import { useMissions } from "../missionStore";
import { walk } from "../steer";
import { type Story, until, wait } from "../story";
import { bangla } from "../styles";
import { FALLS } from "./roofWork";

/** Where the van stands before the shop, and after the way beside the school. */
export const BEFORE: [x: number, z: number, turned: number] = [34, 10.2, -Math.PI / 2];
export const AFTER: [x: number, z: number, turned: number] = [-12.6, -58.6, -0.25];
/** Here he stops: before the class room without a roof. */
const GOAL: Point = [-12.6, -54.6];
const GOAL_NAME = "স্কুলের টিনের ঘর";
/** So near, and not quicker, before he can get off. */
const STOPS = { near: 3.4, pace: 1.6 };
/** The signal there is so much bigger than others. */
const BIG = 2.4;
/** He stands beside the van then, and looks at the school. */
const AFOOT: [x: number, z: number, turned: number] = [-15.6, -54.2, -Math.PI / 2];
/** Seconds after a sheet has fallen until they put it back. */
const LIES = 1.7;
/** Kalu goes behind the van and holds the ends of the sheets, as the van sees it. */
const BEHIND = { z: -3.42, hands: { x: 0.3, high: 1.02, z: -2.98 } };

const FALLEN: Failure = {
  title: "সব টিন পড়ে গেল",
  text: "কাদার পাশ কাটিয়ে যাও, মোড়ে আস্তে ঘোরো। তাড়াহুড়ার দরকার নেই।",
};

/** Mission ঝ, fourth step: Shanto drives a van full of tin over muddy lanes from the bazaar to the school. */
export class HaulScene extends ShopVisit {
  readonly name = "haul";
  override readonly ridesIn = true;
  private readonly folk: Townsfolk;
  private readonly van: TinVan;
  private readonly helper: Character;
  private readonly hauling: Hauling;
  private readonly goal: MissionMarker;
  private readonly alight: () => void;
  private readonly letter: string;
  /** Seconds of this frame. */
  private dt = 0;
  private helped = false;
  private fallen = 0;
  private note: { text: string; left: number } | null = null;
  private retry = false;
  private drives = false;

  /** helper = Kalu, who comes along if he owes it to Shanto; alight = he gets off his bicycle. */
  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    mark: THREE.Vector3,
    letter: string,
    folk: Townsfolk,
    van: TinVan,
    mud: MudGround,
    land: Land,
    helper: Character,
    alight: () => void,
  ) {
    super(game, hero, screen, mark, letter);
    this.folk = folk;
    this.letter = letter;
    this.van = van;
    this.helper = helper;
    this.alight = alight;
    this.stage.room = 0;
    this.goal = new MissionMarker(new THREE.Vector3(GOAL[0], game.groundAt(...GOAL), GOAL[1]), "এখানে থামাও");
    this.goal.visible = false;
    this.goal.root.scale.setScalar(BIG);
    this.goal.high = 0.55;
    game.scene.add(this.goal.root);
    this.hauling = new Hauling(van, hero, game.world, land, mud, (at, radius) => folk.pushOut(at, radius));
  }

  hint(at: THREE.Vector3): string | null {
    const near = this.tmp.subVectors(at, this.marker.root.position).length() < 9;
    return near && this.marker.shown ? "ভ্যানে উঠতে লাল চিহ্নের কাছে যাও" : null;
  }

  override answer(): void {
    if (this.screen.view.failed) this.retry = true;
  }

  // ---- the story ----

  protected *visit(): Story {
    const { screen, hero, van, game } = this;
    this.holdsHero = true;
    screen.set({ part: "busy", shop: this.name, hint: null, black: true });
    if (!hero.lying) hero.stand(0, null, false); // else he sits on his bicycle
    yield* wait(0.45);
    this.alight();
    hero.compose();
    for (;;) {
      this.begin();
      yield* wait(0.35);
      screen.set({ part: "walk", shop: null, black: false });
      if (yield* this.drive()) break;
      yield* this.fail();
    }
    screen.set({ part: "busy", black: true, hint: null, load: null });
    yield* wait(0.55);
    this.getsOff();
    const [x, z, turned] = AFOOT;
    hero.root.position.set(x, hero.ground(x, z), z);
    hero.root.rotation.set(0, turned, 0, "XYZ");
    game.cameraBehindHero();
    const [vx, vz, way] = AFTER;
    van.stand(vx, hero.ground(vx, vz), vz, way);
    const { roof, build, advance } = useMissions.getState();
    if (roof) build({ ...roof, fallen: this.fallen });
    advance();
    yield* wait(0.2);
    this.holdsHero = false;
    screen.set({ part: "walk", shop: null, black: false });
  }

  /** The van stands before the shop, and he sits on it. */
  private begin(): void {
    const { van, hero, hauling, folk, helper, game } = this;
    const [x, z, turned] = BEFORE;
    this.helped = useMissions.getState().kalu === "first";
    this.fallen = 0;
    this.note = null;
    van.pickUp();
    van.loaded = true;
    van.solid = false;
    van.stand(x, hero.ground(x, z), z, turned);
    hero.rest("sit", 0);
    hero.root.position.copy(van.root.position);
    hero.root.rotation.y = turned;
    hauling.begin(this.helped);
    if (this.helped) {
      folk.call(helper);
      folk.keep(helper, true);
      folk.act(helper, true);
      this.pushes(0);
    }
    game.cameraBehindHero();
    game.cameraRig.pitch = 0.3;
    this.looksAt = van.root.position.clone();
    this.drives = this.drivesBy = true;
    this.goal.visible = true;
    useGuide.getState().lead({ name: GOAL_NAME, icon: this.letter, at: GOAL });
    if (this.helped) this.note = { text: "কালু পেছন থেকে টিন ধরে আছে, টিন কম নড়বে", left: 5 };
  }

  /** True = he has arrived; false = too much has fallen. */
  private *drive(): Generator<void, boolean, number> {
    const { hauling, game, screen, goal, van } = this;
    for (;;) {
      const dt = yield;
      const headed = van.root.rotation.y;
      const { x, z } = van.root.position;
      const far = Math.hypot(goal.root.position.x - x, goal.root.position.z - z);
      const there = far < STOPS.near;
      hauling.update(dt, game.input, there);
      hauling.camera(dt, game.cameraRig, game.input, headed);
      if (this.note && (this.note.left -= dt) <= 0) this.note = null;
      const fast = hauling.loose > 0.35 ? "আস্তে চালাও, টিন নড়ছে!" : null;
      const keys = explain("haul", "W চেপে প্যাডেল মারো, A আর D চেপে ঘোরাও, S চেপে থামো");
      const slow = far < 9 && !there && hauling.speed > 3 ? "W ছেড়ে দাও, এখানে থামতে হবে" : null;
      this.show(this.note?.text ?? fast ?? slow ?? keys);
      if (there && Math.abs(hauling.speed) < STOPS.pace) return true;
      if (hauling.loose < 1) continue;
      this.fallen++;
      van.drop(hauling.side);
      AudioManager.get().playEffect("tinfall.mp3", 0.8);
      this.show("একটা টিন পড়ে গেল!");
      for (let t = 0; t < LIES; t += yield) this.brakes();
      if (this.fallen >= FALLS) return false;
      screen.set({ black: true });
      for (let t = 0; t < 0.45; t += yield) this.brakes();
      van.pickUp();
      hauling.halt();
      this.note = { text: `টিন আবার তোলা হলো। আর ${bangla(FALLS - this.fallen)} বার পড়লে সব নষ্ট`, left: 5 };
      yield* wait(0.25);
      screen.set({ black: false });
    }
  }

  /** The van rolls to a stop. */
  private brakes(): void {
    this.hauling.update(this.dt, this.game.input, true);
  }

  private show(hint: string | null): void {
    const { screen, hauling, fallen } = this;
    const loose = Math.round(hauling.loose * 10);
    const old = screen.view.load;
    if (!old || old.loose !== loose || old.fallen !== fallen) screen.set({ load: { loose, fallen } });
    screen.set({ hint });
  }

  private *fail(): Story {
    const { screen } = this;
    this.retry = false;
    screen.set({ part: "menu", shop: this.name, hint: null, load: null, failed: FALLEN });
    yield* until(() => this.retry);
    screen.set({ part: "busy", failed: null, black: true });
    yield* wait(0.5);
  }

  /** Behind the black picture he gets off. */
  private getsOff(): void {
    const { hero, van, folk, helper } = this;
    this.drives = this.drivesBy = false;
    this.looksAt = null;
    this.goal.visible = false;
    AudioManager.get().playNearby("van.mp3", 0);
    van.pickUp();
    van.sway(0, 0, 0);
    van.loaded = false;
    van.solid = true;
    hero.wake();
    hero.compose();
    hero.play("idle", 0);
    if (!this.helped) return;
    folk.keep(helper, false);
    folk.act(helper, false);
    folk.bringHome(helper);
  }

  // ---- every frame ----

  override update(dt: number, free: boolean): boolean {
    this.dt = dt;
    const runs = super.update(dt, free);
    this.goal.update(dt);
    if (!runs || !this.drives) return runs;
    this.van.update(dt);
    if (this.helped) this.pushes(dt);
    this.looksAt?.set(0, 1.15, -0.3).applyMatrix4(this.van.root.matrixWorld);
    return runs;
  }

  /** Kalu goes behind the van, as quick as it drives. */
  private pushes(dt: number): void {
    const { helper, van, hauling, hero } = this;
    const at = van.root.localToWorld(this.tmp.set(0, 0, BEHIND.z));
    helper.root.position.set(at.x, hero.ground(at.x, at.z), at.z);
    helper.root.rotation.y = van.root.rotation.y;
    walk(helper, Math.max(0, hauling.speed), dt, true);
  }

  turnCamera(): void {
    // he looks round with the mouse
  }

  finish(): void {
    if (!this.running || !this.drives) return;
    this.hauling.finish();
    if (!this.helped) return;
    const { helper, van } = this;
    const { x, high, z } = BEHIND.hands;
    helper.root.updateMatrixWorld(true);
    for (const [side, way] of [["Left", 1], ["Right", -1]] as const) {
      const wrist = van.root.localToWorld(new THREE.Vector3(x * way, high, z));
      const out = new THREE.Vector3(way * 0.7, -0.7, -0.2).applyQuaternion(van.root.quaternion);
      helper.pose.reach(side, wrist, out, 1);
      helper.pose.curlFingers(side, 0.4);
    }
  }

  override dispose(): void {
    super.dispose();
    this.goal.dispose();
  }
}
