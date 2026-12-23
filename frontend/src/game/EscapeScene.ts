import * as THREE from "three";
import { AudioManager } from "../audio/AudioManager";
import voiceShapes from "../cinematic/voiceShapes.json";
import type { Game } from "../engine/Game";
import type { Character } from "../entities/Character";
import { Enemy } from "../entities/Enemy";
import type { Player } from "../entities/Player";
import { noise, smoothstep } from "../world/layout";
import { LAST_WORDS, type GoonId } from "./openingFight";
import { wait, type Story } from "./story";
import type { TutorialView } from "./Tutorial";

type Vec = [x: number, y: number, z: number];
type Words = keyof typeof LAST_WORDS;

/** Where Shanto stands, and where the boss turns round once more. */
const HERO_PLACE: Vec = [2.9, 0, -1.4];
const BOSS_TURNS: Vec = [1.0, 0, 6.4];

const START: Partial<Record<GoonId, Vec>> = {
  goon1: [5.3, 0, 1.0],
  goon2: [6.2, 0, 2.1],
  goon5: [6.6, 0, 0.2],
};
/** The other two wait further down the road while he shouts. */
const WAIT_PLACES: Partial<Record<GoonId, Vec>> = {
  goon2: [-0.6, 0, 10.6],
  goon5: [0.7, 0, 12.2],
};

interface Shot {
  from: THREE.Vector3;
  to: THREE.Vector3;
  look: THREE.Vector3;
  fov: number;
  length: number;
}

/**
 * The short film after the fight. The three who are left see their friends on
 * the ground and run. Their boss turns once more to threaten Shanto.
 * It plays in the game itself, so everybody lies where he really fell.
 */
export class EscapeScene {
  readonly boss: Enemy;
  private readonly game: Game;
  private readonly hero: Player;
  private readonly runners: Enemy[];
  private readonly goons: Record<GoonId, Enemy>;
  private readonly show: (change: Partial<TutorialView>) => void;
  private shot: Shot | null = null;
  private shotTime = 0;
  private time = 0;
  private speaker: { who: Character; words: Words; time: number } | null = null;
  /** 0..1: the boss points at Shanto. */
  private pointing = 0;
  private wantsToPoint = false;
  /** Whether they look at Shanto (they do not while they run). */
  private staring = true;
  private readonly mouth = new Map<Character, number>();

  constructor(
    game: Game,
    hero: Player,
    goons: Record<GoonId, Enemy>,
    show: (change: Partial<TutorialView>) => void,
  ) {
    this.game = game;
    this.hero = hero;
    this.goons = goons;
    this.show = show;
    this.boss = goons.goon1;
    this.runners = [goons.goon1, goons.goon2, goons.goon5];
  }

  /** Puts everybody in place. Call while the picture is black. */
  prepare(): void {
    const place = (who: Character, at: Vec) =>
      who.root.position.copy(this.freePlace(at));
    place(this.hero, HERO_PLACE);
    for (const [id, at] of Object.entries(START))
      place(this.goons[id as GoonId], at);
    this.hero.turnTowards(this.boss.root.position, 0);
    for (const goon of this.runners) {
      goon.setOrders("obey");
      goon.setActing(true);
      goon.turnTowards(this.hero.root.position, 0);
      // now they are the ones who are afraid
      goon.setFace("browDown", 0);
      goon.setFace("browSad", 1);
    }
    this.hero.setFace("browDown", 0.6);
  }

  /** The nearest place where nobody lies. */
  private freePlace([x, , z]: Vec): THREE.Vector3 {
    const bodies = this.game.fallenBodies();
    const at = new THREE.Vector3(x, 0, z);
    for (let i = 0; i < 60; i++) {
      const r = 0.12 * i;
      at.set(x + Math.cos(i * 2.4) * r, 0, z + Math.sin(i * 2.4) * r);
      if (bodies.every((b) => b.distanceTo(at) > 0.75)) break;
    }
    return at;
  }

