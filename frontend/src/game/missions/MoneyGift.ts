import * as THREE from "three";
import type { Character } from "../../entities/Character";
import type { Money } from "../../world/props/LetterAndMoney";
import { type Story, wait } from "../story";
import { Action } from "./FilmScene";
import { axes } from "./body";
import { HandOver } from "./holding";

const UP = new THREE.Vector3(0, 1, 0);

/** Somebody gives money to somebody who stands in front of him. */
export class MoneyGift {
  private readonly money: Money;
  private readonly handOver: HandOver;
  private readonly offer = new Action();
  private readonly take = new Action();
  private given = false;

  constructor(money: Money) {
    this.money = money;
    this.handOver = new HandOver(money);
  }

  /** The money comes out of his pocket; the other one takes it after a moment. */
  *pass(before = 0.7): Story {
    this.stop();
    this.money.show();
    this.offer.on = true;
    yield* wait(before);
    this.take.on = true;
    yield* wait(0.75);
    this.given = true;
    yield* wait(0.6);
    this.offer.on = false;
    yield* wait(0.45);
    this.take.on = false;
    yield* wait(0.5);
  }

  /** It is in a pocket again. */
  stop(): void {
    this.offer.stop();
    this.take.stop();
    this.given = false;
    this.money.hide();
  }

  /** After the animations. */
  update(dt: number, giver: Character, taker: Character): void {
    const far = { offer: this.offer.update(dt), take: this.take.update(dt) };
    if (!this.money.root.visible) return;
    const { ahead } = axes(giver.root.rotation.y);
    const at = giver.root.position.clone().lerp(taker.root.position, 0.5);
    at.addScaledVector(ahead, -0.06).y += 1.05;
    this.handOver.update(giver, taker, { at, into: ahead, front: UP }, far, this.given);
  }
}
