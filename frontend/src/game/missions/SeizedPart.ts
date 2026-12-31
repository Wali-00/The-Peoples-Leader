import * as THREE from "three";
import { SONG } from "../../audio/Song";
import type { Point } from "../../world/valopur/plan";
import { type Story, until, untilOr, wait } from "../story";
import { NORTH, WEST } from "../villagers";
import { Filming } from "./Filming";
import { LastFilm } from "./LastFilm";
import { eyesOf } from "./body";
import { DRIVE, STOPS, WALKS } from "./end";
import { SAYS } from "./endLines";

/** Behind the car they get out, and round both ends of it they come. */
const COME: Point[][] = [
  [[-57.7, 25.2], [-57.6, 28.7], [-55.0, 29.0], [-52.7, 28.1], [-52.55, 27.0]],
  [[-57.7, 24.6], [-57.6, 22.6], [-55.2, 22.6], [-53.2, 25.9]],
  [[-57.7, 26.3], [-57.5, 28.5], [-55.4, 28.5], [-53.4, 27.7]],
];
/** So much brighter the picture is where only the moon shines. */
const MOON = 1.5;
/** So many metres they push her to the car. */
const PUSHED = 1.75;

/** The last film, first part: before her own house Mitu is dragged into a car. */
export abstract class SeizedPart extends LastFilm {
  private recorder: Filming | null = null;
  private worn = false;

  private get filming(): Filming {
    this.recorder ??= new Filming(this.people.mitu, this.things.camera);
    return this.recorder;
  }

  protected *seized(): Story {
    const { crew, people, film, screen, things, grip } = this;
    const { mitu } = people;
    const { men } = crew;
    const { car } = things;
    yield* this.pass("নির্বাচনের এক মাস পর, মিতুর বাড়ির সামনে", () => {
      this.hour("night");
      this.sweep();
      crew.show(...men);
      crew.masked = true;
      this.folk.clear(this.on(WALKS.to), 16, true);
      this.fresh(mitu, ...men);
      this.put(mitu, WALKS.from, NORTH);
      men.forEach((man, i) => this.put(man, COME[i][0], 0));
      car.stand(DRIVE);
      this.wears(true);
    });
    // nobody sees yet who is behind the car
    crew.show();
    this.singer = false;
    this.sings(SONG.rest, 1.5);
    this.feel("happy", mitu);
    this.send(mitu, WALKS.to, 1.15);
    film.shoot([-51.6, 1.62, 26.2], [-51.7, 1.6, 26.6], [-53.4, 1.15, 34], 34, 6, MOON);
    this.lightAt(new THREE.Vector3(-51.6, 2.6, 30.4), 2.6, "#cfdcff");
    yield* wait(0.3);
    screen.set({ black: false });
    yield* wait(3.2);
    // two lights come towards her
    car.drive(STOPS, 9, 7);
    this.loud.car = 0.5;
    this.feel("worried", mitu);
    this.send(mitu, [-53.05, 27.6], 1.15);
    this.look(mitu, car.root.position.clone().setY(1));
    film.shoot([-52.0, 1.75, 32.4], [-52.1, 1.72, 32.0], [-55.2, 0.95, 21], 40, 5, MOON);
    this.gesture = () => this.lightAt(car.before(3.4), 2.4, "#ffe9c4");
    yield* until(() => car.stands);
    this.loud.car = 0.16;
    this.sound("thud.mp3", 0.6);
    yield* wait(0.35);
    crew.show(...men);
    men.forEach((man, i) => {
      this.goes(man, COME[i].slice(1), i === 0 ? 4.6 : 3.9);
      this.look(man, mitu);
      this.feel("angry", man);
    });
    this.gesture = null;
    this.lightAt(new THREE.Vector3(-53.2, 2.7, 29.2), 1.7, "#cfdcff");
    this.face(mitu, new THREE.Vector3(-56, 1.2, 26.2));
    film.shoot([-50.7, 1.75, 30.6], [-50.9, 1.7, 30.2], [-54.4, 1.05, 25.9], 44, 4, MOON);
    yield* wait(0.7);
    this.feel("surprised", mitu);
    film.speak(mitu, SAYS.seized);
    yield* untilOr(() => men.every((man) => this.arrived(man)), 3);
    this.seize(mitu, { behind: men[0], right: men[1], left: men[2] }, WEST);
    this.wears(false);
    this.sound("fall.mp3", 0.45);
    yield* wait(0.55);
    // a hand comes over her mouth
    grip.does = "muffles";
    this.sound("bump.mp3", 0.4);
    yield* wait(0.4);
    film.silence();
    const face = eyesOf(mitu);
    film.shoot([face.x - 1.35, face.y + 0.04, face.z + 0.62], [face.x - 1.22, face.y + 0.04, face.z + 0.56], [face.x + 0.05, face.y - 0.09, face.z], 34, 3, MOON);
    this.lightAt(new THREE.Vector3(face.x - 1.1, face.y + 0.45, face.z + 0.75), 2.4, "#cfdcff");
    yield* wait(1.9);
    // and then a cloth
    grip.does = "ties";
    things.gag.on = true;
    this.lightAt(new THREE.Vector3(face.x - 1.2, face.y + 0.45, face.z - 0.2), 2.4, "#cfdcff");
    film.shoot([face.x - 1.0, face.y + 0.1, face.z - 0.95], [face.x - 0.95, face.y + 0.1, face.z - 0.9], [face.x + 0.06, face.y - 0.09, face.z], 34, 3, MOON);
    yield* wait(1.7);
    yield* this.driveOff();
    yield* this.black(0.8);
    this.sweep();
  }

