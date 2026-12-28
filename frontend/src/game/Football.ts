import * as THREE from "three";
import { AudioManager } from "../audio/AudioManager";
import type { Extra } from "../engine/AssetLoader";
import type { Game } from "../engine/Game";
import { Character } from "../entities/Character";
import { GOAL, PITCH } from "../world/valopur/schoolyard";
import { keepApart, loudness, turn, walk, wayTo } from "./steer";

const BALL = 0.115;
const RUN = 3.7;
const WALK = 1.35;
/** The ball does not leave the yard of the school. */
const YARD = { x0: -19.6, x1: 15.9, z0: -74.6, z1: -30.8 };
/** Shouts and laughter of the children, from the middle of the field. */
const NOISE = "kids-play.mp3";
const MIDDLE = new THREE.Vector3(0, 1, PITCH.z);
/** Nobody plays while Shanto is farther away. */
const FAR = 120;

interface Boy {
  body: Character;
  /** 1 plays towards larger z, -1 towards smaller. */
  team: 1 | -1;
  /** His usual place: across the pitch, and from his own goal (0) to the other (1). */
  place: [across: number, ahead: number];
  keeper: boolean;
  /** Seconds until he can touch the ball again. */
  wait: number;
  /** Seconds the kick still takes. */
  kicking: number;
}

const SQUAD: [who: Extra, team: 1 | -1, across: number, ahead: number][] = [
  ["chele3", 1, 0, 0.03],
  ["chele1", 1, -0.5, 0.4],
  ["chele1", 1, 0.45, 0.55],
  ["chele3", -1, 0, 0.03],
  ["chele2", -1, -0.45, 0.42],
  ["chele2", -1, 0.5, 0.58],
];

/**
 * The boys' football match on the school field. The ball rolls and bounces by itself;
 * Shanto can kick it too, simply by running into it.
 */
export class Football {
  readonly bodies: Character[] = [];
  readonly ball: THREE.Mesh;
  private readonly speed = new THREE.Vector3();
  private readonly boys: Boy[] = [];
  private readonly game: Game;
  /** Seconds the joy about a goal still lasts, and the team that is glad. */
  private joy = 0;
  private glad: 1 | -1 = 1;
  /** After a goal everybody goes back to his place. */
  private back = 0;
  private readonly heroWas = new THREE.Vector3();
  private readonly heroSpeed = new THREE.Vector3();
  private heroWait = 0;
  private readonly aim = new THREE.Vector3();
  private readonly axis = new THREE.Vector3();
  private readonly spin = new THREE.Quaternion();

  private constructor(game: Game) {
    this.game = game;
    this.ball = new THREE.Mesh(
      new THREE.SphereGeometry(BALL, 24, 16),
      new THREE.MeshStandardMaterial({ map: leather(), roughness: 0.5 }),
    );
    this.ball.castShadow = this.ball.receiveShadow = true;
    this.ball.position.set(PITCH.x, BALL, PITCH.z);
    game.scene.add(this.ball);
  }

  static async start(game: Game): Promise<Football> {
    const match = new Football(game);
    await Promise.all(
      SQUAD.map(async ([who, team, across, ahead], i) => {
        const body = new Character({
          model: `extras/${who}`,
          height: 1.36 + ((i * 7) % 5) * 0.03,
        });
        await game.addCharacter(body, ["walk", "run", "shoot", "cheer"]);
        const boy: Boy = {
          body,
          team,
          place: [across, ahead],
          keeper: ahead < 0.1,
          wait: 0,
          kicking: 0,
        };
        match.home(boy, match.aim);
        body.root.position.copy(match.aim);
        body.root.rotation.y = team === 1 ? 0 : Math.PI;
        body.setAnimationTime(i * 0.7);
        match.bodies.push(body);
        match.boys.push(boy);
      }),
    );
    return match;
  }

  /** At night, or when the field is needed, nobody plays, and the ball is at home. */
  setPlaying(on: boolean): void {
    this.ball.visible = on;
    if (!on) AudioManager.get().playNearby(NOISE, 0);
  }