  *play(heroLooksAt: THREE.Vector3): Story {
    const { boss, hero } = this;
    const { goon2, goon5 } = this.goons;
    const follow = function* (seconds: number): Story {
      while (seconds > 0) {
        heroLooksAt.copy(boss.root.position);
        seconds -= yield;
      }
    };

    // Over Shanto's shoulder: they back away from him
    this.film(this.overShoulder(hero, boss), 34, 2.1);
    for (const goon of this.runners)
      goon.goTo(this.awayFrom(hero, goon, 1.3), 0.8, true);
    yield* follow(1.5);
    this.staring = false;
    goon5.goTo(point(WAIT_PLACES.goon5!), 5.0);
    yield* follow(0.25);
    goon2.goTo(point(WAIT_PLACES.goon2!), 4.8);
    yield* follow(0.35);
    boss.goTo(point(BOSS_TURNS), 4.7);

    // From the road: they come running
    this.film(
      {
        from: new THREE.Vector3(-1.7, 1.25, 8.2),
        to: new THREE.Vector3(-1.5, 1.3, 8.7),
        look: new THREE.Vector3(3.4, 0.95, 2.2),
      },
      44,
      1.6,
    );
    yield* follow(1.5);

    // He stops and turns round once more
    this.film(this.faceOf(boss.root.position, point(BOSS_TURNS), hero, 1.3), 34, 5);
    yield* this.arrive(boss, 2);
    this.staring = true;
    this.wantsToPoint = true;
    boss.setFace("browSad", 0);
    boss.setFace("browDown", 1);
    boss.setFace("sneer", 0.7);
    yield* follow(0.55);
    yield* this.say(boss, "threat");

    // Shanto does not care
    this.film(this.faceOf(null, hero.root.position, boss, 0.62), 30, 3);
    yield* follow(0.7);
    this.wantsToPoint = false;
    yield* this.say(hero, "answer");
    yield* follow(0.6);

    // They are gone
    this.staring = false;
    const far: [Enemy, Vec][] = [
      [boss, [0.6, 0, 4.6]],
      [goon2, [-0.8, 0, 6.4]],
      [goon5, [0.5, 0, 8]],
    ];
    for (const [goon, at] of far) {
      goon.root.position.set(...at);
      goon.goTo(new THREE.Vector3(at[0] * 0.5, 0, 60), 4.6 + at[2] * 0.02);
      goon.turnTowards(new THREE.Vector3(at[0] * 0.5, 0, 60), 0);
    }
    this.film(this.overShoulder(hero, null), 42, 5);
    yield* follow(3.6);
  }

  private *arrive(goon: Enemy, most: number): Story {
    while (!goon.hasArrived && most > 0) most -= yield;
  }

  private *say(who: Character, words: Words): Story {
    const { file, name, text, length } = LAST_WORDS[words];
    AudioManager.get().playVoice(file);
    this.speaker = { who, words, time: 0 };
    this.show({ line: { name, text } });
    yield* wait(length + 0.2);
    this.speaker = null;
    this.show({ line: null });
  }

  private film(
    camera: Pick<Shot, "from" | "to" | "look">,
    fov: number,
    length: number,
  ): void {
    this.shot = { ...camera, fov, length };
    this.shotTime = 0;
  }

  private awayFrom(
    hero: Character,
    goon: Character,
    metres: number,
  ): THREE.Vector3 {
    const at = goon.root.position;
    return new THREE.Vector3()
      .subVectors(at, hero.root.position)
      .setLength(metres)
      .add(at);
  }

  /** Behind Shanto, looking at them (or, with nobody given, down the road). */
  private overShoulder(hero: Character, them: Character | null) {
    const at = hero.root.position;
    const look = them
      ? them.root.position.clone().setY(1.15)
      : new THREE.Vector3(0.1, 1.05, 15);
    const line = new THREE.Vector3().subVectors(look, at).setY(0).normalize();
    const right = new THREE.Vector3(-line.z, 0, line.x);
    const from = at
      .clone()
      .addScaledVector(line, them ? -1.5 : -2.3)
      .addScaledVector(right, them ? 0.75 : 0.95);
    from.y = them ? 1.72 : 1.75;
    const to = from.clone().addScaledVector(line, them ? 0.25 : -0.5);
    return { from, to, look };
  }

