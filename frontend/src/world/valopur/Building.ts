import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import type { CollisionWorld } from "../../engine/Collision";
import { AirRoom, type AirGrid, OPEN } from "../rooms/RoomAir";
import { isColour, wear } from "../pbr";
import { SHINE } from "../../engine/post/Reflections";
import { getsWet } from "../wet";
import { BULB_IN, DARK_IN, DAY, NIGHT_OUT } from "../nightTones";
import { ROOM_HEAD } from "../salon/RoomLight.glsl";
import type { Floor } from "./Ground";
import { type RestPlace, bench, moved } from "../RestPlace";
import type { Rect } from "./plan";
import type { Site } from "./places";

/** What Blender wrote down about a building; everything is measured from its middle. */
interface BuildingData extends AirGrid {
  /** Brightness of a fully white point in the light picture. */
  scale: number;
  /** Low and high corners of walls and furniture. */
  solids: [number, number, number, number, number, number][];
  /** x, z, radius, height. */
  posts: [number, number, number, number][];
  /** x0, z0, x1, z1, height, distance of the step; stairs also have the height at the other end and their direction. */
  floors: [number, number, number, number, number, number, number?, ("x" | "z")?][];
  /** Low and high corner, then how bright the room is. */
  rooms: [number, number, number, number, number, number, number][];
  fans: [number, number, number][];
  /** Where one can sit: x, height, z, the way he looks, half the length, 1 = something is behind his back. */
  seats: [number, number, number, number, number, 0 | 1][];
  /** Where one can lie: x, height, z, turn (0 = the head is in the north), half the width, half the length. */
  beds: [number, number, number, number, number, number][];
}

/** What a part of a house is made of; its colour is in the picture of the same name. */
interface Surface {
  /** There is a picture of its bumps. */
  bumps: boolean;
  /** Painted by hand: everywhere as rough as this, without a picture of its own for that. */
  plain?: number;
  /** How much its bare metal shines like metal. */
  metal?: number;
}

/** The looks of all buildings. */
const LOOKS: Record<string, Surface> = {
  plaster: { bumps: true },
  concrete: { bumps: true },
  brick: { bumps: true },
  wood: { bumps: true },
  plank: { bumps: true },
  // most roofs are painted
  tin: { bumps: false, metal: 0.4 },
  mosaic: { bumps: false },
  tile: { bumps: true },
  bamboo: { bumps: false },
  straw: { bumps: true },
  bera: { bumps: true },
  art: { bumps: false, plain: 0.7 },
};

/** Rooms are this much brighter than worked out: eyes get used to them. */
const GAIN = 1.6;
/** A building has at most so many rooms. */
const ROOMS = 5;
/** So many people throw a soft shade on the floor. */
const BODIES = 4;
/** The glass of a lamp by day, at night, and when it is off. */
const LAMP_ON = new THREE.Color(4.4, 4.7, 4.9);
const BULB_ON = new THREE.Color(5.2, 3.9, 2.4);
const LAMP_OFF = new THREE.Color("#0c0f16");
/** From the open air into a room the light changes over this distance. */
const FADE = 0.45;

const HEAD = /* glsl */ `${ROOM_HEAD}
uniform vec4 uRooms[${ROOMS}];  // the floor of every room: x0, z0, x1, z1
uniform vec2 uRoomY;            // lowest and highest point of the rooms`;

/** Metres between two corners of the same lamp, at most. */
const LAMP = 1.3;

