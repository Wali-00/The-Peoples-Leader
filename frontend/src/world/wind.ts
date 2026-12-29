import * as THREE from "three";

type Shader = Parameters<THREE.Material["onBeforeCompile"]>[0];

/** Gusts run over the land this quickly on a quiet day, in metres per second. */
const PACE = 3.4;
/** Where the wind blows to on average, as an angle on the ground, and how far it turns from that. */
const MIDDLE = 0.38;
const TURNS = 0.4;

/**
 * The wind of the whole place: one field for grass, crops, leaves, cloth, petals and mist, so
 * that a gust which bends the rice reaches the trees behind it a moment later.
 */
export const wind = {
  uTime: { value: 0 },
  /** How hard it blows: 1 = a quiet day, about 4 = a storm. */
  uForce: { value: 1 },
  /** How far the gusts have run since the start, in metres. */
  uDrift: { value: new THREE.Vector2() },
  /** Where it blows to. */
  uWay: { value: new THREE.Vector2(1, 0) },
};

/** Lets the wind go on by some seconds. */
export function blow(dt: number): void {
  const { uTime, uDrift, uWay } = wind;
  uTime.value += dt;
  const t = uTime.value;
  const a = MIDDLE + TURNS * (0.7 * Math.sin(t * 0.021) + 0.3 * Math.sin(t * 0.063));
  uWay.value.set(Math.cos(a), Math.sin(a));
  uDrift.value.addScaledVector(uWay.value, dt * PACE);
}

/**
 * vec2 windAt(vec2 p): push of the wind at a point of the ground, x and z. About 1 long in
 * a usual gust, 0.3 between two of them. The same sums as in windAt below.
 */
export const WIND = /* glsl */ `
  uniform float uTime, uForce;
  uniform vec2 uDrift, uWay;
  vec2 windAt(vec2 p) {
    vec2 q = p - uDrift;
    float front = sin(q.x * 0.13 + 1.9 * sin(q.y * 0.071)) * sin(q.y * 0.11 + 1.7 * sin(q.x * 0.053 + 1.3));
    float small = sin(q.x * 0.61 + q.y * 0.37 + 2.0 * front) * sin(q.y * 0.53 - q.x * 0.29);
    float gust = 0.34 + 0.66 * smoothstep(-0.15, 0.75, front) + 0.18 * small;
    float side = 0.32 * small + 0.14 * sin(q.y * 0.19 + q.x * 0.07);
    return (uWay * gust + vec2(-uWay.y, uWay.x) * side) * uForce;
  }`;

/** The same for things that are moved without the graphics card, such as cloth and petals. */
export function windAt(x: number, z: number, to: THREE.Vector2): THREE.Vector2 {
  const { uDrift, uWay, uForce } = wind;
  const [qx, qz] = [x - uDrift.value.x, z - uDrift.value.y];
  const front = Math.sin(qx * 0.13 + 1.9 * Math.sin(qz * 0.071)) * Math.sin(qz * 0.11 + 1.7 * Math.sin(qx * 0.053 + 1.3));
  const small = Math.sin(qx * 0.61 + qz * 0.37 + 2 * front) * Math.sin(qz * 0.53 - qx * 0.29);
  const gust = 0.34 + 0.66 * THREE.MathUtils.smoothstep(front, -0.15, 0.75) + 0.18 * small;
  const side = 0.32 * small + 0.14 * Math.sin(qz * 0.19 + qx * 0.07);
  const { x: wx, y: wz } = uWay.value;
  return to.set(wx * gust - wz * side, wz * gust + wx * side).multiplyScalar(uForce.value);
}

/** Gives a program the wind; its text has to contain WIND. */
export function feelWind(shader: Shader): void {
  Object.assign(shader.uniforms, wind);
}

/** Leaves hang still this near to the trunk, and swing fully this far from it, in metres. */
const TRUNK = { still: 0.4, free: 3.6 };

/** Moves a point of a crown: the whole branch bends with the gust, and every leaf trembles for itself. */
const SWAY = (strength: number) => /* glsl */ `
  vec4 swayed, mvPosition = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    mvPosition = instanceMatrix * mvPosition;
    vec3 swayRoot = instanceMatrix[3].xyz;
  #else
    vec3 swayRoot = vec3(0.0);
  #endif
  {
    vec3 at = (modelMatrix * mvPosition).xyz;
    vec3 trunk = (modelMatrix * vec4(swayRoot, 1.0)).xyz;
    float out1 = smoothstep(${TRUNK.still.toFixed(1)}, ${TRUNK.free.toFixed(1)}, length(at.xz - trunk.xz));
    vec2 push = windAt(at.xz);
    float strong = length(push);
    vec3 own = at * vec3(2.3, 3.1, 2.7);
    vec3 tremble = vec3(sin(own.x + own.y + uTime * 4.3), sin(own.z - own.y + uTime * 5.1), sin(own.z + own.x - uTime * 4.7));
    float amount = ${strength.toFixed(3)} * out1;
    at.xz += push * amount * (0.75 + 0.25 * sin(uTime * 1.3 + trunk.x + trunk.z));
    at.y -= strong * amount * 0.22;
    at += tremble * amount * 0.22 * strong;
    swayed = vec4(at, 1.0);
    mvPosition = viewMatrix * swayed;
  }
  gl_Position = projectionMatrix * mvPosition;`;

function sway(shader: Shader, strength: number): void {
  feelWind(shader);
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", `#include <common>\n${WIND}`)
    .replace("#include <project_vertex>", SWAY(strength))
    // shadows are looked up where the leaf is now
    .replace("#include <worldpos_vertex>", "vec4 worldPosition = swayed;");
}

/**
 * The leaves of a tree move in the wind. strength = metres that the tip of a branch gives way
 * in a usual gust. The material keeps everything else that it does.
 */
export function swaying<M extends THREE.Material>(material: M, strength: number): M {
  const before = material.onBeforeCompile;
  const key = material.customProgramCacheKey.call(material);
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    sway(shader, strength);
  };
  material.customProgramCacheKey = () => `sway${strength}|${key}`;
  return material;
}

/** Its shadow moves with it. Only for leaves that are cut out of a picture. */
export function swayingShadow(map: THREE.Texture, alphaTest: number, strength: number): THREE.MeshDepthMaterial {
  const material = new THREE.MeshDepthMaterial({ map, alphaTest, side: THREE.DoubleSide });
  material.onBeforeCompile = (shader) => sway(shader, strength);
  material.customProgramCacheKey = () => `sway${strength}`;
  return material;
}
