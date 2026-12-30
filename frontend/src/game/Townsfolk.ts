import * as THREE from "three";
import type { CharacterId, ClipName } from "../engine/AssetLoader";
import type { Game } from "../engine/Game";
import { Character } from "../entities/Character";
import { ROAD_Z, smoothLine } from "../world/valopur/plan";
import type { ValopurWorld } from "../world/valopur/ValopurWorld";
import { Boatman } from "./Boatman";
import { Chatter } from "./Chatter";
import { Football } from "./Football";
import type { Hosts } from "./Pillion";
import { TagGame } from "./TagGame";
import { Traffic } from "./Traffic";
import { Ward } from "./Ward";
import { turn, walk, wayTo } from "./steer";
import {
  SOUTH,
  STANDING,
  STROLLS,
  type Stroll,
  type Villager,
  WALKING,
  type Walking,
} from "./villagers";

/** Nobody comes closer than this to somebody else, in metres. */
const ROOM = 0.62;
/** The road goes on behind the last shop; there they turn round, far from the eye. */
const FAR = 44;
/** From here on people notice Shanto. */
const GLANCE = 3.6;
/** So wide a way they go round the bicycle. */
const CLEAR = 1.05;
/** And so wide round somebody who stands or comes along there. */
const BERTH = 0.8;
/** He looks so far ahead for them. */
const SIGHT = 2.6;
/** Where a customer stands in front of the goods, from the middle of the road. */
const COUNTER = 5;

interface Walker {
  body: Character;
  plan: Walking;
  way: 1 | -1;
  /** Seconds he still stands at a shop. */
  rest: number;
  /** The stop he walks to or stands at now. */
  stop: number | null;
  /** The stop he has just left, so he does not turn back to it. */
  done: number | null;
}

/** Somebody who walks along the lanes. */
interface Stroller {
  body: Character;
  plan: Stroll;
  path: THREE.CatmullRomCurve3;
  long: number;
  /** Metres gone from the beginning of the path. */
  gone: number;
  way: 1 | -1;
  rest: number;
  /** He goes round something: metres to the left. */
  aside: number;
}

const modelOf = (who: Villager, fine = false): CharacterId =>
  fine || who === "mitu" || who === "farmer" || who === "goon2" ? (who as CharacterId) : `extras/${who}`;

/** Under the earth, where nobody meets him. */
const NOWHERE = new THREE.Vector3(0, -60, 0);

/** Shanto is this far away when somebody he has taken along goes home, in metres. */
const GOES_HOME = 45;

/** Passers-by wait so far outside the place of a film, and so far from everybody who plays in it. */
const WAITS = 1.4;
const ACTOR = 1.9;

/** From here on people are not drawn: out of doors, and in the rooms. */
const SEEN = { outdoor: 85, indoor: 30 };
/** So far away they still throw a shadow. */
const SHADOWS = 32;

/**
 * The people of ভালোপুর. Some stand, sit and talk, others walk along the main road and
 * stop at shops, or go along the lanes; the children play at the school.
 */
export class Townsfolk implements Hosts {
  private readonly bodies: Character[] = [];
  private readonly indoor = new Set<Character>();
  /** They sit on a rickshaw, stand in a boat or lie in a bed: nobody can bump into them. */
  private riding: Character[] = [];
  /** Those who may come onto the road. */
  private onFoot: Character[] = [];
  private readonly walkers: Walker[] = [];
  private readonly strollers: Stroller[] = [];
  /** Those who look up when Shanto comes near, and how much each does now (0..1). */
  private curious: Character[] = [];
  private readonly interest = new Map<Character, number>();
  private readonly face = new THREE.Vector3();
  private football: Football | null = null;
  private tag: TagGame | null = null;
  private traffic: Traffic | null = null;
  private boatman: Boatman | null = null;
  private readonly chatter = new Chatter();
  /** Those who would go along with Shanto on his bicycle. */
  private readonly friends: Character[] = [];
  /** Who has gone along, and where he belongs. onWay = still with Shanto. */
  private readonly away = new Map<
    Character,
    { home: THREE.Vector3; turn: number; onWay: boolean }
  >();
  private readonly way = new THREE.Vector3();
  /** The middle of what `within` has found last. */
  private readonly heart = new THREE.Vector3();
  /** At home they sit. */
  private readonly seated = new Set<Character>();
  /** They play in a film, which moves their heads and hands. */
  private readonly acting = new Set<Character>();
  /** A mission needs them where they are: they do not go home by themselves. */
  private readonly kept = new Set<Character>();
  /** They are in their house, where nobody sees them. */
  private readonly inside = new Set<Character>();
  /** Those who are still up at night, and those who are in bed now. */
  private readonly late = new Set<Character>();
  private readonly asleep = new Set<Character>();
  private night = false;
  /** The field of the school is needed: the children do not play there. */
  private fieldTaken = false;
  /** Nobody drives or walks along the main road just now. */
  private roadClear = false;
  /** Where a film plays just now: whoever comes along waits outside. */
  private stage: { at: THREE.Vector3; room: number } | null = null;
  /** Those whom a mission has brought to the village and moves itself, also villagers who go with them: they are solid. */
  guests: Character[] = [];
  /** Points of things that stand in the way, e.g. of the bicycle. */
  parked: THREE.Vector3[] = [];
  private readonly spot = new THREE.Vector3();
  private readonly game: Game;
  private readonly world: ValopurWorld;
  private readonly frustum = new THREE.Frustum();
  private readonly matrix = new THREE.Matrix4();
  private readonly ball = new THREE.Sphere(undefined, 2.2);

