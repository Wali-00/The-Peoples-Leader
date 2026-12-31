import * as THREE from "three";
import { SONG } from "../../audio/Song";
import type { Hurt, Wound } from "../../world/props/Blood";
import type { Point } from "../../world/valopur/plan";
import { type Story, until, untilOr, wait } from "../story";
import { EAST, WEST } from "../villagers";
import { Action } from "./FilmScene";
import { SearchPart } from "./SearchPart";
import { axes, eyesOf } from "./body";
import { FIELD, HOME, RUNS } from "./end";
import { SAYS } from "./endLines";
import { telephone } from "./gestures";
import { aimPistol } from "./seize";

const MOON = 1.5;
/** Out of the dark on both sides of the lane. */
const LURK: { from: Point; to: Point }[] = [
  { from: [-69.6, -50.6], to: [-70.9, -52.5] },
  { from: [-69.2, -55.4], to: [-70.9, -53.5] },
  { from: [-67, -55.8], to: [-69.3, -54.8] },
];
/** The one with the pistol stands so far before him. */
const APART = 2.3;
const CHEST: Hurt = { bone: "Spine2", ahead: 0.12, up: 0.05, right: -0.05, stain: 0.15, runs: 1.9 };

/** The last film, third part: Raju learns it, but he does not get to Shanto. */
export abstract class RajuPart extends SearchPart {
  private readonly calls = new Action();
  private readonly aims = new Action();

  protected *raju(): Story {
    const { crew, film, screen, things } = this;
    const { raju, men } = crew;
    const { phone } = things;
    yield* this.pass("সেই রাতে, রাজুর বাড়ি", () => {
      this.hour("night");
      crew.show(raju, ...men);
      crew.masked = true;
      this.folk.clear(this.on([HOME[0], HOME[1]]), 14, true);
      this.fresh(raju, ...men);
      this.put(raju, [HOME[0], HOME[1]], HOME[2]);
      men.forEach((man, i) => this.put(man, LURK[i].from, WEST));
      phone.root.visible = true;
      this.calls.on = true;
      this.calls.far = 1;
    });
    this.still(raju);
    this.feel("calm", raju);
    this.gesture = (dt) => telephone(raju, phone.root, this.calls.update(dt, 4));
    const eyes = eyesOf(raju);
    film.shoot([eyes.x + 1.9, 1.7, eyes.z + 3.6], [eyes.x + 1.6, 1.68, eyes.z + 3.1], [eyes.x, eyes.y - 0.3, eyes.z], 36, 4, MOON);
    this.lightFace(raju, 2.4, "#e8dcc4");
    yield* wait(0.3);
    screen.set({ black: false });
    yield* wait(0.7);
    film.speak(null, SAYS.secret);
    yield* wait(1.1);
    this.feel("surprised", raju);
    film.shoot([eyes.x + 0.75, eyes.y + 0.03, eyes.z + 1.0], [eyes.x + 0.68, eyes.y + 0.03, eyes.z + 0.9], [eyes.x, eyes.y - 0.05, eyes.z], 33, 6, MOON);
    yield* wait(SAYS.secret.length - 0.6);
    film.silence();
    this.calls.on = false;
    this.feel("worried", raju);
    yield* wait(0.45);
    phone.root.visible = false;
    this.gesture = null;
    yield* film.say(raju, SAYS.warn);
    yield* this.caught();
    yield* this.field();
  }

  /** He runs, and three men wait for him in the dark. */
  private *caught(): Story {
    const { crew, film, grip } = this;
    const { raju, men } = crew;
    this.feel("angry", raju);
    this.put(raju, RUNS[0], EAST);
    this.goes(raju, RUNS.slice(1), 4.6);
    film.shoot([-67.2, 1.6, -52.2], [-67.0, 1.6, -52.15], [-76.5, 1.0, -53.1], 38, 5, MOON);
    this.lightAt(new THREE.Vector3(-70.8, 3, -51.4), 2.8, "#cfdcff");
    yield* until(() => raju.root.position.x > -76.6);
    men.forEach((man, i) => {
      this.look(man, raju);
      this.feel("angry", man);
      this.send(man, LURK[i].to, 3.6);
    });
    this.look(raju, men[2]);
    this.feel("surprised", raju);
    yield* untilOr(() => this.arrived(raju), 2.4);
    this.sound("bump.mp3", 0.8);
    this.seize(raju, { left: men[1], right: men[0] }, EAST);
    grip.fights = 1.7;
    yield* wait(0.3);
    this.sound("punch.mp3", 0.8);
    yield* wait(1.3);
    yield* this.black(0.8);
    grip.loose();
    this.dark();
  }

