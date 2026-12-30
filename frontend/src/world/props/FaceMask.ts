import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Character } from "../../entities/Character";

/** Points of the cloth from ear to ear, and from the nose down to the chin. */
const [ACROSS, DOWN] = [44, 36];
/** Everything here is measured from the joint of Shanto's head: the face looks to +Z. */
const AXIS = 0.045;
/** How a cloth before the face is cut. */
interface Cut {
  /** From the middle to an edge, in radians round the axis of the head. */
  round: number;
  /** The upper and the lower edge in the middle, and how far they come together at the sides. */
  top: number;
  bottom: number;
  topFalls: number;
  bottomRises: number;
  cloth: string;
  /** The loops round the ears; null = it has none. */
  loops: string | null;
}
/** What somebody can have before his face. */
const CUTS = {
  /** A mask from the health centre. */
  clean: { round: 1.12, top: 0.084, bottom: -0.041, topFalls: 0.028, bottomRises: 0.036, cloth: "#86aec6", loops: "#e4e7e8" },
  /** Nobody shall know him. */
  black: { round: 1.24, top: 0.092, bottom: -0.05, topFalls: 0.026, bottomRises: 0.03, cloth: "#101113", loops: "#101113" },
  /** A strip of cloth that is tied over a mouth. */
  gag: { round: 1.5, top: 0.043, bottom: -0.016, topFalls: 0.004, bottomRises: 0.004, cloth: "#b9ad97", loops: null },
} satisfies Record<string, Cut>;
/** The cloth is so far off the skin, and a beard lifts it so much more at most. */
const OFF = 0.0036;
const BEARD = 0.011;
/** Under the chin the cloth goes back, but not at once: metres per metre. */
const UNDER = 1.1;
/** Three folds across the mask. */
const FOLDS = { count: 3, deep: 0.0022 };
/** Behind the ear, from its top to its lobe; for the left ear. */
const EAR: [x: number, y: number, z: number][] = [
  [0.069, 0.088, 0.052],
  [0.071, 0.083, 0.034],
  [0.068, 0.05, 0.026],
  [0.063, 0.028, 0.044],
];

/**
 * A simple face mask with loops round the ears. It is cut to the face of whoever wears it, with
 * the beard he has just then: the cloth is stretched over nose and chin.
 */
export class FaceMask {
  private readonly who: Character;
  private readonly cut: Cut;
  private readonly cloth: THREE.Mesh;
  private readonly loops: THREE.Mesh;
  /** A moustache has no room under the mask; these are hidden meanwhile. */
  private readonly hidden: THREE.Object3D[] = [];

  /** Call after he has been loaded. */
  constructor(who: Character, kind: keyof typeof CUTS = "clean") {
    this.who = who;
    this.cut = CUTS[kind];
    this.cloth = new THREE.Mesh(
      new THREE.BufferGeometry(),
      new THREE.MeshStandardMaterial({ color: this.cut.cloth, roughness: 0.92, side: THREE.DoubleSide }),
    );
    this.loops = new THREE.Mesh(
      new THREE.BufferGeometry(),
      new THREE.MeshStandardMaterial({ color: this.cut.loops ?? this.cut.cloth, roughness: 0.85 }),
    );
    for (const mesh of [this.cloth, this.loops]) mesh.castShadow = mesh.receiveShadow = true;
    who.pose.bone("Head").add(this.cloth, this.loops);
    this.sew();
    this.cloth.visible = this.loops.visible = false;
  }

  get on(): boolean {
    return this.cloth.visible;
  }

  /** Puts it on or takes it off at once. */
  set on(wears: boolean) {
    if (wears === this.on) return;
    if (wears) this.sew();
    this.cloth.visible = wears;
    this.loops.visible = wears && this.cut.loops !== null;
    for (const part of this.hidden.splice(0)) part.visible = true;
    if (!wears) return;
    this.who.root.traverse((part) => {
      if (part.visible && part.name.startsWith("Moustache")) this.hidden.push(part);
    });
    for (const part of this.hidden) part.visible = false;
  }

