import * as THREE from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { Kit, type Look } from "./Kit";

type Vec = [number, number, number];
const IRON = "#24392f";
const WORN = "#3d5247";
const STEEL = "#a9aeb0";
const BOARD = "#8a6c48";

/** Heights and places of the moving parts. */
const SHAFT = { x: 0.14, y: 0.6 };
const HINGE = { x: -0.02, y: 0.62 };
/** How far the paper plate leans back when it is open. */
const OPEN = 0.72;

/**
 * An old printing machine that is driven with the foot. Its front is at -X, where the printer
 * stands; the big wheel turns on the side of +Z.
 */
export class PrintingPress {
  readonly root = new THREE.Group();
  /** How fast it runs: 0 = it stands still, 1 = as when he prints. */
  speed = 0;
  private readonly wheel: THREE.Group;
  private readonly plate: THREE.Group;
  private readonly rollers: THREE.Group;
  private turned = 0.4;
  private pace = 0;

  constructor(surfaces: Record<Look, THREE.Material>) {
    const part = (make: (kit: Kit) => void) => {
      const kit = new Kit();
      make(kit);
      const group = kit.build(surfaces);
      for (const mesh of group.children) mesh.castShadow = mesh.receiveShadow = true;
      this.root.add(group);
      return group;
    };
    part(frame);
    this.wheel = part(bigWheel);
    this.wheel.position.set(SHAFT.x, SHAFT.y, 0);
    this.plate = part(paperPlate);
    this.plate.position.set(HINGE.x, HINGE.y, 0);
    this.rollers = part(inkRollers);
    this.move();
  }

  update(dt: number): void {
    // the heavy wheel needs a moment to start and to stop
    this.pace += (this.speed - this.pace) * Math.min(1, dt * 1.6);
    if (this.pace < 0.004) return;
    this.turned += this.pace * dt * 5.2;
    this.move();
  }

  /** With every turn of the wheel the plate closes once, and the rollers go down and up. */
  private move(): void {
    this.wheel.rotation.z = -this.turned;
    const closed = 0.5 - 0.5 * Math.cos(this.turned / 2);
    this.plate.rotation.z = OPEN * (1 - closed);
    this.rollers.position.y = -0.34 * (1 - closed);
  }
}

/** Two sides of cast iron with everything that does not move between them. */
function frame(kit: Kit): void {
  const side = new THREE.Shape();
  side.moveTo(-0.46, 0);
  side.lineTo(-0.3, 0);
  side.quadraticCurveTo(-0.2, 0.26, 0.05, 0.27);
  side.quadraticCurveTo(0.26, 0.26, 0.34, 0);
  side.lineTo(0.5, 0);
  side.quadraticCurveTo(0.38, 0.5, 0.36, 0.86);
  side.lineTo(0.3, 1.24);
  side.lineTo(0.12, 1.24);
  side.lineTo(0.1, 0.72);
  side.quadraticCurveTo(-0.1, 0.7, -0.2, 0.62);
  side.quadraticCurveTo(-0.36, 0.44, -0.46, 0);
  for (const z of [-0.33, 0.33]) {
    const shape = new THREE.ExtrudeGeometry(side, { depth: 0.045, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 1, curveSegments: 8 });
    kit.add("shiny", mergeVertices(shape), { at: [0, 0, z - 0.022], color: IRON });
  }
  for (const [x, y] of [[-0.3, 0.16], [0.36, 0.16], [0.3, 0.95]] as const)
    kit.bar("metal", [x, y, -0.34], [x, y, 0.34], 0.022, WORN);
  // the bed that carries the letters, with its iron frame
  kit.box("shiny", [0.05, 0.54, 0.6], [0.13, 0.93, 0], IRON);
  kit.box("metal", [0.02, 0.42, 0.5], [0.098, 0.93, 0], "#6d7274");
  for (let i = 0; i < 7; i++) kit.box("metal", [0.012, 0.028, 0.34 - (i % 3) * 0.07], [0.085, 1.07 - i * 0.047, 0], "#34383a");
  // the round plate for the ink, above everything
  kit.add("shiny", new THREE.CylinderGeometry(0.25, 0.25, 0.03, 36), { at: [0.16, 1.4, 0], turn: [0, 0, 0.62], color: IRON });
  kit.add("shiny", new THREE.CylinderGeometry(0.236, 0.236, 0.012, 36), { at: [0.149, 1.418, 0], turn: [0, 0, 0.62], color: "#151312" });
  kit.bar("metal", [0.24, 1.0, 0], [0.18, 1.38, 0], 0.035, WORN);
  // the shaft with a toothed wheel, and the board for the foot
  kit.bar("metal", [SHAFT.x, SHAFT.y, -0.46], [SHAFT.x, SHAFT.y, 0.54], 0.026, STEEL, 12);
  kit.add("shiny", new THREE.CylinderGeometry(0.2, 0.2, 0.035, 30), { at: [SHAFT.x, SHAFT.y, -0.42], turn: [Math.PI / 2, 0, 0], color: IRON });
  for (let i = 0; i < 30; i++) {
    const a = (i * Math.PI) / 15;
    kit.box("shiny", [0.022, 0.018, 0.035], [SHAFT.x + Math.cos(a) * 0.205, SHAFT.y + Math.sin(a) * 0.205, -0.42], IRON, [0, 0, a]);
  }
  kit.box("wood", [0.3, 0.022, 0.26], [-0.46, 0.09, 0], BOARD, [0, 0, 0.12]);
  kit.bar("metal", [-0.34, 0.1, 0], [0.1, 0.3, 0], 0.014, WORN);
  kit.bar("metal", [0.1, 0.3, 0], [SHAFT.x, SHAFT.y - 0.05, 0], 0.014, WORN);
  // boards for the paper that waits and for the sheets that are ready
  for (const [z, high] of [[-0.24, 0.05], [0.24, 0.026]] as const) {
    kit.box("wood", [0.34, 0.02, 0.44], [-0.4, 1.0, z * 1.06], BOARD);
    kit.box("paint", [0.27, high, 0.37], [-0.4, 1.01 + high / 2, z * 1.06], "#e6dfcd");
  }
  for (const z of [-0.34, 0.34]) kit.bar("metal", [-0.2, 0.62, z], [-0.38, 0.99, z], 0.014, WORN);
}