  private ward: Ward | null = null;

  private constructor(game: Game, world: ValopurWorld) {
    this.game = game;
    this.world = world;
  }

  get people(): THREE.Object3D[] {
    return this.bodies.map(({ root }) => root);
  }

  /** Those who usually walk along the earth roads, in the order of STROLLS. */
  get onLanes(): Character[] {
    return STROLLS.map((plan) => this.strollers.find((s) => s.plan === plan)!.body);
  }

  /** The sick people of the health centre. */
  get patients(): Ward {
    return this.ward!;
  }

  static async gather(game: Game, world: ValopurWorld): Promise<Townsfolk> {
    const folk = new Townsfolk(game, world);
    const [football, tag, traffic, boatman, ward] = await Promise.all([
      Football.start(game),
      TagGame.start(game),
      Traffic.start(game, world),
      Boatman.board(game, world),
      Ward.open(game, world),
      ...STANDING.map(async (plan, i) => {
        const { who, height, at, does } = plan;
        const body = Townsfolk.make(who, height, at[0], at[1], plan.fine);
        body.root.position.y = world.ground(at[0], at[1], 1);
        body.root.rotation.y = plan.turn;
        const free = does !== "sits" && !plan.indoor && !plan.works && !plan.called;
        const moves = free || plan.called;
        const clips: ClipName[] = moves ? ["walk", "sit"] : does === "sits" ? ["sit"] : [];
        await game.addCharacter(body, [...clips, ...(plan.more ?? [])]);
        if (free) folk.friends.push(body);
        if (does === "sits") {
          body.play("sit", 0);
          folk.seated.add(body);
        }
        body.setAnimationTime(i * 1.3);
        // Mitu walks through her house in the first mission
        if (plan.indoor || who === "mitu") world.air.follow(body.root);
        if (plan.indoor) folk.indoor.add(body);
        if (plan.late) folk.late.add(body);
        folk.bodies.push(body);
        folk.chatter.add(body, does);
      }),
      ...STROLLS.map((plan, i) => folk.addStroller(plan, i)),
      ...WALKING.map(async (plan, i) => {
        const body = Townsfolk.make(
          plan.who,
          plan.height,
          plan.from,
          ROAD_Z + plan.lane,
        );
        body.root.rotation.y = (plan.way * Math.PI) / 2;
        await game.addCharacter(body, ["walk", "sit"]);
        body.going = plan.pace;
        body.setAnimationTime(i * 0.37);
        if (plan.late) folk.late.add(body);
        folk.bodies.push(body);
        folk.walkers.push({
          body,
          plan,
          way: plan.way,
          rest: 0,
          stop: null,
          done: null,
        });
      }),
    ]);
    folk.football = football;
    folk.tag = tag;
    folk.traffic = traffic;
    folk.boatman = boatman;
    folk.ward = ward;
    folk.onFoot = [...folk.walkers, ...folk.strollers].map(({ body }) => body);
    folk.friends.push(...folk.onFoot);
    folk.curious = [...folk.bodies];
    folk.bodies.push(...football.bodies, ...tag.bodies);
    folk.riding = [...traffic.bodies, boatman.body, ...ward.bodies];
    for (const body of ward.bodies) folk.indoor.add(body);
    const moving = [...folk.onFoot, ...football.bodies, ...tag.bodies, ...traffic.bodies];
    for (const body of [...moving, boatman.body]) folk.chatter.add(body, null);
    folk.chatter.begin();
    return folk;
  }

