import * as THREE from "three";
import type { Game } from "../engine/Game";
import { Character } from "../entities/Character";
import { DECK } from "../world/valopur/Boats";
import type { ValopurWorld } from "../world/valopur/ValopurWorld";

/** The pole goes down close beside the boat; there his hands hold it. */
const GRIP = new THREE.Vector3(0.6, DECK.y + 1.16, DECK.z + 0.22);
/** He stands sideways, with the pole right in front of him. */
const TURN = Math.atan2(GRIP.x - DECK.x, GRIP.z - DECK.z);
const LONG = 4.4;
/** The grip is this far above the middle of the pole. */
const ABOVE = 0.75;
/** Seconds for one push with the pole. */
const PUSH = 4.2;

/** The boatman of the ferry: he stands at the end and pushes it along with a pole. */
export class Boatman {
  readonly body = new Character({ model: "extras/majhi", height: 1.66 });
  private readonly pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.02, 0.026, LONG, 8),
    new THREE.MeshStandardMaterial({ color: "#a98a4c", roughness: 0.6 }),
  );
  private readonly boat: THREE.Object3D;
  private time = 0;

  private constructor(world: ValopurWorld) {
    this.boat = world.boats.ferry;
    this.pole.castShadow = true;
    this.boat.add(this.pole);
  }

  static async board(game: Game, world: ValopurWorld): Promise<Boatman> {
    const man = new Boatman(world);
    const { body } = man;
    await game.addCharacter(body, ["idle"]);
    body.ground = () => 0;
    body.level = () => 0;
    body.play("idle", 0);
    man.update(0);
    return man;
  }

  update(dt: number): void {
    this.time += dt;
    this.boat.updateMatrixWorld(true);
    // the pole goes down upright, and he leans on it to push the boat forward
    const push = 0.5 - 0.5 * Math.cos((this.time / PUSH) * Math.PI * 2);
    const { root } = this.body;
    this.boat.localToWorld(root.position.copy(DECK));
    root.rotation.set(0.03 + push * 0.1, this.boat.rotation.y + TURN, 0, "YXZ");
    this.pole.rotation.x = 0.06 + push * 0.4;
    this.pole.position.copy(GRIP).addScaledVector(this.along(), -ABOVE);
    this.pole.position.z += push * 0.1;
  }

  /** From the lower to the upper end, as the boat sees it. */
  private along(): THREE.Vector3 {
    return new THREE.Vector3(0, 1, 0).applyEuler(this.pole.rotation);
  }

  /** After the animation: both hands hold the pole. */
  finish(): void {
    if (this.body.resting) return;
    const { root, pose } = this.body;
    root.updateMatrixWorld(true);
    this.pole.updateWorldMatrix(true, false);
    const ahead = new THREE.Vector3(Math.sin(root.rotation.y), 0, Math.cos(root.rotation.y));
    const left = new THREE.Vector3(ahead.z, 0, -ahead.x);
    for (const [side, high, out] of [
      ["Left", ABOVE + 0.2, 1],
      ["Right", ABOVE - 0.16, -1],
    ] as const) {
      // the palm lies on the pole from outside, the fingers go round it
      const palm = left.clone().multiplyScalar(-out);
      const fingers = ahead.clone().addScaledVector(left, -out * 0.25).normalize();
      const wrist = this.pole
        .localToWorld(new THREE.Vector3(0, high, 0))
        .addScaledVector(fingers, -0.085)
        .addScaledVector(palm, -0.035);
      const elbow = left.clone().multiplyScalar(out * 0.8).setY(-0.75);
      pose.reach(side, wrist, elbow, 1);
      pose.aimHand(side, { fingers, palm }, 1);
      pose.curlFingers(side, 0.8);
    }
  }
}
