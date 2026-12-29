import * as THREE from "three";
import type { Character } from "../../entities/Character";
import type { Mood } from "../../entities/Face";
import { type Story, wait } from "../story";
import type { Line } from "./Film";
import { FilmScene } from "./FilmScene";

/** The eyes of somebody who stands, as a part of his height. */
const EYES = 0.93;
/** Under the roofs on the north side of the bazaar no sun comes to a face. */
const SHADE = { west: 20, east: 33, front: 11.95, light: 1.6 };

/** A film in which people stand and talk to each other: the camera finds its place itself. */
export abstract class TalkScene extends FilmScene {
  /** The camera stays on this side of those who talk: a direction on the ground. */
  protected readonly axis = new THREE.Vector3(-1, 0, 0);

  /** The face of somebody, past the one he talks to. bright = below 1 for white clothes in the sun. */
  protected portrait(who: Character, other: Character, seconds = 5, fov = 29, bright = 1): void {
    const { eyes, way, side } = this.between(who, other);
    const from = eyes.clone().addScaledVector(way, 1.2).addScaledVector(side, 0.56);
    from.y += 0.03;
    const to = from.clone().addScaledVector(way, -0.07);
    const look = eyes.clone().addScaledVector(way, 0.04);
    look.y -= 0.045;
    const { x, z } = who.root.position;
    const shady = x > SHADE.west && x < SHADE.east && z > SHADE.front;
    const light = shady ? SHADE.light : bright;
    this.film.shoot(from.toArray(), to.toArray(), look.toArray(), fov, seconds, light);
  }

  /** Both of them from the side. */
  protected pair(who: Character, other: Character, far = 2.7, fov = 36, seconds = 5, bright = 1): void {
    const { eyes, way, side } = this.between(who, other);
    const apart = who.root.position.distanceTo(other.root.position);
    const look = eyes.clone().addScaledVector(way, apart / 2);
    look.y -= 0.32;
    const from = look.clone().addScaledVector(side, far).addScaledVector(way, -0.5);
    from.y += 0.3;
    const to = from.clone().addScaledVector(side, -0.18);
    this.film.shoot(from.toArray(), to.toArray(), look.toArray(), fov, seconds, bright);
  }

  private between(who: Character, other: Character): { eyes: THREE.Vector3; way: THREE.Vector3; side: THREE.Vector3 } {
    const { position } = who.root;
    const eyes = position.clone().setY(position.y + who.height * EYES);
    const way = other.root.position.clone().sub(position).setY(0).normalize();
    const side = new THREE.Vector3(way.z, 0, -way.x);
    if (side.dot(this.axis) < 0) side.negate();
    return { eyes, way, side };
  }

  /** One sees somebody and hears what he says. */
  protected *tell(who: Character, other: Character, line: Line, mood?: Mood): Story {
    if (mood) this.feel(mood, who);
    this.portrait(who, other, line.length + 1);
    yield* wait(0.22);
    yield* this.film.say(who, line);
  }

  /** Behind a black picture time goes by. */
  protected *pass(card: string, change: () => void | Promise<void>): Story {
    const { screen } = this;
    screen.set({ black: true });
    yield* wait(0.55);
    screen.set({ card });
    let done = false;
    void Promise.resolve(change()).finally(() => {
      done = true;
    });
    for (let t = 0; t < 2 || !done; ) t += yield;
    screen.set({ card: null });
    yield* wait(0.45);
  }

  protected tidy(): void {
    // most of these films use nothing but words
  }

  protected hands(_dt: number): void {
    // the hands of those who talk move by themselves
  }
}