  /** The face of someone standing at a place and looking at another. */
  private faceOf(
    from: THREE.Vector3 | null,
    at: THREE.Vector3,
    to: Character,
    aside: number,
  ) {
    const line = new THREE.Vector3()
      .subVectors(to.root.position, at)
      .setY(0)
      .normalize();
    const right = new THREE.Vector3(-line.z, 0, line.x);
    // stay on the side he comes from, so he runs into the picture
    const side = from && right.dot(from.clone().sub(at)) < 0 ? 1 : -1;
    const camera = at
      .clone()
      .addScaledVector(line, 1.75)
      .addScaledVector(right, side * aside);
    camera.y = 1.52;
    return {
      from: camera,
      to: camera.clone().addScaledVector(line, -0.18),
      look: at.clone().setY(1.5),
    };
  }

  /** After everybody moved: looks, mouths and the camera. */
  finish(dt: number): void {
    this.time += dt;
    this.pointing = THREE.MathUtils.damp(
      this.pointing,
      this.wantsToPoint ? 1 : 0,
      9,
      dt,
    );
    const heroEyes = this.hero.pose.worldPosition("Head").clone();
    const bossEyes = this.boss.pose.worldPosition("Head").clone();
    this.hero.pose.lookAt(bossEyes, this.hero.root.rotation.y, 0.7);
    if (this.staring)
      for (const goon of this.runners)
        if (!goon.isRunning)
          goon.pose.lookAt(heroEyes, goon.root.rotation.y, 0.8);
    this.point(heroEyes);
    for (const who of [this.boss, this.hero]) this.speak(who, dt);
    this.moveCamera(dt);
  }

  /** The boss stretches his arm at Shanto and shakes his finger with the words. */
  private point(target: THREE.Vector3): void {
    if (this.pointing < 0.02) return;
    const { pose, root } = this.boss;
    const s = Math.sin(root.rotation.y);
    const c = Math.cos(root.rotation.y);
    const right = new THREE.Vector3(-c, 0, s);
    const shoulder = pose.worldPosition("RightArm");
    const line = target.clone().sub(shoulder).normalize();
    const shake = Math.sin(this.time * 13) * (this.speaker ? 0.035 : 0);
    const hand = shoulder
      .clone()
      .addScaledVector(line, 0.47)
      .addScaledVector(right, 0.05);
    hand.y += 0.03 + shake;
    const elbow = right.clone().setY(-0.8).normalize();
    pose.reach("Right", hand, elbow, this.pointing);
    pose.aimHand(
      "Right",
      { fingers: line, palm: new THREE.Vector3(-right.x, -0.6, -right.z) },
      this.pointing,
    );
    pose.pointFinger("Right", this.pointing);
  }

  private speak(who: Character, dt: number): void {
    let open = 0;
    let shape = 0;
    if (this.speaker?.who === who) {
      const data = voiceShapes[LAST_WORDS[this.speaker.words].shapes];
      const i = Math.floor(this.speaker.time * 30);
      open = (data.open[i] ?? 0) / 100;
      shape = (data.shape[i] ?? 0) / 100;
      this.speaker.time += dt;
    }
    const jaw = THREE.MathUtils.damp(this.mouth.get(who) ?? 0, open, 28, dt);
    this.mouth.set(who, jaw);
    who.setFace("jawOpen", jaw * 0.5);
    who.setFace("wide", Math.max(0, shape) * jaw * 0.6);
    who.setFace("pucker", Math.max(0, -shape) * jaw * 0.7);
  }

  private moveCamera(dt: number): void {
    const { shot, game } = this;
    if (!shot) return;
    this.shotTime += dt;
    const k = smoothstep(0, 1, this.shotTime / shot.length);
    const drift = (seed: number) =>
      (noise(this.time * 0.8 + seed, seed) - 0.5) * 0.014;
    game.camera.position.lerpVectors(shot.from, shot.to, k);
    game.camera.position.x += drift(11);
    game.camera.position.y += drift(23);
    game.camera.lookAt(shot.look);
    game.setLens(shot.fov);
    game.focusPicture(shot.look);
  }
}

function point(at: Vec): THREE.Vector3 {
  return new THREE.Vector3(...at);
}
