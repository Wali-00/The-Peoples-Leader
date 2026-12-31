import * as THREE from "three";
import type { Character } from "../../entities/Character";
import type { Point } from "../../world/valopur/plan";
import { FENCE } from "../../world/props/Grave";
import { type Story, until, wait } from "../story";
import { useHero } from "../heroStore";
import { type Villager, WEST } from "../villagers";
import { Action } from "./FilmScene";
import { RajuPart } from "./RajuPart";
import { axes, eyesOf } from "./body";
import { GRAVE, LAST_WAY } from "./end";
import { SAYS } from "./endLines";

/** Men of the village who follow the bier: where they usually are, and their places in the procession. */
const FOLLOW: [who: Villager, near: Point, right: number, ahead: number][] = [
  ["imam_chacha", [2.6, 13.4], -0.42, -2.35],
  ["matbor", [-61.6, 51.8], 0.45, -2.6],
  ["sohel", [-17.9, -9.1], -0.5, -3.5],
  ["rakib", [8.3, -0.55], 0.48, -3.75],
  ["dokandar", [110.4, 26.4], -0.4, -4.75],
  ["rickshawala", [-62.8, 52.3], 0.52, -4.95],
];
const SLOW = 0.85;

/** The last film, fourth part: the village takes Raju to his grave. Later Shanto sits there alone. */
export abstract class MournPart extends RajuPart {
  private readonly comforts = new Action();
  private followers: Character[] = [];

  /** Shanto himself carries his friend. */
  protected *janaza(): Story {
    const { hero, crew, people, film, screen, folk, lastWay } = this;
    const { kalu, rahim, majhi, teacher } = people;
    yield* this.pass("পরদিন, রাজুর শেষ যাত্রা", async () => {
      this.hour("day");
      crew.show();
      folk.clear(this.on([LAST_WAY[0] - 9, LAST_WAY[1]]), 28, true);
      const bearers = [hero, kalu, rahim, majhi];
      this.fresh(...bearers, teacher);
      this.followers = FOLLOW.map(([who, [x, z]]) => folk.find(who, new THREE.Vector3(x, 0, z)));
      for (const body of this.followers) {
        folk.call(body);
        folk.act(body, true);
      }
      for (const who of [kalu, rahim, majhi, teacher]) folk.call(who);
      for (const who of [...bearers, teacher]) this.lies(who);
      const others = FOLLOW.map(([, , right, ahead], i) => ({ who: this.followers[i], right, ahead }));
      lastWay.pace = SLOW;
      lastWay.gather(bearers, [{ who: teacher, right: 0.95, ahead: -1.9 }, ...others], LAST_WAY, WEST);
      await this.things.clothes.show({ ...useHero.getState().wears, top: "white" });
    });
    this.feel("sad", hero, kalu, rahim, majhi, teacher);
    const [x, z] = LAST_WAY;
    film.shoot([x - 9.5, 1.55, z + 1.9], [x - 8.7, 1.5, z + 1.8], [x - 1.6, 1.25, z], 38, 7);
    yield* wait(0.3);
    screen.set({ black: false });
    yield* wait(3.6);
    // the face of Shanto under the pole
    yield* this.beside(hero, 3.4);
    yield* this.beside(kalu, 2.4);
    // they go away along the lane
    const now = hero.root.position;
    film.shoot([now.x + 6.4, 1.9, z + 1.5], [now.x + 7.2, 3.3, z + 1.7], [now.x - 2.6, 1.1, z], 42, 6);
    yield* wait(4.2);
    yield* this.black(0.8);
    lastWay.leave();
    for (const body of this.followers) {
      folk.act(body, false);
      body.play("idle", 0);
      folk.bringHome(body);
    }
    this.fresh(hero, kalu, rahim, majhi, teacher);
    this.sweep();
  }

  /** The camera goes along with somebody who carries the bier, and sees his face. */
  private *beside(who: Character, seconds: number): Story {
    const { film } = this;
    const eyes = eyesOf(who);
    const side = who === this.hero ? -1 : 1;
    film.shoot([eyes.x - 1.45, eyes.y, eyes.z + side * 0.72], [eyes.x - 1.35, eyes.y, eyes.z + side * 0.66], [eyes.x, eyes.y - 0.07, eyes.z], 34, seconds);
    film.goAlong(who);
    yield* wait(seconds);
  }

