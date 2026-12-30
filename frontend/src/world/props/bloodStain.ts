import * as THREE from "three";
import type { Character } from "../../entities/Character";

/** The stain on somebody's clothes: all pieces he wears share these numbers. */
export interface StainLook {
  /** The wound, in the space of the bone it belongs to; w = how far the blood has come, in the same units. */
  at: { value: THREE.Vector4 };
  /** Down, as the bone saw it when he was hit: there the blood runs. */
  down: { value: THREE.Vector3 };
  /** So many times farther it runs down than to the sides. */
  runs: { value: number };
  /** So many times less far it goes up. */
  rises: { value: number };
}

/** Pieces of clothes that can already show blood; their numbers change with every wound. */
const known = new WeakMap<THREE.Material, { look: StainLook; toBone: { value: THREE.Matrix4 } }>();

/** Skin and clothes near this bone show the blood of this wound from now on. */
export function stained(who: Character, bone: string, look: StainLook): void {
  who.root.traverse((o) => {
    const mesh = o as THREE.SkinnedMesh;
    if (!mesh.isSkinnedMesh || Array.isArray(mesh.material)) return;
    if (!(mesh.material instanceof THREE.MeshStandardMaterial)) return;
    const { bones, boneInverses } = mesh.skeleton;
    const i = bones.findIndex((b) => b === who.pose.bone(bone));
    if (i < 0) return;
    const toBone = boneInverses[i].clone().multiply(mesh.bindMatrix);
    const old = known.get(mesh.material);
    if (old) {
      // the shader keeps the boxes of the first wound, only their contents change
      for (const name of ["at", "down", "runs", "rises"] as const) old.look[name].value = look[name].value;
      old.toBone.value.copy(toBone);
      mesh.material.needsUpdate = true;
      return;
    }
    const own = { look: boxes(look), toBone: { value: toBone } };
    known.set(mesh.material, own);
    soak(mesh.material, own);
  });
}

function boxes({ at, down, runs, rises }: StainLook): StainLook {
  return { at: { ...at }, down: { ...down }, runs: { ...runs }, rises: { ...rises } };
}

function soak(material: THREE.MeshStandardMaterial, own: { look: StainLook; toBone: { value: THREE.Matrix4 } }): void {
  const before = material.onBeforeCompile;
  const key = material.customProgramCacheKey.call(material);
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    Object.assign(shader.uniforms, {
      uWound: own.look.at,
      uRuns: own.look.runs,
      uRises: own.look.rises,
      uDown: own.look.down,
      uToBone: own.toBone,
    });
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nuniform mat4 uToBone;\nvarying vec3 vToWound;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvToWound = (uToBone * vec4(position, 1.0)).xyz;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${HEAD}`)
      .replace("#include <color_fragment>", `#include <color_fragment>\n${SOAKED}`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.34, wet);");
  };
  material.customProgramCacheKey = () => `blood|${key}`;
  material.needsUpdate = true;
}

const HEAD = /* glsl */ `
  uniform vec4 uWound;
  uniform vec3 uDown;
  uniform float uRuns;
  uniform float uRises;
  varying vec3 vToWound;
  float wetHash(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }
  float wetNoise(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(wetHash(i), wetHash(i + vec3(1, 0, 0)), f.x), mix(wetHash(i + vec3(0, 1, 0)), wetHash(i + vec3(1, 1, 0)), f.x), f.y),
      mix(mix(wetHash(i + vec3(0, 0, 1)), wetHash(i + vec3(1, 0, 1)), f.x), mix(wetHash(i + vec3(0, 1, 1)), wetHash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }`;

/** Dark in the middle, thin at the edge; cloth soaks it up unevenly. */
const SOAKED = /* glsl */ `
  float wet = 0.0;
  if (uWound.w > 0.0) {
    vec3 off = (vToWound - uWound.xyz) / uWound.w;
    float along = dot(off, uDown);
    vec3 beside = off - uDown * along;
    // it runs down in separate streaks
    float streak = wetNoise(beside * 7.0 + 3.7) * 0.75 + wetNoise(beside * 15.0) * 0.25;
    float reach = along > 0.0 ? along / (1.0 + uRuns * streak * streak * 1.7) : along * uRises;
    float far = length(vec2(length(beside), reach));
    far += (wetNoise(off * 4.0) - 0.5) * 0.5 + (wetNoise(off * 11.0) - 0.5) * 0.22;
    wet = 1.0 - smoothstep(0.74, 0.98, far);
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.17, 0.008, 0.008), vec3(0.075, 0.002, 0.003), smoothstep(0.9, 0.3, far)), wet * 0.95);
  }`;
