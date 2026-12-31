import * as THREE from "three";
import type { Hurt, Wound } from "../../world/props/Blood";
import { type Story, untilOr, wait } from "../story";
import { EAST, SOUTH } from "../villagers";
import { Action } from "./FilmScene";
import { MournPart } from "./MournPart";
import { axes, eyesOf } from "./body";
import { BANK, CAMP, CAUGHT, HUNTER, LISTENS, RIVER, SARDAR, SNEAKS, THIRD } from "./end";
import { SAYS } from "./endLines";
import { bearFlat, clutchThroat } from "./seize";

const MOON = 1.5;
const THROAT: Hurt = { bone: "Neck", ahead: 0.062, up: -0.025, stain: 0.088, runs: 5, rises: 4 };
/** Before the river they hold him so high; both stand side by side behind him, so far from him and from his middle. */
const CARRIED = { high: 0.95, behind: 0.46, apart: 0.5 };

/** The last film, fifth part: Kalu does not betray his friend again, and pays for it. */
export abstract class KaluPart extends MournPart {
  private readonly clutches = new Action();

  protected *betrayal(): Story {
    const { crew, people, film, screen, things, folk } = this;
    const { sardar, men } = crew;
    const { kalu } = people;
    yield* this.pass("দুই সপ্তাহ পর, ভোরের আগে, মতি সর্দারের আড্ডা", () => {
      this.hour("night");
      crew.show(sardar, ...men);
      folk.clear(this.on(CAMP), 14, true);
      things.fire.gather(this.on(CAMP));
      this.fresh(sardar, kalu, ...men);
      for (const [who, [x, z, turned]] of [[sardar, SARDAR], [men[1], HUNTER], [men[2], THIRD], [kalu, LISTENS]] as const)
        this.put(who, [x, z], turned);
      this.put(men[0], [58.9, -80.1], 2.6);
      things.stands(men[1]);
    });
    const [fx, fz] = CAMP;
    this.still(sardar);
    this.look(sardar, men[1]);
    for (const man of men) this.look(man, sardar);
    this.look(kalu, sardar);
    this.feel("angry", sardar);
    this.feel("scornful", ...men);
    this.feel("calm", kalu);
    this.loud.river = 0.4;
    film.shoot([fx + 3.4, 1.7, fz + 4.2], [fx + 3.0, 1.65, fz + 3.7], [fx - 0.3, 1.0, fz], 42, 5);
    yield* wait(0.3);
    screen.set({ black: false });
    yield* wait(2.1);
    const eyes = eyesOf(sardar);
    film.shoot([eyes.x + 1.35, eyes.y - 0.02, eyes.z + 0.62], [eyes.x + 1.22, eyes.y - 0.02, eyes.z + 0.56], [eyes.x, eyes.y - 0.06, eyes.z], 33, 5, 0.62);
    yield* wait(0.35);
    yield* film.say(sardar, SAYS.bullet);
    // behind the corner of the house somebody has heard it
    this.feel("surprised", kalu);
    const ear = eyesOf(kalu);
    film.shoot([ear.x + 0.5, ear.y + 0.03, ear.z + 1.35], [ear.x + 0.44, ear.y + 0.03, ear.z + 1.2], [ear.x, ear.y - 0.06, ear.z], 34, 4, MOON);
    this.lightAt(ear.clone().add({ x: 0.55, y: 0.25, z: 0.95 }), 1.5);
    yield* wait(1.7);
    this.feel("worried", kalu);
    yield* wait(0.5);
    yield* this.sneaks();
    yield* this.killed();
    yield* this.river();
  }

