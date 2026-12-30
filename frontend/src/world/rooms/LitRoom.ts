import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { Reflector } from "three/addons/objects/Reflector.js";
import type { CollisionWorld } from "../../engine/Collision";
import { GRIME, ROOM_HEAD, ROOM_LIGHT } from "../salon/RoomLight.glsl";
import { SHINE } from "../../engine/post/Reflections";
import { REFLECTED } from "../layers";
import { DAY, NIGHT_OUT, TUBE_IN } from "../nightTones";
import { AirRoom, type AirGrid, OPEN } from "./RoomAir";

/** What Blender worked out for the air of a room, e.g. public/models/places/salon.json. */
export interface AirData extends AirGrid {
  /** Brightness of a fully white point in the light picture. */
  scale: number;
  /** Low and high corners of the mirrors: z near the street, z far, bottom, top. */
  mirrors: [number, number, number, number][];
}

/** From nothing to all of it between these two distances. */
type Fade = [from: number, to: number];

/** What is special about one shop. Everything is measured from the middle of its front wall. */
export interface RoomSpec {
  /** Name of the files in public/models/places. */
  file: string;
  /** Corners of the room, seen from inside. */
  low: THREE.Vector3;
  high: THREE.Vector3;
  /** Middle of the tube light, and the way from there to its end. */
  tube: THREE.Vector3;
  tubeHalf: THREE.Vector3;
  /** The doorway in the front wall: from x to x, height. */
  door: THREE.Vector3;
  /** The room is this much brighter than worked out: eyes get used to it. */
  gain: number;
  /** Where the roof ends: to the sides, and towards the street. */
  roof: { x: Fade; z: Fade };
  /** Where the eye gets used to the dark, and how much brighter it then sees. */
  dim: { x: Fade; z: Fade; more: number };
  /** Parts that no sunbeam reaches; they need no shadow. */
  indoors: RegExp;
  /** The mirrors hang at this x and look along +X. */
  mirrorX: number;
  mirrorSize: [width: number, height: number];
  /** The mirrors work for eyes between these corners. */
  mirrorSeen: { x: number; z: Fade };
}

const TUBE_COLOR = new THREE.Color(5, 5.4, 5.6);
/** So many people throw a soft shade on floor and furniture. */
const BODIES = 4;

/**
 * A shop that one can walk into. Its light was worked out in Blender: a picture for
 * everything that never moves, and points in the air for those who walk about.
 * It looks along +Z and is never turned.
 */
export abstract class LitRoom extends AirRoom {
  readonly root = new THREE.Group();
  readonly spec: RoomSpec;
  readonly data: AirData;
  /** People in it: x, z, size (0 = nobody). */
  readonly bodies = Array.from({ length: BODIES }, () => new THREE.Vector4());
  /** Things that turn in the wind of the shop. */
  readonly fans: THREE.Mesh[] = [];
  /** 1 = the camera stands outside but looks into the room, e.g. during a visit. */
  attention = 0;
  private readonly mirror: Reflector;
  /** What its parts are made of, by name. */
  private readonly stuffs = new Map<string, THREE.MeshStandardMaterial>();
  /** Dull glass that hangs there while nobody is near enough to see himself. */
  private glass: THREE.Mesh | null = null;
  private readonly spot = new THREE.Vector3();

  static async fetch(
    file: string,
  ): Promise<[THREE.Object3D, THREE.Texture, AirData]> {
    const base = `${import.meta.env.BASE_URL}models/places/${file}`;
    const [gltf, light, data] = await Promise.all([
      new GLTFLoader()
        .setMeshoptDecoder(MeshoptDecoder)
        .loadAsync(`${base}.glb`),
      new THREE.TextureLoader().loadAsync(`${base}_light.webp`),
      fetch(`${base}.json`).then((r) => r.json() as Promise<AirData>),
    ]);
    return [gltf.scene, light, data];
  }

