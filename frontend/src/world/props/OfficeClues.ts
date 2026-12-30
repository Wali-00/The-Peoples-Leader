import * as THREE from "three";
import { freeMemory } from "../../engine/freeMemory";
import type { Point } from "../valopur/plan";
import { cover } from "./DamFile";
import { Footprints } from "./Footprints";
import { flat } from "./HeldSheet";
import { HAND, INK, sheet } from "./paper";

export type OfficeClue = "prints" | "folder" | "note";

/** The floor of the office, and the way of the thief from the window to the shelf. */
const FLOOR = 0.5;
const WAY: Point[] = [[30.2, -41.35], [29.75, -40.7], [29.15, -40.1], [28.75, -39.35], [28.5, -38.5]];
/** Where the empty folder and the torn note lie, and how each is turned. */
const FOLDER = { x: 28.72, z: -37.62, turn: 0.35 };
const NOTE = { x: 29.18, z: -39.05, turn: -0.3 };

/** What the thief has left in the office: his muddy feet, the empty folder, and a note from his pocket. */
export class OfficeClues {
  readonly root = new THREE.Group();
  /** The middle of each of them. */
  readonly places: Record<OfficeClue, THREE.Vector3> = {
    prints: new THREE.Vector3(29.6, FLOOR, -40.55),
    folder: new THREE.Vector3(FOLDER.x, FLOOR, FOLDER.z),
    note: new THREE.Vector3(NOTE.x, FLOOR, NOTE.z),
  };
  private readonly targets: THREE.Mesh[] = [];
  private readonly prints: Footprints;

  constructor() {
    this.prints = new Footprints(WAY, () => FLOOR, 0.4);
    this.prints.root.visible = true;
    const folder = flat([0.33, 0.24], 0.008, cover(true));
    folder.position.set(FOLDER.x, FLOOR + 0.006, FOLDER.z);
    folder.rotation.y = Math.PI / 2 + FOLDER.turn;
    const note = new THREE.Mesh(
      new THREE.PlaneGeometry(0.24, 0.156).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({ map: scrap(), alphaTest: 0.5, roughness: 0.95, side: THREE.DoubleSide }),
    );
    note.position.set(NOTE.x, FLOOR + 0.012, NOTE.z);
    note.rotation.y = NOTE.turn;
    for (const mesh of [folder, note]) mesh.receiveShadow = true;
    this.root.add(this.prints.root, folder, note);
    // larger than the things themselves: one can also click beside them
    const sizes: Record<OfficeClue, [number, number]> = { prints: [1.15, 1.15], folder: [0.5, 0.5], note: [0.42, 0.42] };
    for (const [name, [wide, deep]] of Object.entries(sizes)) {
      const target = new THREE.Mesh(new THREE.BoxGeometry(wide, 0.12, deep));
      target.name = name;
      target.position.copy(this.places[name as OfficeClue]);
      target.visible = false;
      this.targets.push(target);
      this.root.add(target);
    }
    this.root.visible = false;
  }

  /** What the player points at. */
  under(ray: THREE.Raycaster): OfficeClue | null {
    const hits = this.targets.flatMap((target) => {
      const hit = ray.ray.intersectBox(new THREE.Box3().setFromObject(target), new THREE.Vector3());
      // of two that overlap the one whose middle is nearer
      return hit ? [{ name: target.name as OfficeClue, far: hit.distanceTo(target.position) }] : [];
    });
    hits.sort((a, b) => a.far - b.far);
    return hits[0]?.name ?? null;
  }

  dispose(): void {
    this.prints.dispose();
    freeMemory(this.root);
  }
}

/** A piece of paper, torn off below. */
function scrap(): THREE.CanvasTexture {
  return sheet(640, 416, (c) => {
    c.fillStyle = INK;
    c.textAlign = "center";
    c.font = `700 74px ${HAND}`;
    c.fillText("তালার নম্বর", 320, 136);
    c.font = `700 62px ${HAND}`;
    c.fillText("আমার ভ্যানের নম্বর", 320, 246);
    c.globalCompositeOperation = "destination-out";
    c.beginPath();
    c.moveTo(0, 416);
    for (let i = 0; i <= 16; i++) c.lineTo(i * 40, 326 + Math.sin(i * 2.4) * 22 + Math.sin(i * 5.1) * 12);
    c.lineTo(640, 416);
    c.fill();
    // whatever is painted now stays on the paper that is left
    c.globalCompositeOperation = "source-atop";
  }, "#f0cf6a");
}
