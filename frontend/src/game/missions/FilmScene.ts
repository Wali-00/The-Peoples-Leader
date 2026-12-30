import * as THREE from "three";
import type { ClipName } from "../../engine/AssetLoader";
import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Mood } from "../../entities/Face";
import type { Player } from "../../entities/Player";
import type { Point } from "../../world/valopur/plan";
import { Gestures } from "../Gestures";
import { ShopVisit, type Screen } from "../ShopVisit";
import type { Townsfolk } from "../Townsfolk";
import { useMissions } from "../missionStore";
import { turn, walk, wayTo } from "../steer";
import { type Story, wait } from "../story";
import { Film } from "./Film";
import { QuietHands } from "./QuietHands";
import { eyesOf } from "./body";

/** Metres per second. */
const PACE = 1.2;

/** Somebody or something that one can look at. */
type Seen = Character | THREE.Vector3;

/** Somebody who plays in the film beside Shanto. */
export interface Other {
  body: Character;
  /** He keeps his place and his hands. */
  seated: boolean;
  /** Afterwards he is not at home, but stays where the film has left him. */
  stays?: boolean;
  /** He does not live in the village; the mission itself has brought him here. */
  stranger?: boolean;
}

/** What somebody does in the film just now. */
interface Actor {
  /** null = he sits, or he keeps his hands still. */
  gestures: Gestures | null;
  /** Where his hands are while he listens. */
  quiet: QuietHands;
  /** He talks without his hands. */
  still: boolean;
  /** He walks there. */
  goal: THREE.Vector3 | null;
  /** So fast he goes there. */
  pace: number;
  /** He turns his body to it when he stands. */
  faces: Seen | null;
  /** He turns his head to it. */
  looks: Seen | null;
  /** Where he really looks: his head follows a little later. */
  gaze: THREE.Vector3 | null;
  /** Seconds he still does something with his whole body. */
  busy: number;
  /** He lies or sits on the ground. */
  lies: boolean;
  /** He goes with bent knees. */
  creeps: boolean;
}

/** Everybody at the beginning of a film. */
const NOTHING = { still: false, goal: null, pace: PACE, faces: null, looks: null, gaze: null, busy: 0, lies: false, creeps: false };

const placeOf = (seen: Seen) => (seen instanceof THREE.Vector3 ? seen : seen.root.position);

/**
 * A short film with several people in the village. The story says who goes where and who
 * looks at whom; walking, heads and talking hands are done here.
 */
export abstract class FilmScene extends ShopVisit {
  protected readonly folk: Townsfolk;
  protected readonly film: Film;
  private readonly cast = new Map<Character, Actor>();
  private readonly others: Other[];

  constructor(
    game: Game,
    hero: Player,
    screen: Screen,
    mark: THREE.Vector3,
    letter: string,
    folk: Townsfolk,
    others: Other[],
  ) {
    super(game, hero, screen, mark, letter);
    this.folk = folk;
    this.others = others;
    this.film = new Film(game, screen, [hero, ...others.map(({ body }) => body)]);
    for (const { body, seated } of [{ body: hero as Character, seated: false }, ...others])
      this.cast.set(body, {
        gestures: seated ? null : new Gestures(body),
        quiet: new QuietHands(body),
        ...NOTHING,
      });
  }

  // ---- the beginning and the end ----

  /** The picture turns black; now everybody can be put into his place. */
  protected *open(): Story {
    const { screen, folk } = this;
    this.holdsHero = true;
    screen.set({ part: "busy", shop: this.name, hint: null, black: true });
    this.halt();
    for (let t = 0, dt = 0; t < 0.5; t += dt) {
      dt = yield;
      // from a jump he still comes down; on his bicycle he sits
      if (!this.hero.lying) this.hero.stand(dt, null, false);
    }
    this.settle();
    this.hero.compose();
    this.holdsCamera = true;
    screen.set({ film: true });
    for (const { body } of this.others) folk.act(body, true);
    for (const actor of this.cast.values()) {
      Object.assign(actor, NOTHING);
      actor.quiet.on = actor.quiet.camera = false;
      actor.quiet.atOnce();
    }
  }

  /** The film begins, and the picture is not black yet. */
  protected halt(): void {
    this.hero.stand(0, null, false);
  }

  /** Now it is black. */
  protected settle(): void {
    // he has come on foot
  }

  /** Black again; the next step of the mission begins, and the player has Shanto back. */
  protected *close(at: Point, turned: number): Story {
    const { hero, game, screen, folk, film } = this;
    screen.set({ black: true });
    yield* wait(0.55);
    film.end();
    for (const { body, stays, stranger } of this.others) {
      folk.act(body, false);
      if (!stays && !stranger) folk.bringHome(body);
    }
    this.tidy();
    hero.root.position.copy(this.on(at));
    hero.root.rotation.y = turned;
    hero.compose();
    this.holdsCamera = false;
    game.setLens(50);
    game.cameraBehindHero();
    this.goOn();
    yield* wait(0.3);
    screen.set({ black: false, film: false, part: "walk", shop: null });
    this.holdsHero = false;
  }

  /** What the end of the film means for the mission: usually its next step. */
  protected goOn(): void {
    useMissions.getState().advance();
  }

  /** Behind the black picture at the end: whatever only this film has used. */
  protected abstract tidy(): void;

  // ---- what the story says ----

  protected on([x, z]: Point): THREE.Vector3 {
    return new THREE.Vector3(x, this.hero.ground(x, z), z);
  }