  /** hero = where Shanto is, or null while he is busy elsewhere. */
  update(dt: number, hero: THREE.Vector3 | null): void {
    const { ball } = this;
    const ear = this.game.camera.position;
    AudioManager.get().playNearby(NOISE, loudness(ear, MIDDLE, 58) * 0.7);
    if (ear.distanceTo(ball.position) > FAR || dt <= 0) return;
    if (hero) this.heroTouch(hero, dt);
    this.roll(dt);
    if (this.joy > 0) this.celebrate(dt);
    else this.play(dt);
    keepApart(this.bodies, 0.55);
  }

  private play(dt: number): void {
    this.back = Math.max(0, this.back - dt);
    const { position: ball } = this.ball;
    for (const team of [1, -1] as const) {
      let first: Boy | null = null;
      let best = Infinity;
      for (const boy of this.boys) {
        if (boy.team !== team || (boy.keeper && !this.near(boy, 5))) continue;
        const d = boy.body.root.position.distanceTo(ball);
        if (d < best) [best, first] = [d, boy];
      }
      for (const boy of this.boys)
        if (boy.team === team)
          this.act(boy, boy === first && this.back === 0, dt);
    }
    this.watchGoals();
  }

  private near({ team }: Boy, metres: number): boolean {
    const own = PITCH.z - team * PITCH.long;
    const { x, z } = this.ball.position;
    return Math.hypot(x - PITCH.x, z - own) < metres;
  }

  private act(boy: Boy, chases: boolean, dt: number): void {
    const { body } = boy;
    const at = body.root.position;
    const ball = this.ball.position;
    boy.wait = Math.max(0, boy.wait - dt);
    if (boy.kicking > 0) {
      boy.kicking -= dt;
      return;
    }
    const goalZ = PITCH.z + boy.team * PITCH.long;
    if (chases) {
      // run to the side of the ball that is away from the other goal
      this.aim.set(PITCH.x - ball.x, 0, goalZ - ball.z).normalize();
      const meet = Math.min(0.6, at.distanceTo(ball) / RUN);
      const x = ball.x + this.speed.x * meet;
      const z = ball.z + this.speed.z * meet;
      const d = Math.hypot(ball.x - at.x, ball.z - at.z);
      if (d < 0.62 && ball.y < 0.7 && boy.wait === 0) {
        this.kick(boy, goalZ);
        return;
      }
      const behind = d > 1.4 ? 0.45 : 0.15;
      this.go(boy, x - this.aim.x * behind, z - this.aim.z * behind, RUN, dt);
      return;
    }
    this.home(boy, this.aim);
    if (this.back === 0) {
      if (boy.keeper)
        this.aim.x = THREE.MathUtils.clamp(
          ball.x,
          PITCH.x - GOAL.half + 0.4,
          PITCH.x + GOAL.half - 0.4,
        );
      else {
        this.aim.x += (ball.x - this.aim.x) * 0.3;
        this.aim.z += (ball.z - this.aim.z) * 0.5;
      }
    }
    const off = Math.hypot(this.aim.x - at.x, this.aim.z - at.z);
    if (off < (boy.keeper ? 0.35 : 1.1)) {
      turn(body, wayTo(at, ball), dt, 6);
      walk(body, 0, dt);
    } else
      this.go(boy, this.aim.x, this.aim.z, off > 3.5 ? RUN * 0.92 : WALK, dt);
  }

  private go(boy: Boy, x: number, z: number, pace: number, dt: number): void {
    const { body } = boy;
    turn(body, wayTo(body.root.position, { x, z }), dt, 9);
    walk(body, pace, dt);
  }

