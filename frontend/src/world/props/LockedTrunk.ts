import * as THREE from "three";
import type { Obstacle } from "../../engine/Collision";
import { freeMemory } from "../../engine/freeMemory";
import { bangla } from "../../game/styles";
import { DamFile } from "./DamFile";
import { picture } from "./HeldSheet";
import { paintedTin } from "./TinTrunk";
import { HAND } from "./paper";

/** Metres: outside, the tin, and how high the lid is. */
const [WIDE, HIGH, DEEP] = [0.78, 0.31, 0.5];
const TIN = 0.008;
const LID = 0.07;
/** The lid leans back so far when it is open. */
const OPEN = 1.85;
/** The clothes at its bottom are so high. */
const CLOTH = 0.15;
const LOCK = { wide: 0.085, high: 0.075, deep: 0.036 };

/** A tin trunk with a lock of three wheels; the stolen file is in it. Its front looks along +Z. */
export class LockedTrunk implements Obstacle {
  readonly root = new THREE.Group();
  readonly place = this.root;
  readonly boxes: THREE.Box3[] = [];
  readonly file: DamFile;
  private readonly lid = new THREE.Group();
  private readonly lock = new THREE.Group();
  private readonly bow: THREE.Mesh;
  private readonly wheels: THREE.CanvasTexture;
  private shown = "";

  constructor(file: DamFile) {
    this.file = file;
    this.wheels = picture(384, 160, "#20242a", () => {});
    this.bow = this.build();
    this.turnWheels(0);
    this.root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh) mesh.castShadow = mesh.receiveShadow = true;
    });
    this.root.userData.moves = true;
    this.root.visible = false;
  }

  private build(): THREE.Mesh {
    const { root, lid, lock } = this;
    const tin = new THREE.MeshStandardMaterial({ map: paintedTin(), roughness: 0.55, metalness: 0.35 });
    const bare = new THREE.MeshStandardMaterial({ color: "#8b8f92", roughness: 0.42, metalness: 0.65 });
    const add = (
      to: THREE.Object3D,
      size: [number, number, number],
      at: [number, number, number],
      material: THREE.Material | THREE.Material[] = tin,
    ) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
      mesh.position.set(...at);
      to.add(mesh);
      return mesh;
    };
    add(root, [WIDE, TIN, DEEP], [0, TIN / 2, 0]);
    for (const s of [-1, 1]) {
      add(root, [WIDE, HIGH, TIN], [0, HIGH / 2, (s * (DEEP - TIN)) / 2]);
      add(root, [TIN, HIGH, DEEP], [(s * (WIDE - TIN)) / 2, HIGH / 2, 0]);
      add(root, [0.012, 0.012, 0.13], [s * (WIDE / 2 + 0.02), HIGH * 0.6, 0], bare);
      for (const z of [-0.06, 0.06]) add(root, [0.03, 0.014, 0.014], [s * (WIDE / 2 + 0.008), HIGH * 0.6, z], bare);
      for (const z of [-1, 1])
        add(root, [0.03, HIGH, 0.03], [(s * (WIDE - 0.022)) / 2, HIGH / 2, (z * (DEEP - 0.022)) / 2], bare);
    }
    lid.position.set(0, HIGH, -DEEP / 2);
    add(lid, [WIDE + 0.016, TIN, DEEP + 0.016], [0, LID, DEEP / 2]);
    for (const s of [-1, 1]) {
      add(lid, [WIDE + 0.016, LID, TIN], [0, LID / 2, DEEP / 2 + (s * (DEEP + 0.012)) / 2]);
      add(lid, [TIN, LID, DEEP], [(s * (WIDE + 0.008)) / 2, LID / 2, DEEP / 2]);
    }
    // the tongue of the lid lies over the ring of the trunk
    add(lid, [0.05, 0.1, 0.006], [0, 0.0, DEEP + 0.016], bare);
    root.add(lid);
    const cloth = new THREE.MeshStandardMaterial({ color: "#6d3d34", roughness: 0.96 });
    add(root, [WIDE - 0.04, CLOTH, DEEP - 0.04], [0, CLOTH / 2 + TIN, 0], cloth);

    const steel = new THREE.MeshStandardMaterial({ color: "#b38a3a", roughness: 0.35, metalness: 0.7 });
    const front = new THREE.MeshStandardMaterial({ map: this.wheels, roughness: 0.4, metalness: 0.2 });
    add(lock, [LOCK.wide, LOCK.high, LOCK.deep], [0, -LOCK.high / 2 - 0.022, 0], steel);
    add(lock, [LOCK.wide * 0.8, 0.028, 0.004], [0, -LOCK.high / 2 - 0.024, LOCK.deep / 2 + 0.001], [
      steel, steel, steel, steel, front, steel,
    ]);
    const bow = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.0045, 10, 20, Math.PI), bare);
    bow.position.y = -0.024;
    lock.add(bow);
    lock.position.set(0, HIGH - 0.028, DEEP / 2 + 0.034);
    root.add(lock);
    return bow;
  }

  /** The number that one sees on the lock. */
  turnWheels(code: number): void {
    const text = String(code).padStart(3, "0");
    if (text === this.shown) return;
    this.shown = text;
    const c = (this.wheels.image as HTMLCanvasElement).getContext("2d")!;
    c.fillStyle = "#20242a";
    c.fillRect(0, 0, 384, 160);
    c.textAlign = "center";
    c.font = `700 118px ${HAND}`;
    [...text].forEach((n, i) => {
      c.fillStyle = "#e9dfc4";
      c.fillRect(12 + i * 124, 10, 112, 140);
      c.fillStyle = "#1b1712";
      c.fillText(bangla(Number(n)), 68 + i * 124, 122);
    });
    this.wheels.needsUpdate = true;
  }

  /** open: 0 = shut, 1 = the lid leans back. rattle = somebody pulls at the lock. */
  set(open: number, rattle = 0): void {
    this.lid.rotation.x = -OPEN * open;
    // the open lock hangs beside the ring no longer
    this.lock.visible = open < 0.02;
    this.lock.rotation.z = Math.sin(rattle * 40) * 0.16 * rattle;
    this.bow.position.y = -0.024;
  }

  /** The file lies on the clothes. */
  fill(): void {
    const { x, y, z } = this.root.position;
    this.file.layDown(x - 0.04, y + TIN + CLOTH + 0.001, z + 0.01, 0.06);
  }

  stand(x: number, y: number, z: number): void {
    this.root.position.set(x, y, z);
    this.root.updateMatrixWorld(true);
  }

  /** Nobody walks through it. */
  pushOut(position: THREE.Vector3, radius: number): void {
    if (!this.root.visible) return;
    const { x, z } = this.root.position;
    const [ox, oz] = [position.x - x, position.z - z];
    const dx = ox - THREE.MathUtils.clamp(ox, -WIDE / 2, WIDE / 2);
    const dz = oz - THREE.MathUtils.clamp(oz, -DEEP / 2, DEEP / 2);
    const far = Math.hypot(dx, dz);
    if (far >= radius) return;
    // inside it: out to the front
    if (far < 1e-4) position.z = z + DEEP / 2 + radius;
    else {
      position.x += (dx / far) * (radius - far);
      position.z += (dz / far) * (radius - far);
    }
  }

  dispose(): void {
    this.file.dispose();
    freeMemory(this.root);
  }
}
