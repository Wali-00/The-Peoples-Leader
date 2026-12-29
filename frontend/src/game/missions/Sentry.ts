import * as THREE from "three";
import type { CollisionWorld } from "../../engine/Collision";
import type { Character } from "../../entities/Character";
import type { Torch } from "../../world/props/Torch";
import { turn, walk, wayTo } from "../steer";
import { axes } from "./body";
import type { Lookout } from "./trap";

/** Metres per second. */
const PACE = 0.95;
/** So many seconds he stands at each end and looks round. */
const STANDS = 4.2;
/** In the light of his torch he sees so far, in metres, and this far to each side, as a cosine. */
const SEES = { far: 10.5, side: 0.78 };
/** So near he feels everybody, also behind him. */
const FEELS = 2.4;
/** He hears somebody who runs, and a bicycle. */
const HEARS = { run: 9, cycle: 15 };
/** In so many seconds he is sure; somebody near him he knows sooner. */
const SURE = { far: 2.2, near: 0.5 };
/** Within this distance one knows his face; for so many seconds one has to watch him. */
const KNOWN = 8;
const WATCHES = 2.6;
/** Faster than Shanto walks. */
const RUNS = 3.2;

/** What he notices of Shanto. */
export interface Prey {
  at: THREE.Vector3;
  /** Metres per second. */
  pace: number;
  rides: boolean;
}

/** মন্টু walks up and down with his torch and waits for a meeting that nobody has called. */
export class Sentry {
  /** How sure he is that somebody is there, 0..1. */
  notices = 0;
  /** How well Shanto has seen him already, 0..1. */
  seen = 0;
  on = false;
  private readonly body: Character;
  private readonly torch: Torch;
  private readonly world: CollisionWorld;
  private readonly ground: (x: number, z: number) => number;
  private place: Lookout | null = null;
  private to: 0 | 1 = 1;
  private stands = 0;
  /** He shines at somebody. */
  private found: THREE.Vector3 | null = null;
  private turned = 0;
  private readonly eye = new THREE.Vector3();
  private readonly him = new THREE.Vector3();

  constructor(body: Character, torch: Torch, world: CollisionWorld, ground: (x: number, z: number) => number) {
    this.body = body;
    this.torch = torch;
    this.world = world;
    this.ground = ground;
  }

  /** He comes to this place. */
  guard(place: Lookout): void {
    this.place = place;
    this.found = null;
    this.on = true;
    this.to = 1;
    this.stands = this.notices = this.seen = 0;
    const [x, z] = place.beat[0];
    const { root } = this.body;
    root.position.set(x, this.ground(x, z), z);
    root.rotation.y = wayTo(root.position, { x: place.beat[1][0], z: place.beat[1][1] });
    this.body.play("idle", 0);
    this.body.going = 0;
    this.torch.shown = true;
  }

  /** He has found him: he stands and shines at him. */
  stare(at: THREE.Vector3): void {
    this.on = false;
    this.found = at;
  }

  leave(): void {
    this.on = false;
    this.found = null;
    this.torch.shown = false;
  }

  gap(at: THREE.Vector3): number {
    const { x, z } = this.body.root.position;
    return Math.hypot(at.x - x, at.z - z);
  }

  update(dt: number, prey: Prey): void {
    if (this.found) {
      walk(this.body, 0, dt);
      turn(this.body, wayTo(this.body.root.position, this.found), dt, 6);
    }
    if (!this.on || !this.place) return;
    this.goes(dt);
    const sure = this.senses(prey);
    this.notices = THREE.MathUtils.clamp(this.notices + (sure > 0 ? dt / sure : -dt / 2.5), 0, 1);
    const watches = this.gap(prey.at) < KNOWN && sure === 0;
    if (watches) this.seen = Math.min(1, this.seen + dt / WATCHES);
  }

  private goes(dt: number): void {
    const { body, place } = this;
    const [x, z] = place!.beat[this.to];
    const { position } = body.root;
    const left = Math.hypot(x - position.x, z - position.z);
    if (this.stands > 0) {
      this.stands -= dt;
      walk(body, 0, dt);
      // he looks to both sides, and then he goes back
      const round = Math.sin((1 - this.stands / STANDS) * Math.PI * 2) * 0.95;
      turn(body, this.turned + round, dt, 3);
      if (this.stands <= 0) this.to = this.to === 1 ? 0 : 1;
      return;
    }
    turn(body, wayTo(position, { x, z }), dt, 3.5);
    walk(body, Math.min(PACE, 0.25 + left), dt);
    position.y = this.ground(position.x, position.z);
    if (left > 0.3) return;
    this.stands = STANDS;
    this.turned = body.root.rotation.y;
  }

  /** In how many seconds he would be sure; 0 = he notices nothing. */
  private senses({ at, pace, rides }: Prey): number {
    const { body, eye, him } = this;
    const gap = this.gap(at);
    if (gap < FEELS) return SURE.near;
    if (rides && pace > 0.5 && gap < HEARS.cycle) return SURE.far;
    if (!rides && pace > RUNS && gap < HEARS.run) return SURE.far;
    if (gap > SEES.far) return 0;
    const { x, y, z } = body.root.position;
    const turned = body.root.rotation.y;
    const ahead = ((at.x - x) * Math.sin(turned) + (at.z - z) * Math.cos(turned)) / gap;
    if (ahead < SEES.side) return 0;
    // behind a wall or a post he does not see him
    eye.set(x, y + 1.6, z);
    him.set(at.x, at.y + 1.3, at.z);
    if (this.world.clearView(eye, him, 0) < gap - 0.6) return 0;
    return THREE.MathUtils.lerp(SURE.near, SURE.far, (gap - FEELS) / (SEES.far - FEELS));
  }

  /** After everybody moved: the torch in his hand, and its light on the ground. */
  finish(): void {
    if (!this.torch.shown) return;
    carryTorch(this.body, this.torch, this.ground);
  }
}

/** He holds the torch before him and shines where he looks. */
export function carryTorch(who: Character, torch: Torch, ground: (x: number, z: number) => number): void {
  const { pose, root } = who;
  const { ahead, right } = axes(root.rotation.y);
  root.updateMatrixWorld(true);
  const at = pose.worldPosition("Spine1", new THREE.Vector3()).addScaledVector(ahead, 0.36).addScaledVector(right, 0.17);
  at.y -= 0.06;
  const wrist = at.clone().addScaledVector(ahead, -0.075).addScaledVector(right, 0.03);
  pose.reach("Right", wrist, right.clone().multiplyScalar(0.55).setY(-0.85).normalize(), 1);
  pose.aimHand("Right", { fingers: ahead, palm: right.clone().multiplyScalar(-1) }, 1);
  pose.curlFingers("Right", 0.85, 1);
  torch.root.position.copy(at);
  torch.root.lookAt(at.clone().addScaledVector(ahead, 1).setY(at.y - 0.2));
  torch.light(root.position, root.rotation.y, ground);
}