  private async addStroller(plan: Stroll, i: number): Promise<void> {
    const path = new THREE.CatmullRomCurve3(
      smoothLine(plan.path, 2).map(([x, z]) => new THREE.Vector3(x, 0, z)),
    );
    const long = path.getLength();
    const body = Townsfolk.make(plan.who, plan.height, 0, 0);
    const stroller: Stroller = {
      body,
      plan,
      path,
      long,
      gone: plan.from * long,
      way: 1,
      rest: 0,
      aside: 0,
    };
    path.getPointAt(plan.from, body.root.position);
    await this.game.addCharacter(body, ["walk", "sit"]);
    body.setAnimationTime(i * 0.41);
    if (plan.late) this.late.add(body);
    this.bodies.push(body);
    this.strollers.push(stroller);
  }

  private static make(
    who: Villager,
    height: number,
    x: number,
    z: number,
    fine = false,
  ): Character {
    return new Character({
      model: modelOf(who, fine),
      height,
      position: new THREE.Vector3(x, 0, z),
    });
  }

  /** hero = where Shanto is; he is pushed aside, not walked through. */
  update(dt: number, hero: THREE.Vector3): void {
    for (const w of this.walkers) {
      if (this.away.has(w.body)) continue;
      this.walk(w, dt, hero);
      this.squeezeBy(w.body);
      if (w.rest <= 0) this.traffic?.stepAside(w.body.root.position, dt);
    }
    for (const s of this.strollers) if (!this.away.has(s.body)) this.stroll(s, dt, hero);
    for (const body of this.away.keys()) this.waitThere(body, dt, hero);
    if (!this.night) {
      if (!this.fieldTaken) {
        this.football?.update(dt, hero);
        this.tag?.update(dt);
        this.playAround();
      }
      if (!this.roadClear) this.traffic?.update(dt, this.onFoot, hero);
    }
    this.boatman?.update(dt);
    this.ward?.update(dt);
    this.chatter.update(dt);
    this.hideUnseen();
    this.keepOff(hero, ROOM);
  }

  /**
   * At night only a few are still in the bazaar, and nothing drives. Call it while the picture is black.
   * empty = nobody at all is out of doors, e.g. in a storm.
   */
  setNight(on: boolean, empty = false): void {
    if (on === this.night) return;
    this.night = on;
    if (on && empty) this.inside.add(this.boatman!.body);
    else this.inside.delete(this.boatman!.body);
    this.football?.setPlaying(!on && !this.fieldTaken);
    if (on) this.traffic?.stop();
    if (!on) {
      for (const body of this.asleep) this.bringHome(body);
      this.asleep.clear();
      if (this.fieldTaken) this.clearPitch();
      return;
    }
    this.goToBed(empty);
  }

  /** Only the late ones are out of doors, also after a film has called somebody. */
  goToBed(empty = false): void {
    for (const [body, { onWay }] of this.away) if (!onWay) this.bringHome(body);
    for (const body of this.bodies) {
      if ((this.late.has(body) && !empty) || this.away.has(body)) continue;
      this.hide(body);
      this.asleep.add(body);
    }
  }

  /** A meeting needs the field of the school: the children who play there go home. */
  takeField(on: boolean): void {
    if (on === this.fieldTaken || !this.football) return;
    this.fieldTaken = on;
    if (this.night) {
      // in the morning they come back
      if (!on) for (const body of this.children) this.asleep.add(body);
      return;
    }
    this.football.setPlaying(!on);
    if (on) this.clearPitch();
    else for (const body of this.children) this.bringHome(body);
  }

  /** All who play on the field of the school. */
  private get children(): Character[] {
    return [...this.football!.bodies, ...this.tag!.bodies];
  }

  private clearPitch(): void {
    for (const body of this.children) this.hide(body);
  }