  protected constructor(
    spec: RoomSpec,
    [model, light, data]: [THREE.Object3D, THREE.Texture, AirData],
    twin?: LitRoom,
  ) {
    super();
    this.spec = spec;
    this.data = data;
    light.colorSpace = THREE.SRGBColorSpace;
    light.flipY = false;
    light.channel = 1;
    this.root.add(model);
    const meshes: THREE.Mesh[] = [];
    model.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh);
    });
    for (const mesh of meshes) this.dress(mesh, light, twin);
    this.mirror = this.hangMirrors();
    LitRoom.reflect(this.root);
  }

  /** For a part that needs something of its own. */
  protected special(_name: string, _material: THREE.MeshStandardMaterial): void {}

  /**
   * Gives one part its light and its shadow.
   * twin = a shop of the same kind, whose pictures it takes where it has none itself.
   */
  private dress(mesh: THREE.Mesh, light: THREE.Texture, twin?: LitRoom): void {
    const { spec } = this;
    const name = mesh.name.replace(`${spec.file}_`, "");
    const material = mesh.material as THREE.MeshStandardMaterial;
    const like = twin?.stuffs.get(name);
    if (like && !material.map) {
      material.map = like.map;
      material.normalMap = like.normalMap;
      material.normalScale.copy(like.normalScale);
    }
    this.stuffs.set(name, material);
    mesh.receiveShadow = true;
    mesh.castShadow = !spec.indoors.test(name);
    material.shadowSide = THREE.DoubleSide;
    if (name === "mirror") {
      mesh.visible = false; // a real mirror hangs there when somebody is near
      mesh.material = new THREE.MeshStandardMaterial({
        color: "#5d6b66",
        roughness: 0.3,
      });
      this.glass = mesh;
      return;
    }
    if (name === "lamp") {
      mesh.material = new THREE.MeshBasicMaterial({
        color: new THREE.Color(5.2, 5.6, 5.8),
      });
      mesh.castShadow = false;
      return;
    }
    if (name.startsWith("fan")) {
      this.fans.push(mesh);
      // it turns, so it cannot share the light picture of the things that stand still
      const own = material.clone();
      own.lightMap = null;
      mesh.material = own;
      mesh.castShadow = false;
      return;
    }
    if (name === "glass") {
      material.transparent = true;
      material.depthWrite = false;
      mesh.castShadow = false;
      mesh.renderOrder = 4;
    }
    for (const map of [material.map, material.normalMap])
      if (map) map.anisotropy = 8;
    this.special(name, material);
    material.lightMap = light;
    material.lightMapIntensity = this.data.scale;
    const plain = name === "paint" || name === "gloss";
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, {
        uOpen: { value: OPEN },
        uRoomAt: { value: this.root.position },
        uRoomLow: { value: spec.low },
        uRoomHigh: { value: spec.high },
        uTube: { value: spec.tube },
        uTubeHalf: { value: spec.tubeHalf },
        uTubeColor: { value: TUBE_COLOR },
        uDoor: { value: spec.door },
        uIndoorGain: { value: spec.gain },
        uBodies: { value: this.bodies },
        uToneOut: this.tone.out,
        uToneIn: this.tone.in,
      });
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", ROOM_HEAD)
        .replace("#include <lights_fragment_maps>", ROOM_LIGHT);
      if (plain)
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <color_fragment>",
          GRIME,
        );
      if (name === "floor")
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <dithering_fragment>",
          `#include <dithering_fragment>\n${SHINE("0.42 * inside * step(0.9, flatN.y)")}`,
        );
    };
    material.customProgramCacheKey = () => (plain ? "room|grime" : name === "floor" ? "room|floor" : "room");
  }

  /** All mirrors of a shop hang in one plane, so one reflection serves them. */
  private hangMirrors(): Reflector {
    const shape = this.data.mirrors.map(([near, far, low, high]) => {
      const s = new THREE.Shape();
      s.moveTo(near, low);
      s.lineTo(far, low);
      s.lineTo(far, high);
      s.lineTo(near, high);
      return s;
    });
    const [textureWidth, textureHeight] = this.spec.mirrorSize;
    const mirror = new Reflector(new THREE.ShapeGeometry(shape), {
      textureWidth,
      textureHeight,
      clipBias: 0.002,
      shader: MIRROR,
    });
    mirror.position.set(this.spec.mirrorX, 0, 0);
    mirror.rotation.y = Math.PI / 2; // looks along +X; its x runs into the room
    this.root.add(mirror);
    return mirror;
  }

  /** The mirrors show only the things marked here; the rest saves work. */
  static reflect(object: THREE.Object3D): void {
    object.traverse((o) => o.layers.enable(REFLECTED));
  }

  /** 0 in the street, 1 under the roof of the shop. p is measured from the shop. */
  shelter(p: THREE.Vector3): number {
    const { x, z } = this.spec.roof;
    // whoever is behind the shop is out of doors again
    const last = this.data.y[this.data.y.length - 1];
    return (
      (1 - THREE.MathUtils.smoothstep(Math.abs(p.x), ...x)) *
      (1 - THREE.MathUtils.smoothstep(p.z, ...z)) *
      (1 - THREE.MathUtils.smoothstep(-p.z, last + 1.1, last + 1.6))
    );
  }

  gain(_at: THREE.Vector3, person: boolean, p: THREE.Vector3): number {
    // skin and cloth are darker than the walls; people must stay easy to see
    return 1 + this.deep(_at, p) * (this.spec.gain * (person ? 1.5 : 1) - 1);
  }

  deep(_at: THREE.Vector3, p: THREE.Vector3): number {
    return 1 - THREE.MathUtils.smoothstep(p.z, -0.6, 0.4);
  }

  /** At night it is dark outside, and the tube light goes on shining inside. */
  setNight(on: boolean): void {
    this.tone.out.value.copy(on ? NIGHT_OUT : DAY);
    this.tone.in.value.copy(on ? TUBE_IN : DAY);
  }

  clearShades(): void {
    for (const b of this.bodies) b.z = 0;
  }

  shade(_at: THREE.Vector3, p: THREE.Vector3, size: number): void {
    this.bodies.find((b) => b.z === 0)?.set(p.x, p.z, size, 0);
  }

  /** Eyes get used to the dark room: how bright the picture must be from here. */
  exposure(eye: THREE.Vector3): number {
    const p = this.root.worldToLocal(this.spot.copy(eye));
    const { x, z, more } = this.spec.dim;
    const side = 1 - THREE.MathUtils.smoothstep(Math.abs(p.x), ...x);
    // not behind the back wall, where the market and the school lie
    const deep =
      (1 - THREE.MathUtils.smoothstep(p.z, ...z)) *
      THREE.MathUtils.smoothstep(p.z, -8, -6.2);
    return 1 + Math.max(side * deep, this.attention) * more;
  }

  update(dt: number, camera: THREE.Camera): void {
    const eye = this.root.worldToLocal(this.spot.copy(camera.position));
    const { x, z } = this.spec.mirrorSeen;
    const near = eye.z > z[0] && eye.z < z[1] && Math.abs(eye.x) < x;
    this.mirror.visible = near;
    this.mirror.getReflectionCamera(camera).layers.set(REFLECTED);
    if (this.glass) this.glass.visible = !near;
    for (const fan of this.fans) fan.rotation.y -= dt * 11;
  }

  /** Walls and heavy things stop people. */
  abstract addWalls(world: CollisionWorld): void;

  /** Adds a solid box, measured from the shop. */
  solid(world: CollisionWorld) {
    const { x, y, z } = this.root.position;
    return (
      x0: number,
      x1: number,
      z0: number,
      z1: number,
      top = 3,
      bottom = 0,
    ) =>
      world.addBox(
        new THREE.Box3(
          new THREE.Vector3(x + x0, bottom > 0 ? y + bottom : 0, z + z0),
          new THREE.Vector3(x + x1, y + top, z + z1),
        ),
      );
  }

  dispose(): void {
    this.mirror.dispose();
    this.root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.geometry.dispose();
      for (const m of [mesh.material].flat()) m.dispose();
    });
  }
}

/** Old glass: a little green, with dull spots near the edge. */
const MIRROR = {
  name: "OldMirror",
  uniforms: {
    color: { value: null },
    tDiffuse: { value: null },
    textureMatrix: { value: null },
  },
  vertexShader: /* glsl */ `
    uniform mat4 textureMatrix;
    varying vec4 vUv;
    varying vec2 vAt;
    void main() {
      vUv = textureMatrix * vec4(position, 1.0);
      vAt = position.xy;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    varying vec4 vUv;
    varying vec2 vAt;
    float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float noise(vec2 p) {
      vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
    }
    void main() {
      vec3 seen = texture2DProj(tDiffuse, vUv).rgb * vec3(0.78, 0.82, 0.78);
      float dirt = smoothstep(0.45, 1.0, noise(vAt * 5.0) * 0.6 + noise(vAt * 13.0) * 0.4);
      gl_FragColor = vec4(mix(seen, vec3(0.10, 0.105, 0.09), dirt * 0.25 + 0.02), 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};
