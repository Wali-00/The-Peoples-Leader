import * as THREE from "three";
import { AIR_HEAD, AIR_LIGHT } from "../salon/RoomLight.glsl";
import { REFLECTED } from "../layers";

/** Light of the open sky on flat ground, to compare a room with. */
export const OPEN = 2.3;

/** The light that Blender worked out for points in the air of a place. */
export interface AirGrid {
  x: number[];
  /** Blender's y is our -z. */
  y: number[];
  /** Blender's z is the height. */
  z: number[];
  /** For every point (x fastest, then y, then z) six sides with three colours. */
  light: number[];
}

/** A place under a roof that has its own light in the air. p = measured from the place. */
export abstract class AirRoom {
  abstract readonly root: THREE.Object3D;
  abstract readonly data: AirGrid;
  /** Which side of the grid shines from +x -x +y -y +z -z, if the place is turned. */
  readonly sides: number[] = [0, 1, 2, 3, 4, 5];
  /** 0 under the open sky, 1 under the roof. */
  abstract shelter(p: THREE.Vector3): number;
  /** How much brighter than worked out somebody at this point is shown. */
  abstract gain(at: THREE.Vector3, person: boolean, p: THREE.Vector3): number;
  /** Somebody stands here and shades the floor. */
  abstract shade(at: THREE.Vector3, p: THREE.Vector3, size: number): void;
  abstract clearShades(): void;
  /** 0 outside or on the veranda, 1 well inside a closed room. */
  abstract deep(at: THREE.Vector3, p: THREE.Vector3): number;

  /**
   * The light was worked out for the day. At night it is multiplied by these colours:
   * the first one outside, the second one inside.
   */
  readonly tone = {
    out: { value: new THREE.Color("#fff") },
    in: { value: new THREE.Color("#fff") },
  };
}

/** One moving thing with its own light. */
interface Lit {
  object: THREE.Object3D;
  /** Light from +x -x +y -y +z -z. */
  air: THREE.Vector3[];
  /** 0 = the light of the open sky, 1 = the light of a room. */
  indoor: { value: number };
  /** 1 = in a closed room, where no lamp from outside shines. */
  closed: { value: number };
  /** Height of the point where the light is taken. */
  height: number;
  person: boolean;
}

/** The light in the air of all shops, for everybody who walks through them. */
export class RoomAir {
  private readonly rooms: AirRoom[];
  private readonly lit: Lit[] = [];
  private readonly spot = new THREE.Vector3();
  private readonly here = new THREE.Vector3();
  private readonly tint = new THREE.Color();

  constructor(rooms: AirRoom[]) {
    this.rooms = rooms;
  }

  /** A person or thing that moves through the shops takes on the light of the place. */
  follow(object: THREE.Object3D, height = 1.1, person = true): void {
    const lit: Lit = {
      object,
      air: Array.from({ length: 6 }, () => new THREE.Vector3()),
      indoor: { value: 0 },
      closed: { value: 0 },
      height,
      person,
    };
    this.lit.push(lit);
    object.traverse((o) => {
      o.layers.enable(REFLECTED);
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      const own = [mesh.material].flat().map((m) => this.airLit(m, lit));
      mesh.material = Array.isArray(mesh.material) ? own : own[0];
    });
    this.light(lit);
  }

  private airLit(source: THREE.Material, lit: Lit): THREE.Material {
    if (!(source instanceof THREE.MeshStandardMaterial)) return source;
    const material = source.clone();
    const before = source.onBeforeCompile;
    material.onBeforeCompile = (shader, renderer) => {
      before.call(material, shader, renderer);
      Object.assign(shader.uniforms, {
        uAir: { value: lit.air },
        uIndoor: lit.indoor,
        uClosed: lit.closed,
        uOpen: { value: OPEN },
      });
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", AIR_HEAD)
        .replace("#include <lights_fragment_maps>", AIR_LIGHT);
    };
    const key = source.customProgramCacheKey.call(source);
    material.customProgramCacheKey = () => `air|${key}`;
    return material;
  }

  /**
   * Reads the light of the air where this thing is now.
   * Gives back the shop it is in; `spot` is then measured from that shop.
   */
  private light(lit: Lit): AirRoom | null {
    let room: AirRoom | null = null;
    lit.indoor.value = lit.closed.value = 0;
    lit.object.getWorldPosition(this.here);
    this.here.y += lit.height;
    for (const r of this.rooms) {
      const shelter = r.shelter(r.root.worldToLocal(this.spot.copy(this.here)));
      if (shelter <= lit.indoor.value) continue;
      lit.indoor.value = shelter;
      room = r;
    }
    if (!room) return null;
    room.root.worldToLocal(this.spot.copy(this.here));
    const { x, y, z, light } = room.data;
    const a = place(x, this.spot.x);
    const b = place(y, -this.spot.z);
    const c = place(z, this.spot.y);
    for (const v of lit.air) v.set(0, 0, 0);
    for (let k = 0; k < 8; k++) {
      const i = a.i + (k & 1);
      const j = b.i + ((k >> 1) & 1);
      const l = c.i + (k >> 2);
      const w =
        (k & 1 ? a.t : 1 - a.t) *
        ((k >> 1) & 1 ? b.t : 1 - b.t) *
        (k >> 2 ? c.t : 1 - c.t);
      const at = (i + x.length * (j + y.length * l)) * 18;
      lit.air.forEach((v, i) => {
        const s = at + room!.sides[i] * 3;
        v.x += light[s] * w;
        v.y += light[s + 1] * w;
        v.z += light[s + 2] * w;
      });
    }
    const gain = room.gain(this.here, lit.person, this.spot);
    const deep = room.deep(this.here, this.spot);
    const { tone } = room;
    this.tint.copy(tone.out.value).lerp(tone.in.value, deep).multiplyScalar(gain);
    const { r, g, b: blue } = this.tint;
    for (const v of lit.air) v.set(v.x * r, v.y * g, v.z * blue);
    lit.closed.value = deep;
    return room;
  }

  /** After everybody moved. */
  update(): void {
    for (const room of this.rooms) room.clearShades();
    for (const lit of this.lit) {
      // nobody sees him, so he needs no light
      if (!lit.object.visible) continue;
      const room = this.light(lit);
      if (!room || !lit.person) continue;
      const size = THREE.MathUtils.smoothstep(lit.indoor.value, 0, 0.3);
      room.shade(this.here, this.spot, size);
    }
  }
}

/** Finds the two grid lines around a value. */
function place(lines: number[], v: number): { i: number; t: number } {
  let i = 0;
  while (i < lines.length - 2 && v > lines[i + 1]) i++;
  const t = (v - lines[i]) / (lines[i + 1] - lines[i]);
  return { i, t: THREE.MathUtils.clamp(t, 0, 1) };
}
