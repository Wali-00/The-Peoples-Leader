import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { type RestPlace, bench, moved } from "../RestPlace";

/** The surfaces used in the bazaar. Everything with the same look is one mesh. */
export type Look =
  | "tin"
  | "wood"
  | "concrete"
  | "jute"
  | "paint"
  | "shiny"
  | "metal"
  | "sign"
  | "glow";

/** Metres covered by one repeat of each picture: across, along. */
const TILE: Partial<Record<Look, [number, number]>> = {
  tin: [3.2, 4.2],
  wood: [1.2, 1.2],
  concrete: [2.4, 2.4],
  jute: [0.6, 0.6],
};

/** Parts this far apart along the road go into different meshes. */
const CHUNK = 14;

type Vec = [number, number, number];

export interface Placing {
  at?: Vec;
  /** Turn in radians: x, y, z. */
  turn?: Vec;
  size?: number | Vec;
  color?: THREE.ColorRepresentation;
}

const euler = new THREE.Euler();
const quaternion = new THREE.Quaternion();
const position = new THREE.Vector3();
const scale = new THREE.Vector3();
const local = new THREE.Matrix4();
const tint = new THREE.Color();
const PALE = new THREE.Color("#c2bdb4");

/**
 * Collects many small parts and joins them into a few big meshes,
 * so thousands of pots, sacks and vegetables are drawn quickly.
 */
export class Kit {
  /** Every part is placed relative to this. */
  readonly base = new THREE.Matrix4();
  /** The benches among the parts. */
  readonly seats: RestPlace[] = [];
  private readonly parts = new Map<string, THREE.BufferGeometry[]>();
  private readonly lighter: Map<THREE.BufferGeometry, THREE.BufferGeometry>;

  /** lighter = shapes to take instead of others, see LIGHT_SHAPES. */
  constructor(lighter = new Map<THREE.BufferGeometry, THREE.BufferGeometry>()) {
    this.lighter = lighter;
  }

  /** Moves the origin for the next parts, e.g. to the middle of a shop front. */
  origin(x: number, y: number, z: number, turn = 0): void {
    this.base.makeRotationY(turn).setPosition(x, y, z);
  }

  /** Remembers that one can sit here. at = middle of the seat, alongZ = the bench lies along z. */
  seat(at: Vec, length: number, alongZ: boolean): void {
    const place = bench(...at, alongZ ? Math.PI / 2 : 0, length / 2);
    this.seats.push(moved(place, this.base));
  }

  add(look: Look, shape: THREE.BufferGeometry, placing: Placing = {}): void {
    const { at = [0, 0, 0], turn = [0, 0, 0], size = 1, color } = placing;
    const g = (this.lighter.get(shape) ?? shape).clone();
    local.compose(
      position.set(...at),
      quaternion.setFromEuler(euler.set(...turn)),
      typeof size === "number" ? scale.setScalar(size) : scale.set(...size),
    );
    g.applyMatrix4(local).applyMatrix4(this.base);
    tint.set(color ?? "#ffffff");
    // the pictures of wood are brown already
    if (look === "wood") tint.lerp(PALE, 0.72);
    const count = g.attributes.position.count;
    const colors = new Float32Array(count * 3);
    const own = shape.attributes.color;
    for (let i = 0; i < count; i++) {
      colors[i * 3] = tint.r * (own ? own.getX(i) : 1);
      colors[i * 3 + 1] = tint.g * (own ? own.getY(i) : 1);
      colors[i * 3 + 2] = tint.b * (own ? own.getZ(i) : 1);
    }
    g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    const chunk = Math.floor(g.attributes.position.getZ(0) / CHUNK);
    const key = `${look}|${chunk}`;
    const list = this.parts.get(key);
    if (list) list.push(g);
    else this.parts.set(key, [g]);
  }

  /** A box whose picture keeps its real size, however long the box is. */
  box(
    look: Look,
    size: Vec,
    at: Vec,
    color?: THREE.ColorRepresentation,
    turn?: Vec,
  ): void {
    const [w, h, d] = size;
    const g = new THREE.BoxGeometry(w, h, d);
    const uv = g.attributes.uv;
    const [across, along] = TILE[look] ?? [1, 1];
    const faces: [number, number][] = [
      [d, h],
      [d, h],
      [w, d],
      [w, d],
      [w, h],
      [w, h],
    ];
    // Boards run along the longest side of a wooden part.
    const start = at[0] * 0.37 + at[2] * 0.61;
    for (let i = 0; i < uv.count; i++) {
      let [a, b] = faces[Math.floor(i / 4)];
      let u = uv.getX(i);
      let v = uv.getY(i);
      if (look === "wood" && a < b) {
        [a, b] = [b, a];
        [u, v] = [v, u];
      }
      uv.setXY(i, (u * a) / across + start, (v * b) / along + start * 0.7);
    }
    this.add(look, g, { at, turn, color });
  }

  /** A straight round bar between two points. */
  bar(
    look: Look,
    from: Vec,
    to: Vec,
    radius: number,
    color?: THREE.ColorRepresentation,
    sides = 8,
  ): void {
    const a = new THREE.Vector3(...from);
    const b = new THREE.Vector3(...to);
    const g = new THREE.CylinderGeometry(
      radius,
      radius,
      a.distanceTo(b),
      sides,
    );
    g.applyQuaternion(
      new THREE.Quaternion().setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        b.clone().sub(a).normalize(),
      ),
    );
    const m = a.add(b).multiplyScalar(0.5);
    this.add(look, g, { at: [m.x, m.y, m.z], color });
  }

  /** A bent round bar through several points. */
  tube(
    look: Look,
    points: Vec[],
    radius: number,
    color?: THREE.ColorRepresentation,
    sides = 6,
    segments = points.length * 5,
  ): void {
    const curve = new THREE.CatmullRomCurve3(
      points.map((p) => new THREE.Vector3(...p)),
    );
    this.add(look, new THREE.TubeGeometry(curve, segments, radius, sides), {
      color,
    });
  }

  /** Joins everything added so far. */
  build(materials: Record<Look, THREE.Material>): THREE.Group {
    const group = new THREE.Group();
    for (const [key, list] of this.parts) {
      const look = key.split("|")[0] as Look;
      const mesh = new THREE.Mesh(mergeGeometries(list), materials[look]);
      mesh.name = look;
      mesh.receiveShadow = look !== "glow";
      group.add(mesh);
      for (const g of list) g.dispose();
    }
    this.parts.clear();
    return group;
  }
}

/** A shape turned on a lathe: pairs of radius and height, from bottom to top. */
export function turned(
  profile: [number, number][],
  sides = 14,
  smooth = 0,
): THREE.BufferGeometry {
  const points = profile.map(([r, y]) => new THREE.Vector2(r, y));
  return new THREE.LatheGeometry(
    smooth ? new THREE.SplineCurve(points).getPoints(smooth) : points,
    sides,
  );
}