  private kick(boy: Boy, goalZ: number): void {
    const { body, team, keeper } = boy;
    const ball = this.ball.position;
    const at = body.root.position;
    const far = Math.abs(goalZ - ball.z);
    const rival = this.boys.some(
      (b) => b.team !== team && b.body.root.position.distanceTo(at) < 2,
    );
    const mate = this.boys.find(
      (b) => b.team === team && b !== boy && !b.keeper,
    )!;
    boy.wait = 0.45;
    let strength: number;
    let lift = 0;
    if (keeper) {
      this.aim.set(PITCH.x + (Math.random() - 0.5) * 12, 0, PITCH.z);
      strength = 10;
      lift = 4;
    } else if (far < 8.5) {
      this.aim.set(PITCH.x + (Math.random() - 0.5) * GOAL.half * 3, 0, goalZ);
      strength = 9.5;
      lift = Math.random() * 2.6;
    } else if (rival && Math.random() < 0.6) {
      this.aim.copy(mate.body.root.position);
      this.aim.z += team * 2;
      strength = 3.4 + this.aim.distanceTo(ball) * 0.42;
      lift = 0.6;
    } else {
      // a small touch, he keeps running after it
      this.aim.set(
        ball.x + (PITCH.x - ball.x) * 0.3 + (Math.random() - 0.5) * 2.5,
        0,
        ball.z + team * 5,
      );
      strength = 4.6;
    }
    this.aim.sub(ball).setY(0).normalize();
    this.speed.copy(this.aim).multiplyScalar(strength).setY(lift);
    if (strength > 5) {
      body.root.rotation.y = Math.atan2(this.aim.x, this.aim.z);
      body.play("shoot", 0.08, true, true);
      // the foot meets the ball in the middle of the movement
      body.setAnimationTime(0.24);
      body.setAnimationSpeed(1.2);
      boy.kicking = 0.42;
    }
    this.thump(strength / 10);
  }

  private thump(strength: number): void {
    const near = loudness(this.game.camera.position, this.ball.position, 45);
    if (near * strength > 0.02)
      AudioManager.get().playEffect("ball.mp3", Math.min(1, near * strength));
  }

  /** Whoever runs into the ball kicks it. */
  private heroTouch(hero: THREE.Vector3, dt: number): void {
    this.heroSpeed
      .subVectors(hero, this.heroWas)
      .setY(0)
      .divideScalar(dt)
      .clampLength(0, 7);
    this.heroWas.copy(hero);
    this.heroWait = Math.max(0, this.heroWait - dt);
    const { position } = this.ball;
    const d = Math.hypot(position.x - hero.x, position.z - hero.z);
    const pace = this.heroSpeed.length();
    if (d > 0.5 || position.y - hero.y > 0.9 || this.heroWait > 0) return;
    if (pace < 0.4) {
      // it bounces off his legs
      this.aim.subVectors(position, hero).setY(0).normalize();
      const into = this.speed.dot(this.aim);
      if (into < 0) this.speed.addScaledVector(this.aim, -1.4 * into);
      return;
    }
    this.heroWait = 0.3;
    const runs = pace > 3;
    this.speed
      .copy(this.heroSpeed)
      .multiplyScalar(runs ? 1.75 : 1.5)
      .setY(runs ? 2.2 : 0);
    this.thump(runs ? 1 : 0.4);
  }

  private roll(dt: number): void {
    const { position, quaternion } = this.ball;
    const { speed } = this;
    const floor = this.game.groundAt(position.x, position.z) + BALL;
    const air = position.y > floor + 0.02 || speed.y > 0.3;
    if (air) speed.y -= 9.8 * dt;
    else {
      const pace = Math.hypot(speed.x, speed.z);
      const slower = Math.max(0, pace - (0.9 + pace * 0.35) * dt);
      const k = pace > 1e-3 ? slower / pace : 0;
      speed.x *= k;
      speed.z *= k;
      speed.y = 0;
    }
    position.addScaledVector(speed, dt);
    if (position.y < floor) {
      position.y = floor;
      if (speed.y < -1) {
        this.thump(Math.min(0.5, -speed.y / 14));
        speed.y *= -0.55;
        speed.x *= 0.86;
        speed.z *= 0.86;
      } else speed.y = 0;
    }
    // walls, posts and people of stone throw it back
    const { x, y, z } = position;
    position.x = THREE.MathUtils.clamp(x, YARD.x0, YARD.x1);
    position.z = THREE.MathUtils.clamp(z, YARD.z0, YARD.z1);
    this.game.world.resolve(position, BALL);
    position.y = y;
    this.aim.set(position.x - x, 0, position.z - z);
    if (this.aim.lengthSq() > 1e-8) {
      this.aim.normalize();
      const into = speed.dot(this.aim);
      if (into < 0) speed.addScaledVector(this.aim, -1.5 * into);
    }
    // it turns as it rolls
    this.axis.set(speed.z, 0, -speed.x);
    const pace = this.axis.length();
    if (pace > 0.01) {
      this.spin.setFromAxisAngle(this.axis.divideScalar(pace), (pace * dt) / BALL);
      quaternion.premultiply(this.spin);
    }
  }

