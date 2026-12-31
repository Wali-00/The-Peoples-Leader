import * as THREE from "three";
import { SpeechStage } from "../../world/props/SpeechStage";
import type { Point } from "../../world/valopur/plan";
import { type Story, until, untilOr, wait } from "../story";
import { EAST, SOUTH, WEST } from "../villagers";
import { SpeechPart } from "./SpeechPart";
import { axes, eyesOf } from "./body";
import { CAPTIVE, LED, LIES, RAID } from "./end";
import { SAYS } from "./endLines";

/** Whoever is on the stage stands so much higher. */
const UP = SpeechStage.high;
/** Mitu comes up the steps, and kneels down beside him. */
const COMES: Point = [2.6, -65.7];
const KNEELS: Point = [-3.12, -66.2];
/** From the old house she runs past the truck to the village. */
const FREE: { from: Point; way: Point[] } = { from: [58.6, -79.6], way: [[56.2, -77.2], [46.8, -75.6]] };
/** Nobody sees her here. */
const AWAY: Point = [-44, 14];

/** The last film, last part: Mitu is free, and Moti Sardar is not. She comes too late. */
export abstract class AfterPart extends SpeechPart {
  /** In the old house at the river Mitu hears the shot, and she knows. */
  protected *hears(): Story {
    const { crew, people, film, screen, things } = this;
    const { mitu } = people;
    const { chair, gag } = things;
    const [x, z, turned] = CAPTIVE;
    const at = this.on([x, z]);
    this.singer = false;
    this.loud.crowd = 0;
    this.fresh(mitu);
    crew.show(crew.granny);
    this.sit(mitu, [x, z], turned);
    chair.stand(at.x, at.y, at.z, turned);
    chair.loosen();
    chair.root.visible = gag.on = true;
    this.feel("worried", mitu);
    film.shoot([x + 0.95, 1.35, z + 2.3], [x + 0.75, 1.32, z + 1.95], [x, 1.02, z], 36, 6);
    // the ropes are laid round her as she sits there
    yield* until(() => !mitu.resting);
    yield* wait(0.2);
    chair.tie(mitu);
    screen.set({ black: false });
    yield* wait(1.1);
    this.sound("shot-far.mp3", 1);
    this.feel("surprised", mitu);
    this.look(mitu, new THREE.Vector3(x - 2.6, 1.5, z + 8));
    yield* wait(1.1);
    const face = eyesOf(mitu);
    film.shoot([face.x + 0.28, face.y + 0.02, face.z + 0.98], [face.x + 0.24, face.y + 0.02, face.z + 0.86], [face.x, face.y - 0.06, face.z], 34, 4);
    this.feel("sad", mitu);
    yield* wait(2.3);
    yield* this.black(0.7);
    chair.root.visible = gag.on = false;
    this.stands(mitu);
  }

  /** What Shanto has sent them brings the police to the old house. */
  protected *raid(): Story {
    const { crew, people, film, screen, things, folk, grip } = this;
    const { sardar, police } = crew;
    const { mitu } = people;
    const { truck } = things;
    crew.show(...police);
    folk.clear(this.on(RAID.to), 18, true);
    this.fresh(mitu, sardar, ...police);
    this.put(mitu, AWAY, WEST);
    police.forEach((one, i) => this.put(one, [RAID.to[0] - 1.2, RAID.to[1] - 1.6 + i * 3.2], EAST));
    crew.show();
    truck.come(RAID.from, RAID.to);
    this.loud.siren = 0.5;
    this.loud.car = 0.35;
    film.shoot([57.6, 1.5, -76.8], [57.2, 1.45, -77.0], [50.4, 1.0, -79.7], 42, 5);
    yield* wait(0.2);
    screen.set({ black: false });
    yield* until(() => truck.stands);
    this.loud.car = 0.1;
    yield* wait(0.8);
    // they have him, and lead him to the truck
    crew.show(sardar, ...police);
    this.put(sardar, LED, WEST);
    police.forEach((one, i) => this.put(one, [LED[0], LED[1] - 0.5 + i], WEST));
    this.seize(sardar, { right: police[0], left: police[1] }, WEST, true);
    grip.fights = 0.22;
    grip.pace = 0.85;
    this.feel("angry", sardar, ...police);
    film.shoot([LED[0] - 4.6, 1.6, LED[1] + 2.3], [LED[0] - 4.9, 1.55, LED[1] + 2.0], [LED[0] - 1.2, 1.2, LED[1]], 38, 5);
    yield* wait(1.9);
    const eyes = eyesOf(sardar);
    film.shoot([eyes.x - 1.5, eyes.y, eyes.z + 0.7], [eyes.x - 1.4, eyes.y, eyes.z + 0.64], [eyes.x, eyes.y - 0.06, eyes.z], 34, 4);
    film.goAlong(sardar);
    this.feel("worried", sardar);
    yield* wait(1.8);
    grip.pace = 0;
    // and she runs
    this.put(mitu, FREE.from, WEST);
    this.feel("worried", mitu);
    this.goes(mitu, FREE.way, 3.6);
    film.shoot([47.6, 1.55, -73.6], [47.2, 1.5, -73.4], [54.6, 1.0, -79.0], 40, 4);
    yield* untilOr(() => this.arrived(mitu), 3.4);
    yield* this.black(0.6);
    grip.loose();
    truck.root.visible = false;
    this.loud.siren = this.loud.car = 0;
    crew.show(crew.granny);
  }

