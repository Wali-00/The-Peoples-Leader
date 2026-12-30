import * as THREE from "three";
import { freeMemory } from "../../engine/freeMemory";
import { type Point, smoothLine } from "../valopur/plan";

/** One step, and how far each foot is beside the way; the size of a print. In metres. */
const STEP = 0.66;
const BESIDE = 0.1;
const PRINT = { wide: 0.115, long: 0.29 };

/** Muddy prints of two sandals from one place to another. */
export class Footprints {
  readonly root: THREE.InstancedMesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>;

  /** step = metres from one foot to the next. */
  constructor(way: Point[], ground: (x: number, z: number) => number, step = STEP) {
    const line = smoothLine(way, 0.2);
    const at: [x: number, z: number, turned: number][] = [];
    let gone = 0;
    for (let i = 1; i < line.length; i++) {
      const [[ax, az], [bx, bz]] = [line[i - 1], line[i]];
      gone += Math.hypot(bx - ax, bz - az);
      if (gone < step) continue;
      gone -= step;
      at.push([bx, bz, Math.atan2(bx - ax, bz - az)]);
    }
    const plane = new THREE.PlaneGeometry(PRINT.wide, PRINT.long).rotateX(-Math.PI / 2);
    const material = new THREE.MeshStandardMaterial({
      map: sole(),
      transparent: true,
      depthWrite: false,
      roughness: 0.85,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    });
    this.root = new THREE.InstancedMesh(plane, material, at.length);
    const m = new THREE.Matrix4();
    const turn = new THREE.Quaternion();
    const one = new THREE.Vector3(1, 1, 1);
    at.forEach(([x, z, turned], i) => {
      const side = i % 2 ? 1 : -1;
      const [px, pz] = [x + Math.cos(turned) * BESIDE * side, z - Math.sin(turned) * BESIDE * side];
      // his toes look a little outwards
      turn.setFromAxisAngle(new THREE.Vector3(0, 1, 0), turned + Math.PI + side * 0.14);
      m.compose(new THREE.Vector3(px, ground(px, pz) + 0.014, pz), turn, one);
      this.root.setMatrixAt(i, m);
    });
    this.root.frustumCulled = false;
    this.root.receiveShadow = true;
    this.root.renderOrder = 2;
    this.root.visible = false;
  }

  dispose(): void {
    freeMemory(this.root);
  }
}

/** The sole of a sandal, printed with wet mud. */
function sole(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 96;
  canvas.height = 240;
  const c = canvas.getContext("2d")!;
  c.fillStyle = "rgba(40,26,14,0.94)";
  c.beginPath();
  c.ellipse(48, 74, 38, 66, 0, 0, 7);
  c.fill();
  c.beginPath();
  c.ellipse(48, 196, 29, 38, 0, 0, 7);
  c.fill();
  c.fillRect(27, 110, 42, 70);
  // its grooves have left no mud
  c.globalCompositeOperation = "destination-out";
  c.lineWidth = 5;
  c.strokeStyle = "rgba(0,0,0,0.5)";
  for (let y = 26; y < 226; y += 16) {
    c.beginPath();
    c.moveTo(8, y + 6);
    c.lineTo(48, y - 3);
    c.lineTo(88, y + 6);
    c.stroke();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}