  /** He goes quietly, but somebody has seen him. */
  private *sneaks(): Story {
    const { crew, people, film, things } = this;
    const { sardar, men } = crew;
    const { kalu } = people;
    const [x, z] = CAUGHT;
    this.look(kalu, null);
    this.creeps(kalu, true);
    this.goes(kalu, SNEAKS, 1.25);
    this.lightAt(new THREE.Vector3(x + 0.6, 2.9, z + 1.8), 2.8, "#cfdcff");
    film.shoot([x + 1.9, 1.55, z + 2.2], [x + 1.75, 1.5, z + 2.1], [x - 2.4, 0.95, z + 1.75], 42, 5, MOON);
    yield* untilOr(() => this.arrived(kalu), 5);
    this.creeps(kalu, false);
    things.stands(null);
    // they are there before he is away
    this.put(sardar, [x + 1.1, z + 3.4], Math.PI);
    this.send(sardar, [x + 0.95, z + 1.75], 1.2);
    this.put(men[0], [x - 1.9, z - 1.9], 0.8);
    this.put(men[1], [x + 2.8, z + 0.2], -1.6);
    this.put(men[2], [x - 1.7, z + 0.9], 1.9);
    for (const man of [sardar, ...men]) {
      this.look(man, kalu);
      this.feel("angry", man);
    }
    this.face(kalu, sardar);
    this.feel("surprised", kalu);
    film.speak(sardar, SAYS.where);
    film.shoot([x - 1.35, 1.72, z - 1.75], [x - 1.25, 1.7, z - 1.6], [x + 0.75, 1.35, z + 1.4], 42, 4, MOON);
    yield* wait(SAYS.where.length + 0.2);
    film.silence();
    this.feel("angry", kalu);
    const eyes = eyesOf(kalu);
    const { ahead, right } = axes(kalu.root.rotation.y);
    const from = eyes.clone().addScaledVector(ahead, 1.3).addScaledVector(right, 0.6);
    const to = eyes.clone().addScaledVector(ahead, 1.18).addScaledVector(right, 0.55);
    film.shoot(from.toArray(), to.toArray(), eyes.clone().setY(eyes.y - 0.06).toArray(), 32, 6, MOON);
    this.lightAt(eyes.clone().addScaledVector(ahead, 1.0).addScaledVector(right, 0.9).setY(eyes.y + 0.3), 2.2, "#dbe4ff");
    yield* wait(0.25);
    yield* film.say(kalu, SAYS.brother);
  }

  private *killed(): Story {
    const { crew, people, film, things, grip, clutches } = this;
    const { men } = crew;
    const { kalu } = people;
    const { knife, blood } = things;
    const wound = this.hurt(kalu, THROAT);
    const turned = kalu.root.rotation.y;
    const { ahead, right } = axes(turned);
    knife.holder = men[0];
    this.seize(kalu, { behind: men[0], left: men[2] }, turned);
    grip.does = "cuts";
    grip.fights = 0.8;
    this.feel("surprised", kalu);
    const at = eyesOf(kalu);
    const shot = (far: number, side: number, up: number) =>
      at.clone().addScaledVector(ahead, far).addScaledVector(right, side).setY(at.y + up).toArray();
    film.shoot(shot(1.45, 0.5, -0.05), shot(1.3, 0.45, -0.07), shot(0, 0, -0.17), 36, 4, MOON);
    this.sound("bump.mp3", 0.6);
    yield* wait(1.15);
    this.sound("cut.mp3", 0.9);
    for (let t = 0; t < 1; ) {
      t += (yield) / 0.38;
      grip.cut = THREE.MathUtils.smoothstep(t, 0, 1);
    }
    blood.burst(wound, ahead.clone().setY(0.25), 70, 1.7);
    wound.flow = 210;
    wound.push = 1.25;
    wound.beats = true;
    this.feel("fading", kalu);
    for (let t = 0; t < 0.45; ) {
      const dt = yield;
      t += dt;
      wound.soak(dt, 1.4);
    }
    // they let him go; both hands go to his throat
    grip.loose();
    this.stands(kalu);
    this.stands(men[0]);
    this.stands(men[2]);
    this.look(kalu, null);
    this.send(men[0], [CAUGHT[0] - ahead.x * 0.3 + right.x * 1.4, CAUGHT[1] - ahead.z * 0.3 + right.z * 1.4], 1.6);
    this.send(men[2], [CAUGHT[0] + ahead.x * 0.3 - right.x * 1.4, CAUGHT[1] + ahead.z * 0.3 - right.z * 1.4], 1.6);
    clutches.stop();
    clutches.on = true;
    let time = 0;
    this.gesture = (dt) => {
      time += dt;
      clutchThroat(kalu, clutches.update(dt, 6), time);
    };
    film.shoot(shot(2.5, 1.2, -0.25), shot(2.35, 1.1, -0.35), shot(0, 0, -0.55), 38, 4, MOON);
    yield* this.streams(wound, 1.3);
    wound.flow = 90;
    wound.push = 0.45;
    this.perform(kalu, "death_backward", 60);
    clutches.on = false;
    this.sound("fall.mp3", 0.7);
    yield* this.streams(wound, 2.7);
    this.gesture = null;
    this.feel("asleep", kalu);
    const neck = new THREE.Vector3();
    wound.now(neck, new THREE.Vector3());
    wound.beats = false;
    wound.flow = 60;
    wound.push = 0.25;
    blood.pool(neck.x, neck.z, 0.55, 0.34, 0.1);
    const above = (far: number, side: number, up: number) =>
      neck.clone().addScaledVector(ahead, far).addScaledVector(right, side).setY(neck.y + up).toArray();
    film.shoot(above(-0.55, 1.15, 1.25), above(-0.5, 1.0, 1.1), above(0.15, 0, 0), 42, 5, MOON);
    this.lightAt(new THREE.Vector3(...above(-0.3, 0.7, 1.5)), 2.4, "#cfdcff");
    yield* this.bleeds(wound, 2.6);
    film.speak(null, SAYS.river);
    yield* this.bleeds(wound, SAYS.river.length + 0.2);
    wound.flow = 5;
    film.silence();
    yield* this.black(0.8);
    knife.holder = null;
  }