  /** Somebody is there at once; only behind a black picture or a cut. */
  protected put(who: Character, at: Point, turned: number): void {
    const stranger = this.others.find(({ body }) => body === who)?.stranger;
    if (who !== this.hero && !stranger) this.folk.call(who);
    who.root.position.copy(this.on(at));
    who.root.rotation.y = turned;
    who.going = 0;
    const actor = this.cast.get(who)!;
    actor.goal = actor.gaze = null;
  }

  /** pace: metres per second; from about 3 on he runs, but not Shanto. */
  protected send(who: Character, to: Point, pace = PACE): void {
    const actor = this.cast.get(who)!;
    actor.goal = this.on(to);
    actor.pace = pace;
  }

  protected walks(who: Character): boolean {
    return this.goalOf(who) !== null;
  }

  protected goalOf(who: Character): THREE.Vector3 | null {
    return this.cast.get(who)!.goal;
  }

  /** Nobody shall hear him: he goes with bent knees. */
  protected creeps(who: Character, on: boolean): void {
    this.cast.get(who)!.creeps = on;
  }

  /** He turns to somebody, body and head. */
  protected face(who: Character, to: Seen): void {
    this.cast.get(who)!.faces = to;
    this.look(who, to);
  }

  /** Only his head turns. */
  protected look(who: Character, to: Seen | null): void {
    this.cast.get(who)!.looks = to;
  }

  /** Once he does something with his whole body, e.g. a push; then he stands again. */
  protected perform(who: Character, clip: ClipName, seconds: number): void {
    const actor = this.cast.get(who)!;
    actor.goal = null;
    actor.busy = seconds;
    who.play(clip, 0.12, true, true);
    who.setAnimationSpeed(1);
  }

  /** He lies or sits as he is, and the film leaves his body alone. */
  protected lies(who: Character): void {
    this.cast.get(who)!.lies = true;
  }

  /** He sits on a chair or a bench, and the film leaves his body alone. */
  protected sit(who: Character, at: Point, turned: number): void {
    this.put(who, at, turned);
    who.play("sit", 0);
    this.lies(who);
  }

  /** He is on his feet again. */
  protected stands(who: Character): void {
    this.cast.get(who)!.lies = false;
  }

  protected still(who: Character): void {
    this.cast.get(who)!.still = true;
  }

  /** While he is silent his hands are together in front of him, or round the camera there. */
  protected fold(who: Character, camera = false): void {
    const { quiet } = this.cast.get(who)!;
    quiet.on = true;
    quiet.camera = camera;
    quiet.atOnce();
  }

  protected unfold(who: Character): void {
    this.cast.get(who)!.quiet.on = false;
  }

  protected feel(mood: Mood, ...who: Character[]): void {
    for (const one of who) this.film.feel(one, mood);
  }

  // ---- every frame ----

  override update(dt: number, free: boolean): boolean {
    const runs = super.update(dt, free);
    if (runs && this.holdsCamera) for (const [body, actor] of this.cast) this.move(body, actor, dt);
    return runs;
  }

  private move(body: Character, actor: Actor, dt: number): void {
    const { goal, faces } = actor;
    const { position } = body.root;
    const hero = body === this.hero;
    if (actor.lies) return;
    if (actor.busy > 0) {
      actor.busy -= dt;
      if (actor.busy <= 0) body.play("idle", 0.3);
      return;
    }
    if (!goal) {
      if (hero) {
        if (body.animation === "walk") body.play("idle", 0.3);
        body.setAnimationSpeed(1);
      } else if (actor.gestures) walk(body, 0, dt, false, actor.creeps ? "sneak" : "walk");
      if (faces && actor.gestures) turn(body, wayTo(position, placeOf(faces)), dt, 5);
      return;
    }
    const left = goal.clone().sub(position).setY(0);
    const far = left.length();
    // the last steps are slower
    const pace = Math.min(actor.pace, 0.35 + far * 1.6);
    turn(body, wayTo(position, goal), dt, 6);
    if (hero) {
      body.play("walk", 0.25);
      body.setAnimationSpeed(0.72 * (pace / PACE));
    } else walk(body, pace, dt, true, actor.creeps ? "sneak" : "walk");
    const metres = Math.min((hero ? pace : body.going) * dt, far);
    position.addScaledVector(left.normalize(), metres);
    position.y = this.hero.ground(position.x, position.z);
    if (far - metres < 0.02) actor.goal = null;
  }

  turnCamera(): void {
    // the film has its own camera
  }

  finish(dt: number): void {
    if (!this.running || !this.holdsCamera) return;
    const { film } = this;
    for (const [body, actor] of this.cast) {
      this.turnHead(body, actor, dt);
      const open = actor.still ? null : film.heard(body);
      if (actor.busy <= 0 && !actor.lies) actor.gestures?.update(dt, open, film.moodOf(body));
      actor.quiet.update(dt, actor.gestures, actor.goal !== null || actor.busy > 0);
    }
    this.hands(dt);
    film.finish(dt);
  }

  private turnHead(body: Character, actor: Actor, dt: number): void {
    if (!actor.looks) return;
    const at = actor.looks instanceof THREE.Vector3 ? actor.looks : eyesOf(actor.looks);
    actor.gaze ??= at.clone();
    actor.gaze.lerp(at, 1 - Math.exp(-5 * dt));
    body.pose.lookAt(actor.gaze, body.root.rotation.y, actor.goal ? 0.45 : 0.8);
  }

  /** What hands do in this film besides talking. */
  protected abstract hands(dt: number): void;
}

/** How far something is that somebody does or does not do, 0..1; it never jumps. */
export class Action {
  on = false;
  far = 0;

  update(dt: number, quick = 5): number {
    this.far = THREE.MathUtils.damp(this.far, this.on ? 1 : 0, quick, dt);
    return this.far;
  }

  stop(): void {
    this.on = false;
    this.far = 0;
  }
}