  /** A film or a fight needs the main road for itself. Call it while the picture is black. */
  clearRoad(on: boolean): void {
    if (on === this.roadClear) return;
    this.roadClear = on;
    if (on) this.traffic?.stop();
    for (const body of this.onFoot) {
      if (!on) this.bringHome(body);
      else if (!this.away.get(body)?.onWay) this.hide(body);
    }
  }

  /** Moves a point away from everybody who stands or walks nearer than this. */
  private keepOff(at: THREE.Vector3, room: number): void {
    for (const body of this.bodies)
      if (!this.away.get(body)?.onWay && !this.inside.has(body)) this.push(at, body, room);
    for (const body of this.guests) this.push(at, body, room);
  }

  private push(at: THREE.Vector3, body: Character, room: number): void {
    const d = this.way.subVectors(at, body.root.position);
    if (Math.abs(d.y) > 1.2) return;
    const far = d.setY(0).length();
    if (far < room && far > 1e-4) at.addScaledVector(d, (room - far) / far);
  }

  /** Nobody on the road walks through somebody else: he is pushed past him. */
  private squeezeBy(body: Character): void {
    for (const other of [...this.bodies, ...this.guests])
      if (other !== body && !this.inside.has(other)) this.push(body.root.position, other, ROOM);
  }

  /** The children who play on the school field run round everybody else, and round a film. */
  private playAround(): void {
    const { hero } = this.game;
    for (const { bodies } of [this.tag!, this.football!])
      for (const child of bodies) {
        if (this.away.has(child) || this.acting.has(child)) continue;
        const at = child.root.position;
        for (const other of [...this.guests, ...this.acting, hero!]) if (other !== child) this.push(at, other, ROOM);
      }
  }

  /** People and vehicles are solid for a bicycle, too. */
  pushOut(at: THREE.Vector3, radius: number): void {
    this.keepOff(at, radius + 0.22);
    this.traffic?.pushOut(at, radius);
  }

  // ---- those who go along on the bicycle ----

  willing(at: THREE.Vector3, reach: number): Character | null {
    let best: Character | null = null;
    for (const body of this.friends) {
      const { position: p } = body.root;
      const d = Math.hypot(p.x - at.x, p.z - at.z);
      if (this.inside.has(body)) continue;
      if (d > reach || Math.abs(p.y - at.y) > 0.5 || this.away.get(body)?.onWay) continue;
      [best, reach] = [body, d];
    }
    return best;
  }

  borrow(body: Character): void {
    const { position, rotation } = body.root;
    const known = this.away.get(body);
    if (known) known.onWay = true;
    else this.away.set(body, { home: position.clone(), turn: rotation.y, onWay: true });
    this.chatter.leave(body, true);
  }

  giveBack(body: Character): void {
    const place = this.away.get(body);
    if (place) place.onWay = false;
  }

  // ---- those whom a mission needs ----

  /** The nearest villager of this kind who stays at a place. */
  find(who: Villager, near: THREE.Vector3): Character {
    const away = ({ root }: Character) => root.position.distanceTo(near);
    return this.bodies
      .filter(({ name }) => name === modelOf(who) || name === modelOf(who, true))
      .reduce((a, b) => (away(b) < away(a) ? b : a));
  }

  /** Somebody waits in his house at this point; false if he is on the way with Shanto. */
  goInside(body: Character, at: THREE.Vector3): boolean {
    if (this.away.get(body)?.onWay && !this.inside.has(body)) return false;
    this.borrow(body);
    this.inside.add(body);
    body.root.position.copy(at);
    return true;
  }

  /** He comes out; from now on the mission moves him. */
  comeOut(body: Character): void {
    this.inside.delete(body);
  }

  /**
   * The mission does not need him any more: he is at his place again when nobody looks.
   * room = he has gone into his house and waits there until then.
   */
  sendHome(body: Character, room?: THREE.Vector3): void {
    if (room) {
      this.inside.add(body);
      body.root.position.copy(room);
    }
    this.giveBack(body);
  }

  /** He waits where he is until the mission goes on, however far Shanto goes. */
  keep(body: Character, on: boolean): void {
    if (on) this.kept.add(body);
    else this.kept.delete(body);
  }

  /** Somebody keeps his place, but a film tells him what to do there; on = false: it is over. */
  act(body: Character, on: boolean): void {
    if (on) this.acting.add(body);
    else this.acting.delete(body);
    this.interest.set(body, 0);
    this.chatter.leave(body, on);
  }

