import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";

export type Kind = "cow" | "goat" | "hen" | "duck";
const KINDS: Kind[] = ["cow", "goat", "hen", "duck"];
export type BeastModels = Record<Kind, THREE.Object3D>;

export async function loadBeasts(): Promise<BeastModels> {
  const loader = new GLTFLoader();
  const base = `${import.meta.env.BASE_URL}models/animals/`;
  const models = {} as BeastModels;
  const load = async (kind: Kind) => {
    models[kind] = (await loader.loadAsync(`${base}${kind}.glb`)).scene;
  };
  await Promise.all(KINDS.map(load));
  return models;
}

/** Short hair of cows and goats: fine streaks, and patches of a second colour. */
const HAIR = /* glsl */ `
  float streak = cNoise(vCoat * vec3(90.0, 26.0, 26.0) / uSize);
  float patches = smoothstep(0.52, 0.58, cNoise(vCoat * 3.1 / uSize + uSeed) * 0.75 + cNoise(vCoat * 9.0 / uSize + uSeed) * 0.25);
  diffuseColor.rgb *= mix(uFirst, uSecond, patches) * (0.80 + 0.36 * streak);`;

/** Rows of feathers like the tiles of a roof, on the body only. */
const FEATHERS = /* glsl */ `
  float round = atan(abs(vCoat.x), vCoat.y - uSize * 0.4) * 5.2;
  float row = vCoat.z / (uSize * 0.062);
  vec2 cell = vec2(fract(round + 0.5 * mod(floor(row), 2.0)) - 0.5, fract(row));
  float tip = smoothstep(0.30, 0.62, length(vec2(cell.x, (cell.y - 0.7) * 0.8)));
  // seen from far away the rows would flicker
  tip *= smoothstep(0.5, 0.15, fwidth(vCoat.z) / (uSize * 0.062));
  float mottled = cNoise(vCoat * 7.0 / uSize + uSeed) * 0.7 + cNoise(vCoat * 34.0 / uSize + uSeed) * 0.3;
  vec3 coat = mix(uFirst, uSecond, smoothstep(0.42, 0.68, mottled));
  // comb, beak and legs have strong colours of their own
  float plain = smoothstep(0.62, 0.8, 1.0 - min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b)) / max(diffuseColor.r, 1e-3));
  diffuseColor.rgb *= mix(coat * mix(1.06, 0.72, tip), vec3(1.0), plain);`;

export interface Coat {
  first: string;
  second?: string;
}

/** One animal: a body with bones for neck, head, tail and legs. It looks towards +Z. */
export class Beast {
  readonly root = new THREE.Group();
  private readonly mesh: THREE.SkinnedMesh;
  private readonly bones = new Map<string, THREE.Object3D>();

  /** size = how large it is compared with the model. */
  constructor(models: BeastModels, kind: Kind, coat: Coat, size = 1) {
    const model = clone(models[kind]);
    model.scale.setScalar(size);
    this.root.add(model);
    let mesh: THREE.SkinnedMesh | undefined;
    model.traverse((o) => {
      if ((o as THREE.SkinnedMesh).isSkinnedMesh) mesh = o as THREE.SkinnedMesh;
      else this.bones.set(o.name, o);
    });
    if (!mesh) throw new Error(`${kind} has no body`);
    this.mesh = mesh;
    mesh.geometry.computeBoundingSphere();
    // room for a neck that bends down
    const ball = mesh.geometry.boundingSphere!;
    mesh.boundingSphere = new THREE.Sphere(ball.center.clone(), ball.radius * 1.35);
    mesh.material = dress(kind, coat);
    mesh.receiveShadow = true;
  }

  set shadow(on: boolean) {
    this.mesh.castShadow = on;
  }

  /** Bends a joint, in radians. */
  bend(bone: "neck" | "head" | "tail" | "tip" | "left" | "right", x: number, y = 0, z = 0): void {
    this.bones.get(bone)?.rotation.set(x, y, z);
  }
}

function dress(kind: Kind, { first, second = first }: Coat): THREE.Material {
  const bird = kind === "hen" || kind === "duck";
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 });
  const seed = Math.random() * 40;
  material.customProgramCacheKey = () => `beast|${bird}`;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      uFirst: { value: new THREE.Color(first) },
      uSecond: { value: new THREE.Color(second) },
      uSeed: { value: seed },
      uSize: { value: { cow: 1, goat: 0.45, hen: 0.36, duck: 0.36 }[kind] },
    });
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vCoat;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvCoat = position;");
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        /* glsl */ `#include <common>
        varying vec3 vCoat;
        uniform vec3 uFirst, uSecond;
        uniform float uSeed, uSize;
        float cHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
        float cNoise(vec3 p) {
          vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(mix(cHash(i), cHash(i + vec3(1, 0, 0)), f.x), mix(cHash(i + vec3(0, 1, 0)), cHash(i + vec3(1, 1, 0)), f.x), f.y),
            mix(mix(cHash(i + vec3(0, 0, 1)), cHash(i + vec3(1, 0, 1)), f.x), mix(cHash(i + vec3(0, 1, 1)), cHash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
        }`,
      )
      .replace("#include <color_fragment>", `#include <color_fragment>\n${bird ? FEATHERS : HAIR}`);
  };
  return material;
}