const LIGHT = /* glsl */ `
float inside = 0.0;
#ifdef USE_LIGHTMAP
  vec3 at = (vec4(-vViewPosition, 0.0) * viewMatrix).xyz + cameraPosition;
  vec3 bumpN = inverseTransformDirection(geometryNormal, viewMatrix);
  vec3 flatN = inverseTransformDirection(nonPerturbedNormal, viewMatrix);
  for (int i = 0; i < ${ROOMS}; i++) {
    vec4 r = uRooms[i];
    vec2 deep = min(at.xz - r.xy, r.zw - at.xz);
    inside = max(inside, smoothstep(-0.12, 0.05, min(deep.x, deep.y)));
  }
  inside *= step(uRoomY.x, at.y) * step(at.y, uRoomY.y);
  vec3 baked = texture2D(lightMap, vLightMapUv).rgb * lightMapIntensity;
  // small bumps look towards the light or away from it
  baked *= clamp(1.0 + (bumpN.y - flatN.y) * 1.1, 0.5, 1.5);
  baked *= peopleShade(at, flatN) * mix(uToneOut, uToneIn * ${GAIN.toFixed(1)}, inside);
  irradiance = baked;
  #ifdef USE_ENVMAP
    radiance += getIBLRadiance(geometryViewDir, geometryNormal, material.roughness)
      * clamp(dot(baked, vec3(0.3, 0.59, 0.11)) / uOpen, 0.0, 1.1);
  #endif
#else
  #include <lights_fragment_maps>
#endif`;

/** Everybody under a roof shades the floor below him; one list for all buildings. */
const bodies = Array.from({ length: BODIES }, () => new THREE.Vector4());

/** The pictures that all buildings share. */
export class BuildingKit {
  private readonly pictures: Record<string, THREE.Texture>;

  private constructor(pictures: Record<string, THREE.Texture>) {
    this.pictures = pictures;
  }

  static async load(anisotropy: number): Promise<BuildingKit> {
    const loader = new THREE.TextureLoader();
    const names = Object.entries(LOOKS).flatMap(([n, { bumps, plain }]) =>
      [n, ...(bumps ? [`${n}_n`] : []), ...(plain ? [] : [`${n}_m`])],
    );
    const pictures: Record<string, THREE.Texture> = {};
    await Promise.all(
      names.map(async (n) => {
        const t = await loader.loadAsync(
          `${import.meta.env.BASE_URL}textures/valopur/${n}.webp`,
        );
        t.flipY = false;
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.anisotropy = anisotropy;
        if (isColour(n)) t.colorSpace = THREE.SRGBColorSpace;
        pictures[n] = t;
      }),
    );
    return new BuildingKit(pictures);
  }

  material(name: string): THREE.MeshStandardMaterial {
    if (name in LOOKS) {
      const { bumps, plain, metal } = LOOKS[name];
      const material = new THREE.MeshStandardMaterial({
        map: this.pictures[name],
        normalMap: bumps ? this.pictures[`${name}_n`] : null,
        normalScale: new THREE.Vector2(0.7, 0.7),
        vertexColors: true,
      });
      if (plain) material.roughness = plain;
      else wear(material, this.pictures[`${name}_m`], metal);
      return material;
    }
    const [roughness, metalness] =
      name === "metal" ? [0.38, 0.7] : name === "gloss" ? [0.3, 0] : [0.85, 0];
    return new THREE.MeshStandardMaterial({
      roughness,
      metalness,
      vertexColors: true,
    });
  }

  dispose(): void {
    for (const t of Object.values(this.pictures)) t.dispose();
  }
}

/** The files of one building; the same house can stand in the village many times. */
export interface BuildingModel {
  scene: THREE.Object3D;
  light: THREE.Texture;
  data: BuildingData;
}

export async function loadBuilding(name: string): Promise<BuildingModel> {
  const base = `${import.meta.env.BASE_URL}models/places/${name}`;
  const [gltf, light, data] = await Promise.all([
    new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`${base}.glb`),
    new THREE.TextureLoader().loadAsync(`${base}_light.webp`),
    fetch(`${base}.json`).then((r) => r.json() as Promise<BuildingData>),
  ]);
  light.colorSpace = THREE.SRGBColorSpace;
  light.flipY = false;
  light.channel = 1;
  return { scene: gltf.scene, light, data };
}