  private *field(): Story {
    const { crew, film, screen, things, grip, aims } = this;
    const { raju, men } = crew;
    const { pistol, phone, blood } = things;
    const [x, z, turned] = FIELD;
    const gunman = men[2];
    this.fresh(raju, ...men);
    this.put(raju, [x, z], turned);
    this.put(gunman, [x + APART, z], WEST);
    yield* wait(0.1);
    const wound = this.hurt(raju, CHEST);
    this.seize(raju, { left: men[0], right: men[1] }, turned, true);
    grip.fights = 0.7;
    for (const man of [men[0], men[1]]) this.look(man, gunman);
    this.look(raju, gunman);
    this.look(gunman, raju);
    this.feel("angry", raju, ...men);
    pistol.holder = gunman;
    aims.stop();
    let kick = 0;
    this.gesture = (dt) => {
      kick = Math.max(0, kick - dt * 5);
      aimPistol(gunman, raju.pose.worldPosition("Spine2", new THREE.Vector3()), aims.update(dt, 5), kick);
    };
    // the four of them in the empty field
    film.shoot([x + 3.2, 1.75, z + 3.6], [x + 2.9, 1.7, z + 3.3], [x + 0.6, 1.05, z], 42, 4, MOON);
    this.lightAt(new THREE.Vector3(x + 1.2, 3.1, z + 1.9), 3, "#cfdcff");
    yield* wait(0.5);
    screen.set({ black: false });
    yield* wait(1.9);
    const eyes = eyesOf(raju);
    film.shoot([eyes.x + 1.3, eyes.y - 0.02, eyes.z + 0.62], [eyes.x + 1.18, eyes.y - 0.02, eyes.z + 0.56], [eyes.x, eyes.y - 0.06, eyes.z], 33, 4, MOON);
    this.lightAt(eyes.clone().add({ x: 1.1, y: 0.35, z: 0.9 }), 2.3, "#dbe4ff");
    yield* wait(0.4);
    yield* film.say(raju, SAYS.brave);
    // past the pistol to his face
    aims.on = true;
    const hand = this.on([x + APART, z]).setY(eyes.y);
    film.shoot([hand.x + 0.35, hand.y + 0.02, hand.z + 0.78], [hand.x + 0.3, hand.y + 0.01, hand.z + 0.72], [x + 0.4, eyes.y - 0.25, z], 38, 3, MOON);
    yield* wait(1.35);
    // the shot, from the side
    film.shoot([x + 0.95, 1.45, z + 2.7], [x + 0.85, 1.4, z + 2.55], [x - 0.1, 1.05, z], 40, 3, MOON);
    this.lightAt(new THREE.Vector3(x + 0.9, 2.3, z + 1.5), 2.4, "#cfdcff");
    yield* wait(0.3);
    this.sound("shot.mp3", 1);
    this.singer = true;
    this.mourn(SONG.born);
    pistol.shoot();
    kick = 1;
    grip.loose();
    const { ahead } = axes(turned);
    blood.burst(wound, ahead, 110, 2.2);
    blood.burst(wound, ahead.clone().negate(), 40, 1.4);
    wound.flow = 120;
    wound.push = 0.9;
    this.feel("fading", raju);
    this.look(raju, null);
    this.stands(raju);
    this.perform(raju, "death_backward", 30);
    for (const [i, man] of [men[0], men[1]].entries()) {
      this.stands(man);
      this.face(man, raju);
      this.send(man, i ? [x - 1.3, z + 1.7] : [x + 0.35, z - 1.35], 1.8);
    }
    for (let t = 0; t < 2.6; ) {
      const dt = yield;
      t += dt;
      wound.soak(dt, 1.1);
    }
    yield* this.leftAlone(wound);
    phone.root.visible = false;
  }

  /** They go. He lies there, and his phone shines beside him. */
  private *leftAlone(wound: Wound): Story {
    const { crew, film, things } = this;
    const { raju, men } = crew;
    const { blood, phone, pistol } = things;
    wound.flow = 26;
    wound.push = 0.15;
    this.aims.on = false;
    this.feel("asleep", raju);
    yield* wait(0.5);
    const at = new THREE.Vector3();
    wound.now(at, new THREE.Vector3());
    blood.pool(at.x + 0.05, at.z + 0.12, 0.62, 0.3, 0.12);
    const ground = this.on([at.x + 0.5, at.z + 0.62]);
    phone.root.visible = true;
    phone.root.position.copy(ground).setY(ground.y + 0.012);
    phone.root.rotation.set(-Math.PI / 2, 0, 0.7);
    pistol.holder = null;
    this.gesture = null;
    men.forEach((man, i) => {
      this.look(man, null);
      // the one on this side goes round behind the camera
      const side = i === 1 ? 4.4 : -1.3 + i * 1.1;
      this.goes(man, [[at.x + (i === 1 ? 1 : 3.4 + i * 0.4), at.z + side], [at.x + 10, at.z + side - 0.6]], 1.5);
    });
    film.shoot([at.x + 1.1, at.y + 1.15, at.z + 1.5], [at.x + 0.95, at.y + 1.0, at.z + 1.3], [at.x + 0.1, at.y, at.z], 40, 5, MOON);
    this.lightAt(at.clone().add({ x: 0.6, y: 1.5, z: 0.9 }), 2.2, "#cfdcff");
    yield* this.bleeds(wound, 3.2);
    film.shoot([at.x + 0.3, at.y + 2.3, at.z + 0.9], [at.x + 0.3, at.y + 5.4, at.z + 1.4], [at.x, at.y, at.z], 44, 7, MOON);
    yield* this.bleeds(wound, 4);
    yield* this.black(0.8);
    this.sweep();
  }

  /** The stain grows on while the film goes on. */
  protected *bleeds(wound: Wound, seconds: number): Story {
    for (let t = 0; t < seconds; ) {
      const dt = yield;
      t += dt;
      wound.soak(dt);
      wound.flow = Math.max(0, wound.flow - dt * 5);
    }
  }
}
