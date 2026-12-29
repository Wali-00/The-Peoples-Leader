import * as THREE from "three";
import { Kit, type Look } from "../bazaar/Kit";
import { PLATFORM } from "../bazaar/vehicles";
import { CargoVan } from "./CargoVan";
import { SHEET } from "./RoofGround";
import { tinKinds, tinSheet } from "./tinSheet";

/** So many sheets lie on the van; three of them are for later. */
const PILED = 8;
/** The pile reaches far behind the wheels: its middle, as the van sees it. */
const MIDDLE = -1.28;
/** A sheet that falls: seconds until it lies on the road, and how far beside the van. */
const FALL = { seconds: 0.75, beside: 1.45 };

/** The flat van that brings tin and wood from the bazaar to the school. */
export class TinVan extends CargoVan {
  /** Beams and sheets, which begin to sway when he drives too fast. */
  private readonly load = new THREE.Group();
  private readonly sheets: THREE.Mesh[] = [];
  private readonly fallen: THREE.Mesh;
  private readonly kinds: THREE.MeshStandardMaterial[];
  private falls: { time: number; side: number; from: THREE.Vector3; turned: number } | null = null;

  constructor(surfaces: Record<Look, THREE.Material>) {
    super(surfaces, 11);
    this.kinds = tinKinds(surfaces.tin);
    const { high } = PLATFORM;
    const kit = new Kit();
    // two bearers, the new beams, and the tin on top of them
    for (const z of [-0.2, -1.15]) kit.box("wood", [0.98, 0.05, 0.07], [0, 0.025, z], "#6f5232");
    for (let i = 0; i < 6; i++)
      kit.box("wood", [0.07, 0.06, 3.0], [-0.36 + i * 0.145, 0.082, MIDDLE + 0.05 + (i % 3) * 0.05], i % 2 ? "#b98e55" : "#a87d48");
    // ropes round the whole pile
    for (const z of [-0.35, -1.05])
      kit.tube("jute", [[-0.52, -0.06, z], [-0.47, 0.17, z], [-0.38, 0.29, z], [0.38, 0.29, z], [0.47, 0.17, z], [0.52, -0.06, z]], 0.009, "#b79a63", 6, 40);
    this.load.add(kit.build(surfaces));
    const tin = tinSheet(SHEET.wide, SHEET.long, 12);
    for (let i = 0; i < PILED; i++) {
      const sheet = new THREE.Mesh(tin, this.kinds[0]);
      sheet.position.set(Math.sin(i * 2.7) * 0.012, 0.127 + i * 0.02, MIDDLE + Math.sin(i * 1.9) * 0.03);
      sheet.rotation.y = Math.sin(i * 3.1) * 0.008;
      this.sheets.push(sheet);
    }
    this.load.add(...this.sheets);
    this.load.position.y = high;
    this.fallen = new THREE.Mesh(tin, this.kinds[0]);
    this.fallen.visible = false;
    this.root.add(this.load, this.fallen);
    this.finished();
  }

  /** Which tin he has bought. */
  set tin(kind: number) {
    for (const mesh of [...this.sheets, this.fallen]) mesh.material = this.kinds[kind];
  }

  /** The tin and the wood lie on it. */
  set loaded(on: boolean) {
    this.load.visible = on;
  }

  /** How the load leans: to the left in radians, and how much the upper sheets slide, 0..1. */
  sway(lean: number, loose: number, time: number): void {
    this.load.rotation.z = lean;
    this.sheets.forEach((sheet, i) => {
      const part = i / (PILED - 1);
      sheet.position.x = Math.sin(i * 2.7) * 0.012 - Math.sign(lean || 1) * part * loose * 0.11;
      sheet.position.y = 0.127 + i * 0.02 + Math.abs(Math.sin(time * 13 + i)) * loose * 0.012;
    });
  }

  /** The uppermost sheet slides down; side: 1 = to the left. */
  drop(side: 1 | -1): void {
    const top = this.sheets[PILED - 1];
    top.visible = false;
    this.root.updateMatrixWorld(true);
    const from = this.root.localToWorld(new THREE.Vector3(0, PLATFORM.high + 0.3, MIDDLE));
    this.falls = { time: 0, side, from, turned: this.root.rotation.y };
    this.fallen.visible = true;
  }

  /** It lies on the van again. */
  pickUp(): void {
    this.sheets[PILED - 1].visible = true;
    this.fallen.visible = false;
    this.falls = null;
  }

  /** The sheet stays where it has fallen, however far the van rolls on. */
  update(dt: number): void {
    const { falls, fallen, root } = this;
    if (!falls) return;
    falls.time += dt;
    const k = Math.min(1, falls.time / FALL.seconds);
    const { side, from, turned } = falls;
    const out = side * FALL.beside * k;
    // its middle, first over the edge and then down
    const at = new THREE.Vector3(from.x + Math.cos(turned) * out, 0, from.z - Math.sin(turned) * out);
    const ground = root.position.y + 0.03;
    at.y = THREE.MathUtils.lerp(from.y, ground, k * k);
    const lies = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, turned + side * 0.5 * k, -side * Math.sin(k * Math.PI) * 0.9, "YXZ"));
    root.updateMatrixWorld(true);
    fallen.position.copy(root.worldToLocal(at));
    fallen.quaternion.copy(root.quaternion).invert().multiply(lies);
  }

  dispose(): void {
    for (const kind of this.kinds) kind.dispose();
    this.fallen.geometry.dispose();
  }
}