  /**
   * Whoever got off the bicycle here and waits goes home before a film begins, and nobody walks
   * through those who play in it. black = nobody sees it when passers-by are moved out of the way.
   */
  clear(at: THREE.Vector3, room: number, black: boolean): void {
    this.stage = room > 0 ? { at, room } : null;
    if (black) this.emptyStage();
    for (const [body, { onWay }] of this.away) {
      if (onWay || this.inside.has(body) || this.kept.has(body)) continue;
      if (body.root.position.distanceTo(at) <= room) this.bringHome(body);
    }
  }

  /** The film is over: the way is free again. */
  leaveStage(): void {
    this.stage = null;
  }

  /** How far somebody is inside the ring round a film, or too near to one who plays in it; below 0 = outside. */
  private within(at: THREE.Vector3): number {
    const { stage } = this;
    if (!stage) return -1;
    let deep = stage.room + WAITS - Math.hypot(at.x - stage.at.x, at.z - stage.at.z);
    this.heart.copy(stage.at);
    for (const { root } of [...this.acting, this.game.hero!]) {
      const near = ACTOR - Math.hypot(at.x - root.position.x, at.z - root.position.z);
      if (near <= deep) continue;
      deep = near;
      this.heart.copy(root.position);
    }
    return deep;
  }

  /** Passers-by who are on the stage already go back to where they came from. */
  private emptyStage(): void {
    for (const { body, way } of this.walkers) {
      const at = body.root.position;
      for (let i = 0; i < 80 && !this.away.has(body) && this.within(at) > 0; i++) at.x -= way * 0.5;
    }
    for (const s of this.strollers)
      if (!this.away.has(s.body) && this.within(s.body.root.position) > 0) this.leavePath(s);
  }

  /** Back along his path until he is outside, or on to its other end when it begins here. */
  private leavePath(s: Stroller): void {
    const at = s.body.root.position;
    for (const way of [-s.way, s.way])
      for (let gone = s.gone; gone >= 0 && gone <= s.long; gone += way * 0.5) {
        s.path.getPointAt(gone / s.long, at);
        if (this.within(at) > 0) continue;
        s.gone = gone;
        at.y = this.world.ground(at.x, at.z, 0.6);
        return;
      }
    s.path.getPointAt(s.gone / s.long, at);
  }

  /** One more step this way would bring him onto the stage of a film. */
  private barred(at: THREE.Vector3, dx: number, dz: number): boolean {
    if (this.within(at) < 0) return false;
    const { x, z } = this.heart;
    return (x - at.x) * dx + (z - at.z) * dz > 0;
  }

  /** He is at his place again at once; call it only when nobody sees him. */
  bringHome(body: Character): void {
    const place = this.away.get(body);
    if (!place) return;
    body.root.position.copy(place.home);
    body.root.rotation.y = place.turn;
    body.going = 0;
    if (this.seated.has(body)) body.play("sit", 0);
    this.away.delete(body);
    this.inside.delete(body);
    this.chatter.leave(body, false);
  }

  /** Somebody of the story whom one sees only in films. */
  hide(body: Character): void {
    this.borrow(body);
    this.inside.add(body);
    body.root.position.copy(NOWHERE);
  }

  /** A film needs him somewhere else; from now on it moves him. */
  call(body: Character): void {
    this.borrow(body);
    this.comeOut(body);
  }

  /** Whom Shanto has taken along stays where he got off, and is home again when nobody looks. */
  private waitThere(body: Character, dt: number, hero: THREE.Vector3): void {
    const { home, onWay } = this.away.get(body)!;
    if (onWay) return;
    const { position } = body.root;
    if (!this.inside.has(body)) {
      walk(body, 0, dt);
      if (position.distanceTo(hero) < 2.5) turn(body, wayTo(position, hero), dt, 3);
    }
    if (this.kept.has(body) || (this.roadClear && this.onFoot.includes(body))) return;
    // while he is in a shop `hero` is somewhere else, so ask where he really is
    const shanto = this.game.hero!.root.position;
    if (position.distanceTo(shanto) < GOES_HOME || home.distanceTo(shanto) < GOES_HOME) return;
    this.bringHome(body);
  }

  /** Somebody else sits, lies or stands there. room = as near as that, in metres. */
  occupied({ x, y, z }: THREE.Vector3, room: number): boolean {
    return [...this.bodies, ...this.riding].some(({ root: { position: p } }) => {
      return Math.abs(p.y - y) < 1.2 && Math.hypot(p.x - x, p.z - z) < room;
    });
  }

