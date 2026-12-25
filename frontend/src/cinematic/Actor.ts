import * as THREE from "three";
import { Character, type FaceShape } from "../entities/Character";

export type Expression = Partial<Record<FaceShape, number>>;

/** The film clock, for small repeating movements. */
export const performanceClock = { time: 0 };

/** A film actor: a character that can also act (look, talk, gesture). */
export class Actor extends Character {
  /** Name of whoever this actor looks at. */
  watching: string | null = null;
  expression: Expression = {};
  private readonly face: Record<FaceShape, number> = {
    jawOpen: 0,
    wide: 0,
    pucker: 0,
    blink: 0,
    browDown: 0,
    browSad: 0,
    frown: 0,
    sneer: 0,
  };
  /** 0..1: how much the head follows the look point now. */
  private attention = 0;
  readonly lookPoint = new THREE.Vector3(0, 1.5, 0);
  /** 0..1: hands folded in front of the chest, begging. */
  begging = 0;
  /** 0..1: the stick stands on the ground in front. */
  leaning = 0;
  /** 0..1: the stick is lifted, ready to strike. */
  raised = 0;

  act(dt: number, voice: { open: number; shape: number } | null): void {
    this.update(dt);
    this.root.updateMatrixWorld(true);
    const yaw = this.root.rotation.y;
    const wanted = this.watching ? 0.85 : 0;
    this.attention += THREE.MathUtils.clamp(
      wanted - this.attention,
      -2.2 * dt,
      2.2 * dt,
    );
    if (this.attention > 0.01)
      this.pose.lookAt(this.lookPoint, yaw, this.attention);
    if (this.begging > 0) this.beg();
    if (this.leaning > 0 || this.raised > 0) this.holdStick();

    const want: Expression = { ...this.expression };
    if (voice) {
      want.jawOpen = voice.open * 0.5;
      want.wide = Math.max(0, voice.shape) * voice.open * 0.6;
      want.pucker = Math.max(0, -voice.shape) * voice.open * 0.7;
    }
    for (const key of Object.keys(this.face) as FaceShape[]) {
      if (key === "blink") continue;
      const quick = key === "jawOpen" || key === "wide" || key === "pucker";
      this.face[key] = THREE.MathUtils.damp(
        this.face[key],
        want[key] ?? 0,
        quick ? 28 : 5,
        dt,
      );
      this.setFace(key, this.face[key]);
    }
  }

  /** A point given as right / up / forward of this actor. */
  near(right: number, up: number, front: number): THREE.Vector3 {
    const s = Math.sin(this.root.rotation.y);
    const c = Math.cos(this.root.rotation.y);
    return new THREE.Vector3(
      this.root.position.x - c * right + s * front,
      up,
      this.root.position.z + s * right + c * front,
    );
  }

  direction(right: number, up: number, front: number): THREE.Vector3 {
    return this.near(right, up, front)
      .sub(this.near(0, 0, 0))
      .normalize();
  }

  private beg(): void {
    const w = this.begging;
    const chest = this.pose.worldPosition("Spine2");
    const shake = Math.sin(performanceClock.time * 5.2) * 0.008;
    const y = chest.y + 0.03 + shake;
    const reach =
      0.3 + Math.sin(performanceClock.time * 1.3) * 0.02 + this.chestFront();
    for (const side of ["Left", "Right"] as const) {
      const s = side === "Right" ? 1 : -1;
      const out = this.direction(s, -0.9, 0.1);
      this.pose.reach(side, this.near(s * 0.03, y - 0.08, reach), out, w);
      this.pose.aimHand(
        side,
        {
          fingers: this.direction(0, 1, 0.42),
          palm: this.direction(-s, 0, 0),
        },
        w,
      );
      this.pose.curlFingers(side, 0.06, w);
    }
  }

  /** How far the chest is in front of the feet (a stooped back). */
  private chestFront(): number {
    const chest = this.pose.worldPosition("Spine2").sub(this.root.position);
    return chest.dot(this.direction(0, 0, 1)) + 0.02;
  }

  private holdStick(): void {
    const up = this.raised;
    if (this.leaning > 0) {
      this.pose.reach(
        "Right",
        this.near(0.36, 1.0, 0.27),
        this.direction(1, -0.7, -0.5),
        this.leaning,
      );
      this.pose.aimHand(
        "Right",
        {
          fingers: this.direction(-0.35, 0.05, 1),
          palm: this.direction(-1, 0, -0.35),
        },
        this.leaning,
      );
    }
    if (up > 0) {
      this.pose.reach(
        "Right",
        this.near(0.42, 1.6, 0.24),
        this.direction(1, -0.3, -0.1),
        up,
      );
      // the long end of the stick points up and a little forward
      const long = this.direction(0.25, 1, 0.3);
      const fingers = this.direction(-0.75, 0, 0.65);
      fingers.addScaledVector(long, -fingers.dot(long)).normalize();
      this.pose.aimHand(
        "Right",
        { fingers, palm: fingers.clone().cross(long) },
        up,
      );
    }
    this.pose.curlFingers("Right", 0.82);
  }
}