  /** How far the face reaches at every point of the cloth, measured from the axis. */
  private face(): number[] {
    const head = this.who.part("Head") as THREE.SkinnedMesh;
    const solid = new THREE.Mesh(
      head.geometry.clone().applyMatrix4(this.toHead(head)),
      new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }),
    );
    // without the shapes of its expressions
    solid.geometry.morphAttributes = {};
    solid.morphTargetInfluences = undefined;
    const ray = new THREE.Raycaster();
    const out: number[] = [];
    for (let row = 0; row <= DOWN; row++)
      for (let column = 0; column <= ACROSS; column++) {
        const { way, y } = place(this.cut, row, column);
        const from = new THREE.Vector3(0, y, AXIS).addScaledVector(way, 0.4);
        ray.set(from, way.clone().negate());
        const hit = ray.intersectObject(solid)[0];
        const above = out[out.length - ACROSS - 1] ?? 0.05;
        const rises = row === 0 ? 0 : place(this.cut, row - 1, column).y - y;
        out.push(Math.max(hit ? 0.4 - hit.distance : 0, above - rises * UNDER));
      }
    solid.geometry.dispose();
    solid.material.dispose();
    return out;
  }

  /** From the space of a mesh in its rest pose to the space of the head. */
  private toHead(mesh: THREE.SkinnedMesh): THREE.Matrix4 {
    const { bones, boneInverses } = mesh.skeleton;
    return boneInverses[bones.indexOf(this.who.pose.bone("Head") as THREE.Bone)].clone().multiply(mesh.bindMatrix);
  }

  /** A beard lifts the cloth. */
  private overBeard(face: number[]): number[] {
    const lifted = [...face];
    const p = new THREE.Vector3();
    this.who.root.traverse((part) => {
      if (!(part instanceof THREE.SkinnedMesh) || !part.visible || !part.name.startsWith("Beard")) return;
      const matrix = this.toHead(part);
      const at = part.geometry.attributes.position;
      for (let i = 0; i < at.count; i++) {
        p.fromBufferAttribute(at, i).applyMatrix4(matrix);
        const u = Math.atan2(p.x, p.z - AXIS) / this.cut.round;
        if (Math.abs(u) > 1) continue;
        const { top, bottom } = edges(this.cut, u);
        const v = (top - p.y) / (top - bottom);
        if (v < 0 || v > 1) continue;
        const cell = Math.round(v * DOWN) * (ACROSS + 1) + Math.round((u + 1) * 0.5 * ACROSS);
        lifted[cell] = Math.max(lifted[cell], Math.min(Math.hypot(p.x, p.z - AXIS), face[cell] + BEARD));
      }
    });
    return lifted;
  }

  private sew(): void {
    const far = this.overBeard(this.face());
    const wide = ACROSS + 1;
    // stretched like a skin: it touches the highest points and is straight between them
    const cloth = [...far];
    for (let k = 0; k < 90; k++)
      for (let row = 0; row <= DOWN; row++)
        for (let column = 1; column < ACROSS; column++) {
          const i = row * wide + column;
          const beside = (cloth[i - 1] + cloth[i + 1]) / 2;
          const inside = row > 0 && row < DOWN;
          cloth[i] = Math.max(far[i], inside ? (beside + (cloth[i - wide] + cloth[i + wide]) / 2) / 2 : beside);
        }
    const shape = new THREE.PlaneGeometry(1, 1, ACROSS, DOWN);
    const at = shape.attributes.position;
    for (let row = 0; row <= DOWN; row++)
      for (let column = 0; column <= ACROSS; column++) {
        const i = row * wide + column;
        const { way, y } = place(this.cut, row, column);
        const v = row / DOWN;
        const t = v * (FOLDS.count + 1);
        // every fold lies over the one below it
        const fold = v > 0.12 && v < 0.88 ? (t % 1) * FOLDS.deep : 0;
        const r = cloth[i] + OFF + fold;
        at.setXYZ(i, way.x * r, y, AXIS + way.z * r);
      }
    shape.computeVertexNormals();
    this.cloth.geometry.dispose();
    this.cloth.geometry = shape;
    this.loops.geometry.dispose();
    this.loops.geometry = this.strings(at);
  }

  /** From the corners of the cloth round both ears. */
  private strings(cloth: THREE.BufferAttribute | THREE.InterleavedBufferAttribute): THREE.BufferGeometry {
    const corner = (row: number, column: number) =>
      new THREE.Vector3().fromBufferAttribute(cloth, row * (ACROSS + 1) + column);
    const tubes = [1, -1].map((side) => {
      const column = side > 0 ? ACROSS : 0;
      const points = [
        corner(1, column),
        ...EAR.map(([x, y, z]) => new THREE.Vector3(x * side, y, z)),
        corner(DOWN - 1, column),
      ];
      return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 36, 0.0013, 6);
    });
    return mergeGeometries(tubes);
  }

  dispose(): void {
    for (const { geometry, material } of [this.cloth, this.loops]) {
      geometry.dispose();
      (material as THREE.Material).dispose();
    }
  }
}

/** The heights of both edges there; u = -1 and 1 at the sides. */
function edges(cut: Cut, u: number): { top: number; bottom: number } {
  return { top: cut.top - cut.topFalls * u * u, bottom: cut.bottom + cut.bottomRises * u * u };
}

/** A point of the cloth: its height, and the way from the axis to it. */
function place(cut: Cut, row: number, column: number): { way: THREE.Vector3; y: number } {
  const u = (column / ACROSS) * 2 - 1;
  const { top, bottom } = edges(cut, u);
  return {
    way: new THREE.Vector3(Math.sin(u * cut.round), 0, Math.cos(u * cut.round)),
    y: top + (bottom - top) * (row / DOWN),
  };
}