/** Three blades, for all ceiling fans. */
const BLADES = (() => {
  const g = new THREE.BufferGeometry();
  const at: number[] = [];
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3;
    const p = (r: number, side: number, y: number) =>
      at.push(
        Math.cos(a) * r - Math.sin(a) * side,
        y,
        Math.sin(a) * r + Math.cos(a) * side,
      );
    p(0.08, -0.045, 0.012);
    p(0.08, 0.045, -0.012);
    p(0.6, -0.07, 0.014);
    p(0.6, -0.07, 0.014);
    p(0.08, 0.045, -0.012);
    p(0.6, 0.06, -0.014);
  }
  g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  return g;
})();

/**
 * A building one can walk into: mosque, temple, school, a farmer's house...
 * Its light was worked out in Blender like that of the salon, so inside it is
 * as dark and as colourful as such a room really is.
 */
export class Building extends AirRoom {
  readonly root = new THREE.Group();
  readonly data: BuildingData;
  readonly sides: number[];
  /** The ground it stands on. */
  readonly rect: Rect;
  /** Rooms in the village: x0, z0, x1, z1. */
  private readonly rooms: Rect[];
  private readonly fans: THREE.Mesh[] = [];
  /** Bulbs and tubes, and whether they hang in a room. */
  readonly bulbs: { at: THREE.Vector3; indoors: boolean }[] = [];
  private readonly glass = new THREE.MeshBasicMaterial({ color: LAMP_ON });
  private readonly blade: THREE.MeshBasicMaterial;
  private readonly turns: number;
  private readonly spot = new THREE.Vector3();

  /** turns = quarter turns to the left, seen from above. */
  constructor(
    kit: BuildingKit,
    model: BuildingModel,
    x: number,
    z: number,
    turns = 0,
    tint: Site["tint"] = {},
  ) {
    super();
    this.data = model.data;
    this.blade = new THREE.MeshBasicMaterial({
      color: this.bladeColor(),
      side: THREE.DoubleSide,
    });
    this.turns = turns;
    this.root.position.set(x, 0, z);
    this.root.rotation.y = (turns * Math.PI) / 2;
    // light that comes from +x in the village comes from here in the model
    this.sides = [
      [0, 1, 2, 3, 4, 5],
      [4, 5, 2, 3, 1, 0],
      [1, 0, 2, 3, 5, 4],
      [5, 4, 2, 3, 0, 1],
    ][turns];
    this.rooms = this.data.rooms.map((r) =>
      this.turned(r[0], r[2], r[3], r[5]),
    );
    const floors = this.data.floors.map((f) => this.turned(f[0], f[1], f[2], f[3]));
    this.rect = floors.reduce(
      (a, b): Rect => [
        Math.min(a[0], b[0]),
        Math.min(a[1], b[1]),
        Math.max(a[2], b[2]),
        Math.max(a[3], b[3]),
      ],
    );
    this.build(kit, model, tint);
  }

  /** A rectangle of the model, where it lies in the village. */
  private turned(x0: number, z0: number, x1: number, z1: number): Rect {
    const [a, b] = [this.point(x0, z0), this.point(x1, z1)];
    return [
      Math.min(a[0], b[0]),
      Math.min(a[1], b[1]),
      Math.max(a[0], b[0]),
      Math.max(a[1], b[1]),
    ];
  }

  /** A point of the model, where it is in the village. */
  point(x: number, z: number): [x: number, z: number] {
    const { position } = this.root;
    const [c, s] = [
      [1, 0],
      [0, 1],
      [-1, 0],
      [0, -1],
    ][this.turns];
    return [position.x + x * c + z * s, position.z - x * s + z * c];
  }