/** The heavy wheel with bent spokes; its middle is at the origin. */
function bigWheel(kit: Kit): void {
  const z = 0.47;
  kit.add("shiny", new THREE.TorusGeometry(0.4, 0.032, 10, 48), { at: [0, 0, z], color: IRON });
  kit.add("metal", new THREE.CylinderGeometry(0.418, 0.418, 0.03, 48, 1, true), { at: [0, 0, z], turn: [Math.PI / 2, 0, 0], color: "#7d8284" });
  kit.add("shiny", new THREE.CylinderGeometry(0.06, 0.06, 0.09, 16), { at: [0, 0, z], turn: [Math.PI / 2, 0, 0], color: IRON });
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const on = (r: number, bend: number): Vec => [Math.cos(a + bend) * r, Math.sin(a + bend) * r, z];
    kit.tube("shiny", [on(0.04, 0), on(0.15, 0.2), on(0.28, 0.16), on(0.39, -0.08)], 0.016, IRON, 6, 10);
  }
}

/** The plate that presses the paper against the letters. It turns round its lower edge. */
function paperPlate(kit: Kit): void {
  kit.box("shiny", [0.045, 0.5, 0.56], [-0.03, 0.3, 0], WORN);
  kit.box("paint", [0.006, 0.44, 0.5], [-0.004, 0.31, 0], "#d9cba6");
  kit.box("paint", [0.004, 0.36, 0.27], [0.001, 0.31, 0], "#efe8d8");
  for (const z of [-0.17, 0.17]) kit.bar("metal", [0.006, 0.08, z], [0.006, 0.52, z], 0.006, STEEL, 6);
  kit.bar("metal", [-0.01, 0.02, -0.33], [-0.01, 0.02, 0.33], 0.02, STEEL);
}

/** Three rollers with ink on two arms. */
function inkRollers(kit: Kit): void {
  for (const y of [1.2, 1.275, 1.35]) {
    kit.bar("shiny", [0.045, y, -0.25], [0.045, y, 0.25], 0.026, "#1b1715", 14);
    kit.bar("metal", [0.045, y, -0.3], [0.045, y, 0.3], 0.008, STEEL);
  }
  for (const z of [-0.29, 0.29]) {
    kit.box("shiny", [0.022, 0.22, 0.014], [0.05, 1.275, z], IRON);
    kit.bar("metal", [0.05, 1.2, z], [0.22, 0.98, z], 0.011, WORN);
  }
}
