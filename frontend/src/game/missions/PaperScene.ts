import * as THREE from "three";
import { type Paper, shine } from "../../world/props/paper";
import { ShopVisit } from "../ShopVisit";

/** Seconds: a paper comes up to his eyes, and goes away again. */
const LIFT = 0.55;
const PACK = 0.55;
/** So far in front of the eyes he holds what he reads. */
const NEAR = 0.52;

const smooth = (t: number) => THREE.MathUtils.smootherstep(t, 0, 1);

/** Where a paper goes when he has read it. */
export interface Place {
  at: THREE.Vector3;
  turn: THREE.Quaternion;
  size: number;
}

/** What a paper does while it is in his hand. */
interface Flight {
  paper: Paper;
  time: number;
  /** Seconds he looks at it. */
  read: number;
  to: Place;
}

/**
 * The player sees through the eyes of Shanto and clicks on papers that lie before him:
 * he lifts them one after the other, reads them and puts them somewhere.
 */
export abstract class PaperScene extends ShopVisit {
  /** Nobody has taken these yet. */
  protected left: Paper[] = [];
  protected flight: Flight | null = null;
  protected pointed: Paper | null = null;
  private time = 0;
  private readonly ray = new THREE.Raycaster();
  private readonly near = new THREE.Vector3();
  private readonly home = new THREE.Vector3();
  private readonly homeTurn = new THREE.Quaternion();
  private readonly parentTurn = new THREE.Quaternion();
  private readonly flat = new THREE.Quaternion();

  /** Where he puts this one. */
  protected abstract goal(paper: Paper): Place;

  /** How long he looks at it, in seconds. */
  protected abstract reads(paper: Paper): number;

  /** It is there now. */
  protected abstract arrived(paper: Paper): void;

  /** The mouse is here: -1..1 across and up the picture. True over something he can take. */
  point(x: number, y: number): boolean {
    this.pointed = this.flight ? null : this.under(x, y);
    return this.pointed !== null;
  }

  /** The player clicks here. */
  pick(x: number, y: number): void {
    if (this.flight || this.screen.view.part !== "menu") return;
    const paper = this.under(x, y);
    if (!paper) return;
    this.left = this.left.filter((p) => p !== paper);
    this.pointed = null;
    this.flight = { paper, time: 0, read: this.reads(paper), to: this.goal(paper) };
  }

  private under(x: number, y: number): Paper | null {
    this.ray.setFromCamera(new THREE.Vector2(x, y), this.game.camera);
    const meshes = this.left.map(({ mesh }) => mesh);
    const hit = this.ray.intersectObjects(meshes, false)[0];
    return this.left.find(({ mesh }) => mesh === hit?.object) ?? null;
  }

  /** Every frame, when the camera is in its place. */
  protected movePapers(dt: number): void {
    this.time += dt;
    for (const paper of this.left) {
      const over = paper === this.pointed;
      shine(paper, over ? 0.55 : 0.1 + 0.1 * Math.sin(this.time * 3.2));
      const up = paper.home.y + (over ? 0.018 : 0);
      paper.mesh.position.y = THREE.MathUtils.damp(paper.mesh.position.y, up, 14, dt);
    }
    if (this.flight) this.fly(this.flight, dt);
  }

  private fly(flight: Flight, dt: number): void {
    const { paper, read, to } = flight;
    const { mesh, size } = paper;
    const { camera } = this.game;
    const parent = mesh.parent!;
    flight.time += dt;
    const t = flight.time;
    shine(paper, 0);
    // in front of the eyes, the big ones a little further away
    const far = NEAR * (Math.max(...size) > 0.25 ? 1.1 : 0.8);
    this.near.set(0, 0, -far).applyMatrix4(camera.matrixWorld);
    parent.getWorldQuaternion(this.parentTurn);
    if (t < LIFT + read) {
      const k = smooth(Math.min(1, t / LIFT));
      this.flat.setFromEuler(new THREE.Euler(-Math.PI / 2, 0, paper.turn));
      this.homeTurn.copy(this.parentTurn).multiply(this.flat);
      mesh.position.lerpVectors(parent.localToWorld(this.home.copy(paper.home)), this.near, k);
      mesh.quaternion.slerpQuaternions(this.homeTurn, camera.quaternion, k);
    } else {
      const k = smooth(Math.min(1, (t - LIFT - read) / PACK));
      mesh.position.lerpVectors(this.near, to.at, k);
      mesh.position.y += Math.sin(k * Math.PI) * 0.1;
      mesh.quaternion.slerpQuaternions(camera.quaternion, to.turn, k);
      mesh.scale.setScalar(THREE.MathUtils.lerp(1, to.size, k));
      if (k === 1) this.flight = null;
    }
    // so far everything was meant in the world; the paper belongs to its group
    parent.worldToLocal(mesh.position);
    mesh.quaternion.premultiply(this.parentTurn.invert());
    if (!this.flight) this.arrived(paper);
  }
}
