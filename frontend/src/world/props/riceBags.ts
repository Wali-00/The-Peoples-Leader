import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { HAND } from "./paper";
import { picture } from "./HeldSheet";

/** A woven bag full of rice, in metres: it stands on its short side, its front looks to +Z. */
export const BAG = { wide: 0.46, high: 0.7, thick: 0.23 };

/** Where a bag lies or stands. */
export interface BagPlace {
  at: [x: number, y: number, z: number];
  /** The way its front looks when it stands, or its head when it lies. */
  turn: number;
  /** It lies on its back. */
  lies?: boolean;
}

/** What is printed on a bag. relief = it may not be sold; market = the new bags of the dealer. */
export type Print = "relief" | "market";

/** Full in the middle, flat at the seams. */
export function bagShape(): THREE.BufferGeometry {
  const { wide, high, thick } = BAG;
  const side = (back: boolean) => {
    const plane = new THREE.PlaneGeometry(wide, high, 12, 16);
    const at = plane.attributes.position;
    for (let i = 0; i < at.count; i++) {
      const u = (at.getX(i) / wide) * 2;
      const v = (at.getY(i) / high) * 2;
      const flat = (t: number, power: number) => Math.max(0, 1 - Math.abs(t) ** power);
      const full = flat(u, 3) ** 0.55 * flat(v, 6) ** 0.6;
      // rice settles: the lower half is fuller, and the sides are drawn in a little
      const z = (thick / 2) * full * (1.04 - v * 0.12) + Math.sin(u * 5 + v * 3) * 0.004 * full;
      at.setXYZ(i, at.getX(i) * (1 - 0.07 * (1 - v * v)), at.getY(i) + high / 2, z);
    }
    if (back) plane.rotateY(Math.PI);
    return plane;
  };
  const shape = mergeGeometries([side(false), side(true)]);
  shape.computeVertexNormals();
  return shape;
}

/** Woven plastic with letters; no real emblem. */
export function bagPicture(print: Print): THREE.CanvasTexture {
  const [cloth, ink, second] =
    print === "relief" ? ["#e9e6da", "#1c6b3f", "#a5281e"] : ["#e7d29a", "#a3231b", "#2b2f6b"];
  return picture(512, 780, cloth, (c) => {
    // the threads of the cloth
    c.globalAlpha = 0.09;
    c.fillStyle = "#4a4232";
    for (let x = 0; x < 512; x += 6) c.fillRect(x, 0, 2, 780);
    for (let y = 0; y < 780; y += 6) c.fillRect(0, y, 512, 2);
    c.globalAlpha = 1;
    // sewn at the top and at the bottom
    c.strokeStyle = "#7d745e";
    c.lineWidth = 4;
    c.setLineDash([14, 8]);
    for (const y of [26, 754]) {
      c.beginPath();
      c.moveTo(0, y);
      c.lineTo(512, y);
      c.stroke();
    }
    c.setLineDash([]);
    c.fillStyle = ink;
    for (const y of [92, 672]) c.fillRect(40, y, 432, 14);
    c.textAlign = "center";
    const write = (text: string, y: number, size: number, color = ink) => {
      c.fillStyle = color;
      c.font = `700 ${size}px ${HAND}`;
      c.fillText(text, 256, y);
    };
    if (print === "relief") {
      write("সরকারি", 232, 112);
      write("চাল", 352, 124);
      write("বিক্রির জন্য নয়", 462, 56, second);
      write("৩০ কেজি", 596, 80);
    } else {
      write("মিনিকেট", 232, 104);
      write("চাল", 352, 124);
      write("বাছাই করা", 456, 60, second);
      write("৩০ কেজি", 596, 80);
    }
  });
}

/** One look for all bags of a kind. */
export function bagCloth(print: Print): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ map: bagPicture(print), roughness: 0.78 });
}

/** Several bags beside and on top of each other. */
export function bagPile(shape: THREE.BufferGeometry, cloth: THREE.Material, places: BagPlace[]): THREE.InstancedMesh {
  const pile = new THREE.InstancedMesh(shape, cloth, places.length);
  const [turn, back] = [new THREE.Quaternion(), new THREE.Quaternion()];
  const size = new THREE.Vector3(1, 1, 1);
  const up = new THREE.Vector3(0, 1, 0);
  const matrix = new THREE.Matrix4();
  back.setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
  places.forEach(({ at: [x, y, z], turn: angle, lies }, i) => {
    turn.setFromAxisAngle(up, angle);
    // lying it is flatter, and its middle is at this place
    const at = new THREE.Vector3(x, y, z);
    if (lies) {
      at.add(new THREE.Vector3(0, 0, BAG.high / 2).applyQuaternion(turn));
      at.y += (BAG.thick / 2) * 0.86;
      turn.multiply(back);
      size.set(1.03, 1, 0.86);
    } else size.set(1, 1, 1);
    pile.setMatrixAt(i, matrix.compose(at, turn, size));
  });
  pile.castShadow = pile.receiveShadow = true;
  pile.computeBoundingSphere();
  return pile;
}

/** Grains of rice, painted thickly or thinly; the rest of the picture is clear. */
function grains(count: number, reach: (t: number) => number): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const c = canvas.getContext("2d")!;
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < count; i++) {
    const far = reach(random()) * 120;
    const way = random() * Math.PI * 2;
    c.save();
    c.translate(128 + Math.cos(way) * far, 128 + Math.sin(way) * far);
    c.rotate(random() * Math.PI);
    c.fillStyle = ["#fbf7e8", "#efe7cd", "#e2d8b8"][i % 3];
    c.beginPath();
    c.ellipse(0, 0, 4.4, 1.7, 0, 0, 7);
    c.fill();
    c.restore();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

/** Rice that has run out of a bag: small patches on the ground, each with its place and size. */
export function spiltRice(places: [x: number, y: number, z: number, size: number][]): THREE.Mesh {
  const parts = places.map(([x, y, z, size], i) =>
    new THREE.PlaneGeometry(size, size)
      .rotateX(-Math.PI / 2)
      .rotateY(i * 2.4)
      .translate(x, y + 0.014, z),
  );
  const mesh = new THREE.Mesh(
    mergeGeometries(parts),
    new THREE.MeshStandardMaterial({
      map: grains(620, (t) => t ** 0.9),
      alphaTest: 0.4,
      roughness: 0.6,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  mesh.receiveShadow = true;
  return mesh;
}

/** Rice that runs out of a bag into a sack below it. */
export class RiceStream {
  readonly mesh: THREE.Mesh;
  private readonly map = grains(1500, (t) => t * 1.4);

  constructor() {
    this.map.wrapS = this.map.wrapT = THREE.RepeatWrapping;
    this.map.repeat.set(2, 2.4);
    // the origin is at the top, and it is one metre long
    const shape = new THREE.CylinderGeometry(0.05, 0.026, 1, 12, 1, true).translate(0, -0.5, 0);
    this.mesh = new THREE.Mesh(
      shape,
      new THREE.MeshStandardMaterial({ map: this.map, alphaTest: 0.3, side: THREE.DoubleSide, roughness: 0.6 }),
    );
    this.mesh.castShadow = true;
    this.mesh.visible = false;
    this.mesh.userData.moves = true;
  }

  /** It falls from this point down to this height. */
  fall(from: THREE.Vector3, to: number, dt: number): void {
    this.mesh.position.copy(from);
    this.mesh.scale.y = Math.max(0.02, from.y - to);
    this.map.offset.y += dt * 2.6;
  }
}