  /** They push her into the car, and nothing of her is left but her camera. */
  private *driveOff(): Story {
    const { crew, people, film, things, grip } = this;
    const { mitu } = people;
    const { car, camera } = things;
    grip.does = "muffles";
    grip.fights = 1.5;
    grip.pace = 1.15;
    // the roof of the car hides how they get in
    film.shoot([-59.6, 1.98, 24.2], [-59.5, 1.95, 24.4], [-55.4, 1.2, 26.4], 36, 4, MOON);
    this.lightAt(new THREE.Vector3(-55.6, 2.6, 26.6), 2.4, "#cfdcff");
    for (let far = 0; far < PUSHED; ) far += grip.pace * (yield);
    grip.pace = 0;
    for (let t = 0; t < 1; ) {
      t += (yield) / 0.75;
      grip.sunk = THREE.MathUtils.smoothstep(t, 0, 1) * 1.1;
    }
    grip.loose();
    crew.show();
    this.fresh(mitu);
    this.put(mitu, [-44, 14], 0);
    mitu.root.visible = false;
    this.sound("thud.mp3", 0.9);
    yield* wait(0.5);
    this.drops();
    const { x, y, z } = camera.root.position;
    film.shoot([x + 0.55, y + 0.2, z - 0.95], [x + 0.5, y + 0.19, z - 0.85], [x - 0.75, y + 0.33, z + 2.2], 40, 5, MOON);
    this.lightAt(new THREE.Vector3(x + 1.8, y + 1.5, z - 1.4), 1.2, "#cfdcff");
    this.loud.car = 0.6;
    car.drive(36, 11);
    yield* wait(2.6);
    this.loud.car = 0.25;
    yield* wait(1.3);
    mitu.root.visible = true;
  }

  /** She has her camera round her neck. */
  private wears(on: boolean): void {
    this.worn = on;
    this.filming.carried = on;
  }

  /** Her camera lies on the lane, and still sees something. */
  private drops(): void {
    const { camera } = this.things;
    camera.visible = true;
    camera.filming = false;
    const at = this.on([-53.1, 26.4]);
    camera.root.position.set(at.x, at.y + 0.045, at.z);
    camera.root.rotation.set(0, 2.6, Math.PI / 2);
    camera.root.updateMatrixWorld(true);
    // its strap lies beside it
    camera.wear([at.clone().add({ x: 0.2, y: 0.006, z: 0.13 }), at.clone().add({ x: 0.27, y: 0.006, z: 0.05 })]);
  }

  protected override hands(dt: number): void {
    if (this.worn) this.filming.finish(dt);
    super.hands(dt);
  }

  protected override sweep(): void {
    super.sweep();
    this.wears(false);
    this.things.camera.visible = false;
  }
}
