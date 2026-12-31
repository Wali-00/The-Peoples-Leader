import * as THREE from "three";
import type { Character } from "../../entities/Character";
import type { Side } from "../../entities/pose";
import { BIER, type Bier } from "../../world/props/Bier";
import type { Point } from "../../world/valopur/plan";
import { walk } from "../steer";
import { axes } from "./body";

/** Somebody who goes with the bier: metres to the right of its middle and ahead of it. */
export interface Mourner {
  who: Character;
  right: number;
  ahead: number;
}

/** The poles lie so high over the joint of a shoulder. */
const OVER = 0.085;
/** The bearers stand outside the poles: the pole lies between neck and shoulder. */
const ASIDE = BIER.half + 0.17;
const ENDS = BIER.long / 2 + 0.16;

/** The last way of a friend: four men have the bier on their shoulders, the others follow, and all go together. */
export class Procession {
  pace = 0;
  private readonly bier: Bier;
  private readonly ground: (x: number, z: number) => number;
  private readonly at = new THREE.Vector3();
  private turned = 0;
  private bearers: { who: Character; side: Side; front: boolean }[] = [];
  private all: Mourner[] = [];
  /** How high the poles are at the front and at the back. */
  private readonly high = { front: 0, back: 0 };

  constructor(bier: Bier, ground: (x: number, z: number) => number) {
    this.bier = bier;
    this.ground = ground;
  }

  /** Behind a black picture. bearers: front right, front left, back right, back left. */
  gather(bearers: Character[], others: Mourner[], at: Point, turned: number): void {
    this.at.set(at[0], 0, at[1]);
    this.turned = turned;
    this.bearers = bearers.map((who, i) => ({ who, side: i % 2 ? "Right" : "Left", front: i < 2 }));
    this.all = [
      ...this.bearers.map(({ who, side, front }) => ({ who, right: side === "Left" ? ASIDE : -ASIDE, ahead: front ? ENDS : -ENDS })),
      ...others,
    ];
    this.high.front = this.high.back = 0;
    this.all.forEach(({ who }, i) => {
      who.root.rotation.y = turned;
      who.going = this.pace;
      who.play("walk", 0);
      // the bearers keep step, the others do not
      who.setAnimationTime(i < 4 ? 0 : i * 0.31);
    });
    this.bier.root.visible = true;
    this.update(0);
  }

  leave(): void {
    this.all = [];
    this.bearers = [];
    this.bier.root.visible = false;
  }

  /** Before the animations. */
  update(dt: number): void {
    if (!this.all.length) return;
    const { at, pace, turned } = this;
    const { ahead, right } = axes(turned);
    at.addScaledVector(ahead, pace * dt);
    for (const { who, right: x, ahead: z } of this.all) {
      const { position } = who.root;
      position.copy(at).addScaledVector(right, x).addScaledVector(ahead, z);
      position.y = this.ground(position.x, position.z);
      who.root.rotation.y = turned;
      walk(who, pace, dt, true);
    }
  }

  /** After the animations: the bier lies on their shoulders, and a hand of each holds its pole. */
  finish(dt: number): void {
    if (!this.bearers.length) return;
    const { bier, high, at, turned } = this;
    const { ahead, right } = axes(turned);
    const joint = new THREE.Vector3();
    for (const end of ["front", "back"] as const) {
      const two = this.bearers.filter(({ front }) => front === (end === "front"));
      const now = Math.max(...two.map(({ who, side }) => who.pose.worldPosition(`${side}Arm`, joint).y)) + OVER;
      high[end] = high[end] ? THREE.MathUtils.damp(high[end], now, 9, dt) : now;
    }
    bier.root.rotation.set(-Math.atan2(high.front - high.back, ENDS * 2), turned, 0, "YXZ");
    bier.root.position.set(at.x, (high.front + high.back) / 2, at.z);
    bier.root.updateMatrixWorld(true);
    for (const { who, side, front } of this.bearers) {
      const out = right.clone().multiplyScalar(side === "Left" ? 1 : -1);
      const pole = new THREE.Vector3(side === "Left" ? -BIER.half : BIER.half, 0, (front ? ENDS : -ENDS) + 0.27);
      bier.root.localToWorld(pole);
      const wrist = pole.clone().addScaledVector(out, 0.035);
      wrist.y -= 0.085;
      who.pose.reach(side, wrist, out.clone().multiplyScalar(0.25).addScaledVector(ahead, 0.35).setY(-0.9).normalize(), 1);
      who.pose.aimHand(side, { fingers: out.clone().multiplyScalar(-0.35).addScaledVector(ahead, 0.2).setY(0.9), palm: out.clone().negate() }, 1);
      who.pose.curlFingers(side, 0.75, 1);
    }
  }
}
