import * as THREE from "three";
import type { Point } from "../../world/valopur/plan";
import { type Story, until, wait } from "../story";
import { NORTH, SOUTH } from "../villagers";
import { Action } from "./FilmScene";
import { SeizedPart } from "./SeizedPart";
import { axes, eyesOf } from "./body";
import { SAYS } from "./endLines";
import { telephone } from "./gestures";

/** On the wall at the south end of the school hangs the sheet that asks for her. */
const SHEET = new THREE.Vector3(-25.0, 1.62, -42.92);
/** Before that wall: Raju, Shanto and the teacher; and where Shanto goes with his phone. */
const STANDS: { raju: Point; hero: Point; teacher: Point; aside: Point } = {
  raju: [-25.0, -42.42],
  hero: [-23.9, -41.5],
  teacher: [-26.2, -41.4],
  aside: [-21.6, -39.6],
};

/** The last film, second part: the whole village looks for Mitu, and Shanto is told to be silent. */
export abstract class SearchPart extends SeizedPart {
  private readonly rings = new Action();
  private readonly pastes = new Action();

  protected *search(): Story {
    const { hero, crew, people, film, screen, things } = this;
    const { raju } = crew;
    const { teacher } = people;
    const { missing } = things.portraits;
    yield* this.pass("তিন দিন ধরে গ্রামের সবাই মিতুকে খুঁজল", () => {
      this.hour("day");
      crew.show(raju);
      this.folk.clear(SHEET.clone().setY(0), 12, true);
      this.fresh(hero, raju, teacher);
      this.put(raju, STANDS.raju, NORTH);
      this.put(hero, STANDS.hero, NORTH - 0.35);
      this.put(teacher, STANDS.teacher, NORTH + 0.35);
      missing.position.copy(SHEET);
      missing.rotation.z = 0.02;
      missing.visible = true;
      this.pastes.on = true;
      this.pastes.far = 1;
    });
    this.still(raju);
    this.feel("sad", hero, raju, teacher);
    for (const who of [hero, raju, teacher]) this.look(who, SHEET);
    let time = 0;
    this.gesture = (dt) => {
      time += dt;
      this.paste(this.pastes.update(dt, 3), time);
    };
    film.shoot([-20.6, 1.85, -37.6], [-21.0, 1.8, -38.0], [-24.9, 1.3, -42.2], 42, 6);
    yield* wait(0.3);
    screen.set({ black: false });
    yield* wait(2.6);
    // what is written there
    this.pastes.on = false;
    this.send(raju, [-26.0, -42.0], 0.8);
    const { x, y, z } = SHEET;
    film.shoot([x + 0.16, y + 0.02, z + 1.35], [x + 0.05, y, z + 1.1], [x, y - 0.01, z], 40, 4);
    yield* wait(2.6);
    yield* this.threatened();
    yield* this.black(0.7);
    this.gesture = null;
    this.rings.on = false;
    this.sweep();
  }

  /** His phone rings, and he hears a voice that he knows. */
  private *threatened(): Story {
    const { hero, crew, people, film, things, rings } = this;
    const { raju } = crew;
    const { phone } = things;
    this.sound("phone.mp3", 0.5);
    this.face(raju, SHEET);
    film.shoot([-19.4, 1.7, -36.9], [-19.7, 1.68, -37.3], [-23.0, 1.25, -40.9], 40, 5);
    yield* wait(0.5);
    this.look(hero, null);
    this.send(hero, STANDS.aside, 1.2);
    yield* until(() => !this.walks(hero));
    this.face(hero, new THREE.Vector3(-21.0, 1.6, -30));
    phone.root.visible = true;
    rings.stop();
    rings.on = true;
    this.gesture = (dt) => telephone(hero, phone.root, rings.update(dt, 4));
    this.feel("calm", hero);
    yield* wait(0.9);
    hero.root.rotation.y = SOUTH + 0.1;
    const eyes = eyesOf(hero);
    // behind him one still sees the others
    film.shoot([eyes.x + 0.5, eyes.y + 0.02, eyes.z + 1.35], [eyes.x + 0.42, eyes.y + 0.02, eyes.z + 1.15], [eyes.x - 0.05, eyes.y - 0.05, eyes.z], 34, 6);
    film.speak(null, SAYS.threat);
    yield* wait(0.8);
    this.feel("surprised", hero);
    yield* wait(1.2);
    this.feel("angry", hero);
    yield* wait(SAYS.threat.length - 1.8);
    film.silence();
    rings.on = false;
    yield* wait(0.5);
    phone.root.visible = false;
    this.feel("sad", hero);
    // Raju asks with his eyes, and Shanto must not say anything
    for (const who of [raju, people.teacher]) this.face(who, hero);
    this.feel("worried", raju, people.teacher);
    film.shoot([-20.2, 1.72, -37.9], [-20.35, 1.7, -38.1], [-23.6, 1.35, -41.2], 38, 5);
    yield* wait(1.0);
    this.look(hero, raju);
    yield* wait(1.0);
    this.look(hero, hero.root.position.clone().add({ x: 0.6, y: 0.7, z: 1.6 }));
    yield* wait(1.6);
  }

  /** Both hands of Raju smooth the sheet on the wall. */
  private paste(weight: number, time: number): void {
    const { raju } = this.crew;
    if (weight < 0.02) return;
    const { ahead, right } = axes(raju.root.rotation.y);
    for (const [side, way] of [["Right", 1], ["Left", -1]] as const) {
      const out = right.clone().multiplyScalar(way);
      const wrist = SHEET.clone().addScaledVector(out, 0.17).addScaledVector(ahead, -0.075);
      wrist.y += 0.1 + (way > 0 ? Math.sin(time * 2.2) * 0.12 : 0.08);
      raju.pose.reach(side, wrist, out.clone().multiplyScalar(0.6).setY(-0.8).normalize(), weight);
      raju.pose.aimHand(side, { fingers: new THREE.Vector3(0, 1, 0).addScaledVector(out, -0.2), palm: ahead }, weight);
      raju.pose.curlFingers(side, 0.05, weight);
    }
  }
}