  private build(
    kit: BuildingKit,
    { scene, light }: BuildingModel,
    tint: NonNullable<Site["tint"]>,
  ): void {
    const { data } = this;
    const rooms = Array.from({ length: ROOMS }, (_, i) =>
      new THREE.Vector4(...(this.rooms[i] ?? [1e4, 1e4, 1e4, 1e4])),
    );
    const heights = new THREE.Vector2(
      Math.min(...data.rooms.map((r) => r[1])),
      Math.max(...data.rooms.map((r) => r[4])),
    );
    const model = scene.clone();
    model.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      const name = mesh.name.split(/[._]/)[0];
      if (name === "lamp") {
        mesh.material = this.glass;
        return;
      }
      const material = kit.material(name);
      if (name === "tin" || name === "plaster") material.color.set(tint[name] ?? "#fff");
      material.lightMap = light;
      material.lightMapIntensity = data.scale;
      material.shadowSide = THREE.DoubleSide;
      const smooth = name === "mosaic" || name === "tile";
      material.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, {
          uOpen: { value: OPEN },
          uBodies: { value: bodies },
          uRooms: { value: rooms },
          uRoomY: { value: heights },
          uToneOut: this.tone.out,
          uToneIn: this.tone.in,
        });
        shader.fragmentShader = shader.fragmentShader
          .replace("#include <common>", HEAD)
          .replace("#include <lights_fragment_maps>", LIGHT);
        if (name === "tin" || name === "straw") getsWet(shader);
        if (smooth)
          shader.fragmentShader = shader.fragmentShader.replace(
            "#include <dithering_fragment>",
            `#include <dithering_fragment>\n${SHINE("0.4 * inside * step(0.9, flatN.y)")}`,
          );
      };
      material.customProgramCacheKey = () => `building|${smooth}|${name === "tin" || name === "straw"}`;
      mesh.material = material;
      mesh.castShadow = mesh.receiveShadow = true;
    });
    this.root.add(model);
    for (const [x, y, z] of data.fans) {
      const fan = new THREE.Mesh(BLADES, this.blade);
      fan.position.set(x, y, z);
      this.fans.push(fan);
      this.root.add(fan);
    }
    this.root.updateMatrixWorld(true);
    model.traverse((o) => {
      if ((o as THREE.Mesh).material === this.glass) this.findBulbs(o as THREE.Mesh);
    });
  }

  /** All lamps of a house are one mesh; corners close to each other belong to one lamp. */
  private findBulbs(mesh: THREE.Mesh): void {
    const { position } = mesh.geometry.attributes;
    const lamps: THREE.Box3[] = [];
    const p = new THREE.Vector3();
    for (let i = 0; i < position.count; i++) {
      p.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
      const box = lamps.find((b) => b.distanceToPoint(p) < LAMP);
      if (box) box.expandByPoint(p);
      else lamps.push(new THREE.Box3(p.clone(), p.clone()));
    }
    for (const box of lamps) {
      const at = box.getCenter(new THREE.Vector3());
      this.bulbs.push({ at, indoors: this.inRoom(at).deep > 0.5 });
    }
  }

  /** awake = its lamps burn at night. */
  setNight(on: boolean, awake: boolean): void {
    this.tone.out.value.copy(on ? NIGHT_OUT : DAY);
    this.tone.in.value.copy(on ? (awake ? BULB_IN : DARK_IN) : DAY);
    this.glass.color.copy(!on ? LAMP_ON : awake ? BULB_ON : LAMP_OFF);
    this.blade.color.copy(this.bladeColor()).multiply(this.tone.in.value);
  }

  private bladeColor(): THREE.Color {
    const { rooms } = this.data;
    const dim = rooms.length ? rooms[0][6] : 1;
    return new THREE.Color("#cfc7b0").multiplyScalar(dim * 0.35);
  }

  /** Floors and stairs, for the feet. */
  floors(): Floor[] {
    return this.data.floors.map(([x0, z0, x1, z1, y, run, to, axis]) => {
      const rect = this.turned(x0, z0, x1, z1);
      if (to === undefined) return { rect, y, run };
      // which end of the stairs is the low one after turning the house?
      const a = this.point(x0, z0);
      const b = axis === "x" ? this.point(x1, z0) : this.point(x0, z1);
      const along = Math.abs(a[0] - b[0]) > Math.abs(a[1] - b[1]) ? 0 : 1;
      const flip = a[along] > b[along];
      return {
        rect,
        y: flip ? to : y,
        to: flip ? y : to,
        axis: along === 0 ? ("x" as const) : ("z" as const),
        run,
      };
    });
  }

  addWalls(world: CollisionWorld): void {
    for (const [x0, y0, z0, x1, y1, z1] of this.data.solids) {
      const [a, b, c, d] = this.turned(x0, z0, x1, z1);
      world.addBox(
        new THREE.Box3(new THREE.Vector3(a, y0, b), new THREE.Vector3(c, y1, d)),
      );
    }
    for (const [x, z, radius, height] of this.data.posts)
      world.addPost(...this.point(x, z), radius, height);
  }

  /** Benches, chairs and beds of this house, as they stand in the village. */
  places(): RestPlace[] {
    const { seats, beds } = this.data;
    const inside: RestPlace[] = [
      ...seats.map(([x, y, z, turn, half, back]) =>
        bench(x, y, z, turn, half, back === 1),
      ),
      ...beds.map(
        ([x, y, z, turn, wide, long]): RestPlace => ({
          kind: "bed",
          at: new THREE.Vector3(x, y, z),
          turn,
          wide,
          long,
        }),
      ),
    ];
    this.root.updateMatrixWorld(true);
    return inside.map((place) => moved(place, this.root.matrixWorld));
  }

  /** 0 outside, 1 well inside a room; and how bright that room is. */
  private inRoom(at: THREE.Vector3): { deep: number; bright: number } {
    let deep = 0;
    let bright = 1;
    this.rooms.forEach(([x0, z0, x1, z1], i) => {
      const room = this.data.rooms[i];
      if (at.y < room[1] || at.y > room[4]) return;
      const d = Math.min(at.x - x0, x1 - at.x, at.z - z0, z1 - at.z);
      const k = THREE.MathUtils.smoothstep(d, -FADE, FADE);
      if (k <= deep) return;
      deep = k;
      bright = room[6];
    });
    return { deep, bright };
  }

  exposure(eye: THREE.Vector3): number {
    const { deep, bright } = this.inRoom(eye);
    const need = THREE.MathUtils.clamp(1.25 / (bright * GAIN), 1, 2.9);
    return 1 + deep * (need - 1);
  }

  shelter(p: THREE.Vector3): number {
    const { x, y, z } = this.data;
    const d = Math.min(
      p.x - x[0],
      x[x.length - 1] - p.x,
      -p.z - y[0],
      y[y.length - 1] + p.z,
    );
    const over = p.y - z[z.length - 1];
    return (
      THREE.MathUtils.smoothstep(d, -0.6, 0.3) *
      (1 - THREE.MathUtils.smoothstep(over, 1, 1.8))
    );
  }

  gain(at: THREE.Vector3, person: boolean): number {
    // skin and cloth are darker than the walls; people must stay easy to see
    return 1 + this.inRoom(at).deep * (GAIN * (person ? 1.4 : 1) - 1);
  }

  deep(at: THREE.Vector3): number {
    return this.inRoom(at).deep;
  }

  clearShades(): void {
    for (const b of bodies) b.z = 0;
  }

  shade(at: THREE.Vector3, _p: THREE.Vector3, size: number): void {
    // upstairs the soft shade would fall on the wrong floor
    if (at.y > 2.6) return;
    bodies.find((b) => b.z === 0)?.set(at.x, at.z, size, 0);
  }

  update(dt: number, camera: THREE.Camera): void {
    if (!this.fans.length) return;
    const near = camera.position.distanceTo(this.spot.copy(this.root.position)) < 34;
    for (const fan of this.fans) {
      fan.visible = near;
      if (near) fan.rotation.y -= dt * 10;
    }
  }
}