  /** After the animations: hands and feet that hold on to something, and the heads. */
  finish(dt: number, hero: Character): void {
    this.traffic?.finish();
    this.boatman?.finish();
    this.chatter.finish(dt, this.interest);
    const face = hero.pose.worldPosition("Head", this.face);
    face.y += 0.05;
    for (const body of this.curious) this.glance(body, face, dt);
  }

  /** Whoever Shanto passes looks at him for a while, if he need not turn round for it. */
  private glance(body: Character, face: THREE.Vector3, dt: number): void {
    if (body.resting || this.acting.has(body) || this.inside.has(body) || this.away.get(body)?.onWay) return;
    const { position, rotation } = body.root;
    const dx = face.x - position.x;
    const dz = face.z - position.z;
    const turned = Math.atan2(dx, dz) - rotation.y;
    const inView = Math.cos(turned) > 0.05;
    const wants = inView && Math.hypot(dx, dz) < GLANCE ? 0.85 : 0;
    const now = THREE.MathUtils.damp(this.interest.get(body) ?? 0, wants, 3.2, dt);
    this.interest.set(body, now);
    if (now > 0.01) body.pose.lookAt(face, rotation.y, now);
  }

  /** A film cuts to another picture: who is in it now must be there at once. */
  lookAgain(): void {
    this.game.camera.updateMatrixWorld();
    const rested = [...this.bodies, ...this.riding].filter((body) => body.resting);
    this.hideUnseen();
    for (const body of rested) if (!body.resting) body.update(0);
  }

