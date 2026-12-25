import * as THREE from "three";

interface Seen {
  object: THREE.Object3D;
  x: number;
  z: number;
  /** Shown while the eye is nearer than this. */
  reach: number;
  /** Shown instead of it from farther away. */
  simple?: THREE.Object3D;
}

/** Hides small things that are too far away to be noticed, to save work. */
export class Sight {
  private readonly things: Seen[] = [];
  private wait = 0;
  /** Everything is seen this much further than usual. */
  private scale = 1;

  /**
   * reach = metres from the eye to the edge of the thing.
   * simple = the same thing with less detail, for eyes that are farther away.
   */
  add(object: THREE.Object3D, reach: number, simple?: THREE.Object3D): void {
    object.updateWorldMatrix(true, true);
    const ball = new THREE.Sphere();
    const patch = object as THREE.InstancedMesh;
    if (patch.isInstancedMesh) {
      patch.computeBoundingSphere();
      ball.copy(patch.boundingSphere!).applyMatrix4(patch.matrixWorld);
    } else
      new THREE.Box3().setFromObject(object).getBoundingSphere(ball);
    this.things.push({
      object,
      x: ball.center.x,
      z: ball.center.z,
      reach: reach + ball.radius,
      simple,
    });
  }

  /** Everything is shown, e.g. while the far shadows are drawn. */
  showAll(): void {
    for (const { object, simple } of this.things) {
      object.visible = true;
      if (simple) simple.visible = false;
    }
    this.wait = 0;
  }

  setScale(scale: number): void {
    this.scale = scale;
    this.wait = 0;
  }

  update(dt: number, eye: THREE.Vector3): void {
    this.wait -= dt;
    if (this.wait > 0) return;
    this.wait = 0.2;
    for (const { object, x, z, reach, simple } of this.things) {
      object.visible = Math.hypot(x - eye.x, z - eye.z) < reach * this.scale;
      if (simple) simple.visible = !object.visible;
    }
  }
}