  /** The village stands round him. */
  protected *farewell(): Story {
    const { hero, people, film, screen, crew, audience, things } = this;
    const { teacher, rahim, majhi, mitu } = people;
    const { blood } = things;
    this.loud.crowd = 0.1;
    this.lieDead(hero, "death_backward", LIES, SOUTH);
    const chest = hero.pose.worldPosition("Spine2", new THREE.Vector3());
    blood.pool(chest.x + 0.12, chest.z + 0.05, 0.6, 0.16, 0.34);
    this.feel("fading", hero);
    this.feel("sad", teacher, rahim, majhi, crew.granny);
    // they have come nearer, and nobody speaks
    this.fresh(teacher, rahim, majhi, crew.granny);
    this.put(teacher, [-4.85, -66.35], EAST);
    teacher.play("crouch", 0);
    this.lies(teacher);
    this.look(teacher, hero);
    this.put(rahim, [-5.5, -64.3], 2.5);
    this.put(majhi, [-2.6, -67.3], -1.1);
    this.put(crew.granny, [-5.95, -67.0], 1.2);
    this.fresh(mitu);
    this.put(mitu, COMES, WEST);
    for (const who of [rahim, majhi, crew.granny]) {
      this.look(who, hero);
      this.fold(who);
    }
    audience.restless = audience.shock.on = false;
    audience.target = new THREE.Vector3(LIES[0], UP + 0.4, LIES[1]);
    this.singer = true;
    yield* wait(0.3);
    // on one knee his eyes are only so high
    const eyes = this.on([-4.85, -66.35]);
    eyes.y += 1.06;
    const { ahead, right } = axes(EAST);
    const near = (far: number, side: number, up: number) =>
      eyes.clone().addScaledVector(ahead, far).addScaledVector(right, side).setY(eyes.y + up).toArray();
    film.shoot(near(1.7, -0.95, 0.12), near(1.5, -0.85, 0.1), near(0.12, 0, -0.2), 36, 4, 1.15);
    screen.set({ black: false });
    yield* wait(2.4);
    yield* this.meets();
    // the whole village stands still
    film.shoot([-0.6, 3.5, -60.4], [-0.2, 5.6, -58.2], [-4.0, 0.9, -65.4], 44, 8);
    yield* wait(5.2);
    screen.set({ black: true });
    yield* wait(1.4);
  }

  /** She has come, and he still knows her. */
  private *meets(): Story {
    const { hero, people, film } = this;
    const { mitu } = people;
    this.feel("sad", mitu);
    this.look(mitu, hero);
    this.send(mitu, [KNEELS[0] + 0.3, KNEELS[1] + 0.25], 3.2);
    film.shoot([-5.6, UP + 1.55, -63.0], [-5.4, UP + 1.5, -63.2], [-1.7, UP + 0.95, -65.8], 44, 4);
    yield* untilOr(() => !this.walks(mitu), 3);
    this.put(mitu, KNEELS, WEST);
    mitu.play("crouch", 0);
    this.lies(mitu);
    this.look(mitu, hero);
    this.gesture = () => this.holds();
    const she = this.on(KNEELS);
    she.y += 1.0;
    film.shoot([she.x - 1.75, she.y + 0.3, she.z + 1.45], [she.x - 1.6, she.y + 0.26, she.z + 1.3], [she.x - 0.2, she.y - 0.26, she.z - 0.05], 38, 5, 1.15);
    yield* wait(0.5);
    yield* film.say(mitu, SAYS.eyes);
    const face = eyesOf(hero);
    film.shoot([face.x + 0.06, face.y + 1.05, face.z + 0.62], [face.x + 0.05, face.y + 0.92, face.z + 0.52], [face.x, face.y - 0.02, face.z + 0.12], 36, 7, 1.15);
    yield* wait(0.9);
    yield* film.say(hero, SAYS.just);
    yield* wait(0.6);
    this.loud.crowd = 0;
    this.feel("asleep", hero);
    yield* wait(2.3);
  }

  /** She has lifted his hand and holds it between her own. */
  private holds(): void {
    const { pose, root } = this.people.mitu;
    pose.bow(0.3);
    root.updateMatrixWorld(true);
    const { ahead, right } = axes(root.rotation.y);
    const shoulder = (side: string) => pose.worldPosition(`${side}Arm`, new THREE.Vector3());
    const middle = shoulder("Left").lerp(shoulder("Right"), 0.5).addScaledVector(ahead, 0.24);
    middle.y -= 0.27;
    // his arm hangs from her hands
    const his = this.hero.pose;
    const back = ahead.clone().negate().setY(0.3).normalize();
    his.reach("Left", middle.clone().addScaledVector(back, -0.08), new THREE.Vector3(0, -1, 0).addScaledVector(right, -0.4).normalize(), 1);
    his.aimHand("Left", { fingers: back, palm: right.clone().negate() }, 1);
    his.curlFingers("Left", 0.25, 1);
    this.hero.root.updateMatrixWorld(true);
    for (const [side, way] of [["Right", 1], ["Left", -1]] as const) {
      const out = right.clone().multiplyScalar(way);
      const wrist = middle.clone().addScaledVector(out, 0.045).addScaledVector(ahead, -0.07);
      wrist.y -= 0.02;
      pose.reach(side, wrist, out.clone().multiplyScalar(0.6).setY(-0.8).normalize(), 1);
      pose.aimHand(side, { fingers: ahead.clone().setY(0.15), palm: out.clone().negate() }, 1);
      pose.curlFingers(side, 0.3, 1);
    }
  }
}