  /** Who is behind the camera is not drawn; who is far away throws no shadow. */
  private hideUnseen(): void {
    const { camera } = this.game;
    this.matrix.multiplyMatrices(
      camera.projectionMatrix,
      camera.matrixWorldInverse,
    );
    this.frustum.setFromProjectionMatrix(this.matrix);
    for (const body of [...this.bodies, ...this.riding]) {
      const { center } = this.ball;
      center.copy(body.root.position).y += 1;
      const reach = this.indoor.has(body)
        ? SEEN.indoor
        : SEEN.outdoor * this.game.sight;
      const seen =
        !this.inside.has(body) &&
        camera.position.distanceTo(center) < reach &&
        this.frustum.intersectsSphere(this.ball);
      body.root.visible = seen;
      body.resting = !seen;
      const far = camera.position.distanceTo(center);
      body.detail = far < 13 ? "near" : far < 32 ? "middle" : "far";
      const near = camera.position.distanceTo(body.root.position) < SHADOWS;
      if (body.root.userData.shadow === near) continue;
      body.root.userData.shadow = near;
      body.root.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (mesh.isMesh)
          mesh.castShadow =
            near && !(mesh.material as THREE.Material).transparent;
      });
    }
  }

  private walk(w: Walker, dt: number, hero: THREE.Vector3): void {
    const { body, plan } = w;
    const at = body.root.position;
    if (w.rest > 0) {
      w.rest -= dt;
      const side = plan.stops[w.stop!][1];
      turn(body, side, dt);
      walk(body, 0, dt);
      this.chatter.speak(body, w.rest > 1 && body.going === 0);
      if (w.rest <= 0) {
        w.done = w.stop;
        w.stop = null;
      }
      return;
    }
    if (Math.abs(at.x) > FAR && Math.sign(at.x) === w.way) {
      w.way = w.way === 1 ? -1 : 1;
      w.done = null;
    }
    // the next shop comes into sight
    if (w.stop === null) {
      const next = plan.stops.findIndex(([x], i) => {
        const ahead = (x - at.x) * w.way;
        return i !== w.done && ahead > 0 && ahead < 5;
      });
      if (next >= 0) w.stop = next;
    }
    let toX = at.x + w.way * 3;
    let toZ = ROAD_Z + plan.lane * w.way * plan.way;
    if (w.stop !== null) {
      const [x, side] = plan.stops[w.stop];
      toX = x;
      toZ = ROAD_Z + (side === SOUTH ? COUNTER : -COUNTER);
      if (Math.hypot(toX - at.x, toZ - at.z) < 0.15) {
        w.rest = 9 + ((w.stop + plan.pace * 10) % 7);
        return;
      }
    }
    // before he crosses the road he lets the traffic pass
    const crossing = Math.abs(toZ - at.z) > 0.6;
    const beside = Math.abs(at.z - ROAD_Z);
    if (crossing && beside > 2.2 && beside < 3.2 && this.traffic?.comesTo(at)) {
      walk(body, 0, dt);
      return;
    }
    if (this.barred(at, toX - at.x, toZ - at.z)) {
      walk(body, 0, dt);
      return;
    }
    const want = Math.atan2(toX - at.x, toZ - at.z);
    // someone stands in the way: wait, or go round him
    const block = this.inFront(body, hero);
    if (block === "hero") {
      walk(body, 0, dt);
      return;
    }
    turn(body, want + (block === "other" ? 0.7 : 0), dt);
    walk(body, plan.pace, dt);
  }

  private stroll(s: Stroller, dt: number, hero: THREE.Vector3): void {
    const { body, plan } = s;
    const at = body.root.position;
    const { x: ax, z: az } = s.path.getTangentAt(s.gone / s.long, this.way).multiplyScalar(s.way);
    const waits = s.rest > 0 || this.barred(at, ax, az) || this.inFront(body, hero) === "hero";
    walk(body, waits ? 0 : plan.pace, dt, true);
    if (waits) s.rest -= dt;
    if (body.going === 0) return;
    s.gone += s.way * body.going * dt;
    if (!waits && (s.gone < 0 || s.gone > s.long)) {
      s.gone = THREE.MathUtils.clamp(s.gone, 0, s.long);
      s.way = s.way === 1 ? -1 : 1;
      s.rest = 6;
    }
    const u = s.gone / s.long;
    const ahead = s.path.getTangentAt(u, this.way);
    const { x: dx, z: dz } = ahead;
    const level = at.y;
    s.path.getPointAt(u, at);
    let aside = 0;
    const goesRound = (p: THREE.Vector3, clear: number) => {
      const [x, z] = [p.x - at.x, p.z - at.z];
      const left = x * dz - z * dx - plan.beside;
      if (Math.hypot(x, z) > SIGHT + Math.abs(plan.beside) || Math.abs(left) >= clear) return;
      // on the side where he has the shorter way, unless a wall is there
      const [near, far] = left > 0 ? [left - clear, left + clear] : [left + clear, left - clear];
      const free = (to: number) =>
        this.game.world.depth(this.spot.set(at.x + dz * (plan.beside + to), level, at.z - dx * (plan.beside + to)), 0.25) <= 0;
      aside = free(near) || !free(far) ? near : far;
    };
    for (const p of this.parked) goesRound(p, CLEAR);
    for (const other of [...this.bodies, ...this.guests]) {
      const p = other.root.position;
      // who walks before him in the same direction is not in his way
      const along = Math.sin(other.root.rotation.y) * dx * s.way + Math.cos(other.root.rotation.y) * dz * s.way;
      const same = other.going > 0.6 && along > 0.7;
      if (other !== body && !same && !this.inside.has(other)) goesRound(p, BERTH);
    }
    s.aside = THREE.MathUtils.damp(s.aside, aside, 2.6, dt);
    at.x += dz * (plan.beside + s.aside);
    at.z -= dx * (plan.beside + s.aside);
    at.y = this.world.ground(at.x, at.z, 0.6);
    if (!waits) turn(body, Math.atan2(dx * s.way, dz * s.way), dt);
  }

  private inFront(
    body: Character,
    hero: THREE.Vector3,
  ): "hero" | "other" | null {
    const { position, rotation } = body.root;
    const near = (p: THREE.Vector3, reach: number) => {
      const dx = p.x - position.x;
      const dz = p.z - position.z;
      const front = dx * Math.sin(rotation.y) + dz * Math.cos(rotation.y);
      const side = dx * Math.cos(rotation.y) - dz * Math.sin(rotation.y);
      return front > 0 && front < reach && Math.abs(side) < 0.5;
    };
    if (near(hero, 1.1)) return "hero";
    for (const other of this.bodies)
      if (other !== body && near(other.root.position, 1.3)) return "other";
    // the bicycle stands there: round its middle
    for (const at of this.parked) if (near(at, 1.5)) return "other";
    return null;
  }

  dispose(): void {
    this.football?.dispose();
    this.traffic?.dispose();
  }
}
