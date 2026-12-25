import * as THREE from "three";
import { BONE, type Pose } from "./pose";

/** The cloth between these angles of the knees changes from standing to sitting, in radians. */
const BENT = { from: 0.65, to: 1.2 };
/** The cloth bends over the knee within this part of the thigh's length above and below it. */
const FOLD = 0.2;
/** Smaller changes are not worth the work. */
const FINE = 0.02;

/** One point of the cloth: which of its four weights belong to which bone. */
interface Thread {
  /** Position of the weights in the attribute, thigh and shin of each leg; -1 = none. */
  legs: { thigh: number; shin: number; both: number; shinShare: number }[];
  /** 1 = far below the knee, 0 = far above it. */
  low: number;
}

/**
 * A lungi is one wide tube. While he walks, it follows thighs and shins half and half. When
 * he sits it has to fall down from his knees, or it sticks out like a board and his legs
 * seem to be missing under it.
 */
export class Lungi {
  private readonly weights: THREE.BufferAttribute | THREE.InterleavedBufferAttribute;
  private readonly threads: Thread[] = [];
  private readonly pose: Pose;
  private readonly mesh: THREE.SkinnedMesh;
  private sits = 0;

  constructor(mesh: THREE.SkinnedMesh, pose: Pose) {
    this.pose = pose;
    this.mesh = mesh;
    // the villagers share their geometry, but not all of them sit
    const shared = mesh.geometry;
    const own = new THREE.BufferGeometry();
    own.setIndex(shared.index);
    for (const [name, attribute] of Object.entries(shared.attributes))
      own.setAttribute(name, attribute);
    const { count } = shared.attributes.position;
    const from = shared.attributes.skinWeight;
    const weights = new THREE.Float32BufferAttribute(count * 4, 4);
    for (let i = 0; i < count; i++)
      for (let k = 0; k < 4; k++) weights.setComponent(i, k, from.getComponent(i, k));
    own.setAttribute("skinWeight", weights);
    mesh.geometry = own;
    this.weights = weights;
    this.measure();
  }

  private measure(): void {
    const { skeleton, geometry } = this.mesh;
    const { position, skinIndex } = geometry.attributes;
    const index = (name: string) => skeleton.bones.findIndex((b) => b.name === BONE + name);
    const place = (bone: number) =>
      new THREE.Vector3().setFromMatrixPosition(skeleton.boneInverses[bone].clone().invert());
    const bones = ["Left", "Right"].map((side) => ({
      thigh: index(`${side}UpLeg`),
      shin: index(`${side}Leg`),
    }));
    // the axis of the leg, as the skeleton was made
    const knee = place(bones[0].shin);
    const up = place(bones[0].thigh).sub(knee);
    const fold = up.length() * FOLD;
    up.normalize();
    const at = new THREE.Vector3();
    for (let i = 0; i < position.count; i++) {
      const slot = (bone: number) =>
        [0, 1, 2, 3].findIndex(
          (k) => skinIndex.getComponent(i, k) === bone && this.weights.getComponent(i, k) > 0,
        );
      const weight = (k: number) => (k < 0 ? 0 : this.weights.getComponent(i, k));
      const legs = bones.map(({ thigh, shin }) => {
        const [a, b] = [slot(thigh), slot(shin)];
        const both = weight(a) + weight(b);
        return { thigh: a, shin: b, both, shinShare: both > 0 ? weight(b) / both : 0 };
      });
      at.fromBufferAttribute(position, i).applyMatrix4(this.mesh.bindMatrix).sub(knee);
      const low = THREE.MathUtils.smoothstep(-at.dot(up), -fold, fold);
      this.threads.push({ legs, low });
    }
  }

  /** Every picture: how far are both knees bent? */
  update(): void {
    if (!this.mesh.visible) return;
    const bent = (name: string) => {
      const bone = this.pose.bone(name);
      return bone.quaternion.angleTo(bone.userData.restQ as THREE.Quaternion);
    };
    const least = Math.min(bent("LeftLeg"), bent("RightLeg"));
    const sits = THREE.MathUtils.smoothstep(least, BENT.from, BENT.to);
    if (Math.abs(sits - this.sits) < FINE && (sits > 0) === (this.sits > 0)) return;
    this.sits = sits;
    this.drape();
  }

  private drape(): void {
    const { weights, sits } = this;
    this.threads.forEach(({ legs, low }, i) => {
      for (const { thigh, shin, both, shinShare } of legs) {
        if (thigh < 0 || shin < 0) continue;
        const share = THREE.MathUtils.lerp(shinShare, Math.max(shinShare, low), sits);
        weights.setComponent(i, shin, both * share);
        weights.setComponent(i, thigh, both * (1 - share));
      }
    });
    weights.needsUpdate = true;
  }
}