  private watchGoals(): void {
    if (this.back > 0) return;
    const { x, y, z } = this.ball.position;
    if (Math.abs(x - PITCH.x) > GOAL.half || y > GOAL.high) return;
    const over = Math.abs(z - PITCH.z) - PITCH.long;
    if (over < 0.1 || over > 1.2) return;
    this.glad = z > PITCH.z ? 1 : -1;
    this.joy = 3.6;
    const near = loudness(this.game.camera.position, this.ball.position, 70);
    if (near > 0.02) AudioManager.get().playEffect("kids-goal.mp3", near);
  }

  private celebrate(dt: number): void {
    this.joy -= dt;
    this.boys.forEach(({ body, team, keeper }) => {
      const glad = team === this.glad && !keeper;
      if (glad) {
        body.play("cheer", 0.3);
        body.setAnimationSpeed(1);
        body.going = 0;
      } else walk(body, 0, dt);
    });
    if (this.joy > 0) return;
    // the keeper throws the ball back to the middle
    const { position } = this.ball;
    this.speed.set(PITCH.x - position.x, 0, PITCH.z - position.z);
    const far = this.speed.length();
    this.speed.normalize().multiplyScalar(far * 0.62).setY(3.5);
    this.back = 4;
  }

  /** His place on the pitch. */
  private home({ team, place }: Boy, out: THREE.Vector3): void {
    const [across, ahead] = place;
    out.set(
      PITCH.x + across * PITCH.wide,
      0,
      PITCH.z + team * (ahead * 2 - 1) * PITCH.long,
    );
  }

  dispose(): void {
    AudioManager.get().playNearby(NOISE, 0);
    this.ball.geometry.dispose();
    const material = this.ball.material as THREE.MeshStandardMaterial;
    material.map?.dispose();
    material.dispose();
  }
}

/** White leather with the dark patches of an old football, a little dirty. */
function leather(): THREE.Texture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const c = canvas.getContext("2d")!;
  const image = c.createImageData(512, 256);
  // the middles of the twelve patches: corners of an icosahedron
  const g = (1 + Math.sqrt(5)) / 2;
  const patches: THREE.Vector3[] = [];
  for (const a of [-1, 1])
    for (const b of [-g, g])
      patches.push(
        new THREE.Vector3(0, a, b).normalize(),
        new THREE.Vector3(a, b, 0).normalize(),
        new THREE.Vector3(b, 0, a).normalize(),
      );
  const p = new THREE.Vector3();
  for (let y = 0; y < 256; y++)
    for (let x = 0; x < 512; x++) {
      p.setFromSphericalCoords(1, ((y + 0.5) / 256) * Math.PI, (x / 512) * Math.PI * 2);
      const near = Math.max(...patches.map((m) => m.dot(p)));
      const dark = near > 0.945;
      const seam = Math.abs(near - 0.945) < 0.006;
      const dirt = 0.9 + 0.1 * Math.sin(x * 0.07) * Math.sin(y * 0.09 + x * 0.03);
      const v = (dark ? 34 : seam ? 120 : 226) * dirt;
      image.data.set([v, v * 0.97, v * 0.9, 255], (y * 512 + x) * 4);
    }
  c.putImageData(image, 0, 0);
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