  /** Two weeks later they have found nothing of Kalu but his gamcha. */
  protected *grave(): Story {
    const { hero, people, film, screen, things, folk, crew, comforts } = this;
    const { teacher } = people;
    const [x, z] = GRAVE;
    yield* this.pass("নদীতে শুধু কালুর গামছাটা পাওয়া গেল", () => {
      this.hour("evening");
      crew.show();
      folk.clear(this.on(GRAVE), 16, true);
      this.fresh(hero, teacher);
      things.grave.root.position.copy(this.on(GRAVE));
      things.grave.root.visible = things.grave.gamcha.visible = true;
      this.put(hero, [x + FENCE.x + 0.62, z + 0.3], WEST);
      hero.play("crouch", 0);
      this.lies(hero);
      this.put(teacher, [x + 7, z + 2.0], WEST);
      comforts.stop();
    });
    const cloth = things.grave.root.position.clone().add({ x: FENCE.x + 0.03, y: 0.62, z: 0.3 });
    let holds = 1;
    let rises = 0;
    this.feel("sad", hero, teacher);
    this.look(hero, cloth.clone().add({ x: -0.5, y: -0.3, z: -0.1 }));
    this.gesture = (dt) => {
      this.rests(cloth, holds);
      hero.pose.bow(0.1 * holds);
      this.comfort(comforts.update(dt, 3));
      if (rises) holds = Math.max(0, holds - dt * 2);
    };
    film.shoot([x - 3.6, 1.5, z + 3.9], [x - 3.1, 1.45, z + 3.4], [x + 0.6, 0.55, z], 40, 7);
    yield* wait(0.3);
    screen.set({ black: false });
    yield* wait(3.0);
    // his hand is on the gamcha
    film.shoot([cloth.x - 0.95, cloth.y + 0.5, cloth.z + 0.85], [cloth.x - 0.8, cloth.y + 0.45, cloth.z + 0.75], [cloth.x + 0.1, cloth.y - 0.02, cloth.z], 36, 4);
    this.send(teacher, [x + FENCE.x + 1.03, z + 0.16], 1.35);
    yield* wait(2.4);
    film.shoot([x - 1.5, 1.45, z + 2.3], [x - 1.35, 1.42, z + 2.15], [x + 1.6, 0.98, z + 0.2], 38, 6);
    yield* until(() => !this.walks(teacher));
    this.face(teacher, hero);
    teacher.root.rotation.y = WEST;
    comforts.on = true;
    yield* wait(0.9);
    const eyes = eyesOf(hero);
    film.shoot([eyes.x - 1.15, eyes.y + 0.05, eyes.z + 0.7], [eyes.x - 1.05, eyes.y + 0.05, eyes.z + 0.64], [eyes.x, eyes.y - 0.05, eyes.z], 34, 6);
    this.lightFace(hero, 1.1);
    yield* wait(0.3);
    yield* film.say(hero, SAYS.alone);
    const old = eyesOf(teacher);
    film.shoot([old.x - 1.25, old.y - 0.3, old.z + 0.75], [old.x - 1.15, old.y - 0.28, old.z + 0.68], [old.x, old.y - 0.08, old.z], 34, 5);
    this.lightFace(teacher, 1.8);
    yield* wait(0.3);
    yield* film.say(teacher, SAYS.winning);
    // he looks up, and he will not give up
    film.shoot([eyes.x - 1.0, eyes.y - 0.06, eyes.z + 0.5], [eyes.x - 0.85, eyes.y - 0.06, eyes.z + 0.42], [eyes.x, eyes.y - 0.02, eyes.z], 32, 4);
    this.lightFace(hero, 1.1);
    yield* wait(0.5);
    this.look(hero, new THREE.Vector3(x - 8, 2.0, z + 1.5));
    this.feel("angry", hero);
    yield* wait(1.9);
    comforts.on = false;
    rises = 1;
    this.dark();
    this.stands(hero);
    hero.play("idle", 0.5);
    film.shoot([x - 4.4, 1.7, z + 4.6], [x - 5.2, 2.6, z + 5.4], [x + 0.9, 0.95, z], 42, 6);
    yield* wait(3.2);
    yield* this.black(0.8);
    this.sweep();
  }

  /** His right hand rests on the gamcha. */
  private rests(at: THREE.Vector3, weight: number): void {
    if (weight < 0.02) return;
    const { pose, root } = this.hero;
    const { ahead, right } = axes(root.rotation.y);
    const wrist = at.clone().addScaledVector(ahead, -0.055);
    wrist.y += 0.08;
    pose.reach("Right", wrist, right.clone().multiplyScalar(0.7).setY(-0.7).normalize(), weight);
    pose.aimHand("Right", { fingers: ahead.clone().setY(-0.3), palm: new THREE.Vector3(0, -1, 0) }, weight);
    pose.curlFingers("Right", 0.4, weight);
  }

  /** The old teacher stands behind him, and lays a hand on his shoulder. */
  private comfort(weight: number): void {
    if (weight < 0.02) return;
    const { teacher } = this.people;
    teacher.pose.bow(0.4 * weight);
    teacher.root.updateMatrixWorld(true);
    const { ahead, right } = axes(WEST);
    const wrist = this.hero.pose.worldPosition("LeftArm", new THREE.Vector3()).addScaledVector(ahead, -0.08);
    wrist.y += 0.085;
    teacher.pose.reach("Left", wrist, right.clone().multiplyScalar(-0.6).setY(-0.8).normalize(), weight);
    teacher.pose.aimHand("Left", { fingers: ahead.clone().setY(-0.15), palm: new THREE.Vector3(0, -1, 0) }, weight);
    teacher.pose.curlFingers("Left", 0.22, weight);
  }
}
