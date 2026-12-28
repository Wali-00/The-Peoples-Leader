import * as THREE from "three";
import type { Character } from "../../entities/Character";
import type { Side } from "../../entities/pose";
import type { Money } from "../../world/props/LetterAndMoney";
import { OPEN_SACK, type ReliefGround, RIM } from "../../world/props/ReliefGround";
import { BAG, RiceStream } from "../../world/props/riceBags";
import type { Point } from "../../world/valopur/plan";
import { axes, elbowOut } from "./body";
import { hold } from "./holding";

/** Where the driver stands while he pours, and the other two. */
export const POURS: Point = [OPEN_SACK[0], OPEN_SACK[1] - 0.68];
export const DEALER: Point = [60.3, -82.5];
export const KALU: Point = [61.5, -81.5];
/** The bag of the relief in his arms: so far ahead of him and so high, and how it tips over. */
const HELD = { ahead: 0.4, high: 1.12, tips: 0.72 };

/**
 * What goes on in front of the old house: the driver pours rice from a bag of the relief into a
 * new sack, and the dealer counts his money.
 */
export class Crime {
  readonly root = new THREE.Group();
  /** It goes on now. */
  on = false;
  private readonly bag: THREE.Mesh;
  private readonly stream = new RiceStream();
  private readonly money: Money;
  private time = 0;

  constructor(ground: ReliefGround, money: Money) {
    this.bag = new THREE.Mesh(ground.bag, ground.cloth.relief);
    this.bag.castShadow = this.bag.receiveShadow = true;
    this.money = money;
    this.root.add(this.bag, this.stream.mesh, money.root);
    this.root.userData.moves = true;
    this.show(false);
  }

  show(on: boolean): void {
    this.on = on;
    this.root.visible = this.bag.visible = this.stream.mesh.visible = on;
    if (on) this.money.show();
    else this.money.hide();
  }

  /** Where the rice runs out of the bag. */
  get pouring(): THREE.Vector3 {
    return this.stream.mesh.position;
  }

  /** The money in the hand of the dealer. */
  get cash(): THREE.Vector3 {
    return this.money.root.position;
  }

  /** After the animations. */
  finish(dt: number, driver: Character, dealer: Character): void {
    if (!this.on) return;
    this.time += dt;
    this.pour(dt, driver);
    this.count(dealer);
  }

  private pour(dt: number, who: Character): void {
    const { root, pose } = who;
    const { ahead, right } = axes(root.rotation.y);
    const { bag, stream } = this;
    who.root.updateMatrixWorld(true);
    const tips = HELD.tips + Math.sin(this.time * 1.3) * 0.05;
    const middle = root.position.clone().addScaledVector(ahead, HELD.ahead);
    middle.y += HELD.high + Math.sin(this.time * 1.3) * 0.012;
    // the open end looks away from him and down
    const along = ahead.clone().multiplyScalar(Math.cos(tips)).setY(-Math.sin(tips));
    const top = new THREE.Vector3().crossVectors(along, right).normalize();
    if (top.y < 0) top.negate();
    const turn = new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(along, top), along, top);
    bag.quaternion.setFromRotationMatrix(turn);
    bag.position.copy(middle).addScaledVector(along, -BAG.high / 2);
    const mouth = middle.clone().addScaledVector(along, BAG.high / 2 - 0.02);
    stream.fall(mouth, root.position.y + RIM + 0.04, dt);
    for (const side of ["Left", "Right"] as Side[]) {
      const out = right.clone().multiplyScalar(side === "Left" ? -1 : 1);
      const wrist = middle.clone().addScaledVector(out, BAG.wide / 2 - 0.015).addScaledVector(along, -0.1).addScaledVector(top, -0.075);
      pose.reach(side, wrist, out.clone().multiplyScalar(0.75).setY(-0.65).normalize(), 1);
      pose.aimHand(side, { fingers: along.clone().addScaledVector(out, -0.35).normalize(), palm: top.clone().addScaledVector(out, -0.55).normalize() }, 1);
      pose.curlFingers(side, 0.3, 1);
    }
    pose.lookAt(mouth, root.rotation.y, 0.8);
  }

  /** He holds the notes before his chest and moves them with his thumb. */
  private count(who: Character): void {
    const { root, pose } = who;
    const { ahead, right } = axes(root.rotation.y);
    who.root.updateMatrixWorld(true);
    const chest = pose.worldPosition("Spine2", new THREE.Vector3());
    const wrist = chest.clone().addScaledVector(ahead, 0.3).addScaledVector(right, 0.1);
    wrist.y -= 0.12 - Math.sin(this.time * 5) * 0.006;
    pose.reach("Right", wrist, elbowOut(who, "Right"), 1);
    const fingers = right.clone().multiplyScalar(-0.75).addScaledVector(ahead, 0.35).setY(0.35).normalize();
    pose.aimHand("Right", { fingers, palm: ahead.clone().multiplyScalar(-0.55).setY(0.75).normalize() }, 1);
    who.root.updateMatrixWorld(true);
    this.money.lie(hold(who, "Right", this.money.thick), false);
  }

  dispose(): void {
    this.money.dispose();
  }
}
