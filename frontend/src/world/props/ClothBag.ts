import * as THREE from "three";
import type { Side } from "../../entities/pose";
import type { Character } from "../../entities/Character";

/** Size of the cloth, and the length of its handles, in metres. */
const WIDE = 0.31;
const HIGH = 0.33;
const DEEP = 0.085;
const HANDLE = 0.2;
/** The middle of the cloth hangs this far below the hand. */
const LONG = HANDLE + HIGH / 2;

const UP = new THREE.Vector3(0, 1, 0);

/** A bag of thick cotton with two handles, as people carry it to the market. */
export class ClothBag {
  /** Its origin is where a hand holds it. */
  readonly root = new THREE.Group();
  /** The edges of the papers that look out of it. */
  private readonly sheets: THREE.Mesh[] = [];
  /** Follows the hand a little late, so the bag swings. */
  private readonly weight = new THREE.Vector3();
  private readonly hand = new THREE.Vector3();
  private readonly line = new THREE.Vector3();
  private readonly swing = new THREE.Quaternion();
  private readonly turn = new THREE.Quaternion();

  constructor() {
    const cloth = new THREE.MeshStandardMaterial({
      map: weave(),
      roughness: 0.95,
      side: THREE.DoubleSide,
    });
    const strap = new THREE.MeshStandardMaterial({ color: "#6d2b24", roughness: 0.9 });
    const paper = new THREE.MeshStandardMaterial({ color: "#efe6cf", roughness: 0.9 });
    this.root.add(new THREE.Mesh(sack(), cloth));
    for (const side of [-1, 1]) {
      const loop = new THREE.CatmullRomCurve3(
        [
          [-0.075, -HANDLE - 0.05, side * 0.036],
          [-0.07, -HANDLE + 0.03, side * 0.03],
          [-0.045, -0.03, side * 0.008],
          [0, 0, 0],
          [0.045, -0.03, side * 0.008],
          [0.07, -HANDLE + 0.03, side * 0.03],
          [0.075, -HANDLE - 0.05, side * 0.036],
        ].map(([x, y, z]) => new THREE.Vector3(x, y, z)),
      );
      const band = new THREE.Mesh(new THREE.TubeGeometry(loop, 28, 0.0075, 6), strap);
      this.root.add(band);
    }
    for (const [x, z, high, lean] of [
      [-0.03, -0.012, 0.03, 0.05],
      [0.02, 0.004, 0.045, -0.07],
      [0.0, 0.016, 0.022, 0.02],
    ]) {
      const sheet = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.004), paper);
      sheet.position.set(x, -HANDLE - 0.1 + high, z);
      sheet.rotation.z = lean;
      this.sheets.push(sheet);
      this.root.add(sheet);
    }
    for (const part of this.root.children) part.castShadow = part.receiveShadow = true;
    this.root.userData.moves = true;
    this.root.visible = false;
  }

  /** So many papers are in it. */
  fill(papers: number): void {
    this.sheets.forEach((sheet, i) => (sheet.visible = i < papers));
  }

  /** It hangs from a point. along = the way its broad side runs, as an angle. */
  hang(at: THREE.Vector3, along: number, dt: number): void {
    const { root, weight, line } = this;
    root.position.copy(at);
    line.copy(at).addScaledVector(UP, -LONG);
    if (weight.distanceTo(line) > 0.8) weight.copy(line);
    weight.x = THREE.MathUtils.damp(weight.x, line.x, 13, dt);
    weight.z = THREE.MathUtils.damp(weight.z, line.z, 13, dt);
    weight.y = line.y;
    line.subVectors(at, weight);
    // it never swings far
    const aside = Math.hypot(line.x, line.z);
    const most = LONG * 0.45;
    if (aside > most) {
      line.x *= most / aside;
      line.z *= most / aside;
    }
    this.swing.setFromUnitVectors(UP, line.normalize());
    this.turn.setFromAxisAngle(UP, along - Math.PI / 2);
    root.quaternion.multiplyQuaternions(this.swing, this.turn);
  }

  /** Where the closed hand of somebody holds it. */
  grip(who: Character, side: Side, out = new THREE.Vector3()): THREE.Vector3 {
    const { pose } = who;
    pose.worldPosition(`${side}HandMiddle1`, out);
    out.lerp(pose.worldPosition(`${side}HandMiddle2`, this.hand), 0.5);
    return out.addScaledVector(pose.handAxes(side).palm, 0.018);
  }

  /** Somebody carries it at his side. */
  carry(who: Character, side: Side, dt: number): void {
    who.pose.curlFingers(side, 0.8);
    const { y } = who.root.rotation;
    const at = this.grip(who, side, new THREE.Vector3());
    // a little away from the leg
    const out = side === "Left" ? 0.035 : -0.035;
    at.x += Math.cos(y) * out;
    at.z -= Math.sin(y) * out;
    this.hang(at, y, dt);
  }
}

/** A cloth sack: full below, flat at its open top. */
function sack(): THREE.BufferGeometry {
  const around = 40;
  const rows = 14;
  const at: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  for (let j = 0; j <= rows; j++) {
    const v = j / rows; // 0 = bottom, 1 = open top
    const full = 0.55 + 0.75 * Math.sin(Math.min(1, v * 1.25 + 0.12) * Math.PI * 0.86);
    const wide = (WIDE / 2) * (0.93 + 0.07 * Math.sin(v * Math.PI));
    for (let i = 0; i <= around; i++) {
      const a = (i / around) * Math.PI * 2;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const crease = 1 + 0.05 * Math.sin(c * 9 + v * 6) * (1 - v * 0.5);
      at.push(
        Math.sign(c) * Math.abs(c) ** 0.45 * wide,
        -HANDLE - HIGH * (1 - v) - 0.012 * Math.abs(c) * v,
        Math.sign(s) * Math.abs(s) ** 0.8 * (DEEP / 2) * full * crease,
      );
      uv.push((c * 0.5 + 0.5) * 0.98, v);
      if (i === around || j === rows) continue;
      const k = j * (around + 1) + i;
      index.push(k, k + around + 1, k + 1, k + 1, k + around + 1, k + around + 2);
    }
  }
  // the bottom
  const middle = at.length / 3;
  at.push(0, -HANDLE - HIGH - 0.004, 0);
  uv.push(0.5, 0);
  for (let i = 0; i < around; i++) index.push(middle, i, i + 1);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** Natural cotton with woven stripes near the hem. */
function weave(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const c = canvas.getContext("2d")!;
  c.fillStyle = "#cdb98f";
  c.fillRect(0, 0, 256, 256);
  for (const [y, high, color] of [
    [172, 20, "#6d2b24"],
    [198, 5, "#2f4a3c"],
    [161, 5, "#2f4a3c"],
    [10, 8, "#6d2b24"],
  ] as const) {
    c.fillStyle = color;
    c.fillRect(0, y, 256, high);
  }
  // single threads
  for (let i = 0; i < 256; i += 2) {
    c.fillStyle = `rgba(60,40,15,${0.05 + Math.random() * 0.09})`;
    c.fillRect(i, 0, 1, 256);
    c.fillStyle = `rgba(255,245,220,${0.04 + Math.random() * 0.08})`;
    c.fillRect(0, i, 256, 1);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}