  private *streams(wound: Wound, seconds: number): Story {
    for (let t = 0; t < seconds; ) {
      const dt = yield;
      t += dt;
      wound.soak(dt, 0.8);
    }
  }

  /** Two men throw him into the river, and only his red gamcha comes up again. */
  private *river(): Story {
    const { crew, people, film, screen, things, world } = this;
    const { sardar, men } = crew;
    const { kalu } = people;
    const [x, z] = BANK;
    things.fire.gather(null);
    this.fresh(men[0], men[1], men[2], sardar);
    crew.show(sardar, men[0], men[1]);
    this.lieDead(kalu, "death_backward", BANK, SOUTH);
    kalu.lying = true;
    const low = kalu.root.position.clone();
    const [head, feet] = ["Head", "LeftFoot"].map((name) => kalu.pose.worldPosition(name, new THREE.Vector3()));
    const over = Math.sign(head.z - feet.z) || 1;
    // both look at the river
    this.put(men[0], [x - CARRIED.behind, z + over * CARRIED.apart], EAST);
    this.put(men[1], [x - CARRIED.behind, z - over * CARRIED.apart], EAST);
    this.put(sardar, [x - 3.2, z - 1.6], 1.2);
    this.look(sardar, this.on(BANK));
    this.feel("asleep", kalu);
    let [swing, held] = [0, 1];
    let thrown = false;
    this.gesture = () => {
      if (held < 0.02) return;
      for (const [man, end] of [[men[0], "back"], [men[1], "legs"]] as const) {
        man.pose.bow((0.34 + swing * 0.4) * held);
        man.root.updateMatrixWorld(true);
        bearFlat(man, kalu, end, held, thrown);
      }
    };
    const water = world.waterAt(...RIVER);
    film.shoot([x + 5.4, water + 1.35, z + 3.6], [x + 5.1, water + 1.3, z + 3.3], [x + 1.3, water + 0.65, z], 42, 6, MOON);
    this.lightAt(new THREE.Vector3(x + 2.4, water + 3, z + 2), 3.4, "#cfdcff");
    this.loud.river = 0.7;
    yield* wait(0.3);
    screen.set({ black: false });
    const place = (aside: number, up: number) => kalu.root.position.set(low.x + aside, low.y + CARRIED.high + up, low.z);
    // twice they swing him towards the river, then they throw him
    for (let t = 0; t < 3.1; ) {
      t += yield;
      if (t < 2.75) swing = (0.5 - Math.cos(t * 4.57) * 0.5) * (t < 1.375 ? 0.2 : 0.32);
      else swing = Math.min(1, (t - 2.75) / 0.35) ** 2 * 0.42;
      place(swing, swing * 0.35);
    }
    thrown = true;
    let [aside, up, rises] = [swing, swing * 0.35, 2.3];
    const deep = water - low.y - CARRIED.high - 0.1;
    for (; up > deep; ) {
      const dt = yield;
      held = Math.max(0, held - dt * 1.5);
      rises -= 9.8 * dt;
      up += rises * dt;
      aside += 3.9 * dt;
      place(aside, up);
    }
    this.sound("splash.mp3", 1);
    const at = new THREE.Vector3(kalu.root.position.x, water, z);
    const middle = kalu.pose.worldPosition("Hips", new THREE.Vector3());
    at.set(middle.x, water, middle.z);
    world.ripple(at.x, at.z, 1);
    things.blood.dye(at);
    this.gesture = null;
    for (let t = 0; t < 2.4; ) {
      const dt = yield;
      t += dt;
      place(aside, up - t * 0.42);
    }
    yield* this.black(0.6);
    // nothing of him is to be seen in the water any more
    kalu.root.position.y = low.y - 6;
    crew.show();
    things.floats = at.clone().add({ x: 0.3, y: 0, z: -0.2 });
    film.shoot([at.x - 1.9, at.y + 1.75, at.z - 1.5], [at.x - 1.6, at.y + 2.0, at.z - 1.2], [at.x + 0.15, at.y, at.z + 0.1], 40, 7, MOON);
    this.lightAt(at.clone().add({ x: -0.6, y: 1.9, z: 0.4 }), 1.4, "#cfdcff");
    yield* wait(0.2);
    screen.set({ black: false });
    yield* wait(4.4);
    yield* this.black(0.8);
    this.fresh(kalu);
    this.sweep();
  }
}
