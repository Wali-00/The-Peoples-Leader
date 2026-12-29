import * as THREE from "three";
import { type Point, SHEET, course, current, insidePond, landHeight } from "./plan";

/** The water that has come over the banks is drawn here, in metres. */
const AREA = [17.5, SHEET[1] - 36, SHEET[2] + 14, 34] as const;
const STEP = 1.5;
/** Where the flood does not reach, its surface runs on below the flat land. */
const REST = -0.12;
/** So many rings can run over the water at once. */
const RINGS = 12;

const ease = (a: number, b: number, v: number) => THREE.MathUtils.smoothstep((v - a) / (b - a), 0, 1);

/** How much of the flood arrives here: 1 at the river, 0 at the road to the school and in the bazaar. */
function share(x: number, z: number): number {
  return ease(18.5, 39.5, x) * (1 - ease(-52, -28, z));
}

/** What the water between the houses mostly does: it runs beside the river. */
const ALONG = [0.29, 0.957] as const;
/** There it runs at most this hard; in the middle of the river it is 1. */
const LANES = 0.55;

/** Where the flood runs, as long as it is strong there (0..1): along the river, and winding between the houses. */
export function stream(x: number, z: number): Point {
  const [rx, rz] = current(x, z);
  const { way } = course(x, z);
  const winds = 0.75 * Math.sin(x * 0.16 + z * 0.07) + 0.5 * Math.sin(z * 0.19 - x * 0.05);
  const strong = LANES * share(x, z) * (0.72 + 0.28 * Math.sin(x * 0.11 - z * 0.13)) * (1 - Math.hypot(rx, rz));
  const [c, s] = [Math.cos(winds) * strong, Math.sin(winds) * strong];
  return [rx + way[0] * c - way[1] * s, rz + way[0] * s + way[1] * c];
}

/** Small waves run over the deep water: the same numbers are in the shader. */
function wave(x: number, z: number, t: number): number {
  return 0.055 * Math.sin(x * 0.5 + z * 0.35 + t * 1.3) + 0.035 * Math.sin(z * 0.8 - x * 0.9 + t * 2.1);
}

/**
 * The river in the night of the storm: it has left its banks and stands between the houses.
 * The land is flat, so the surface sinks a little towards the edge and makes a shore there.
 */
export class Flood {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  /** Height of the water where it is highest, in metres above the land. */
  private readonly high = { value: 0.2 };
  private readonly time = { value: 0 };
  private readonly rings = Array.from({ length: RINGS }, () => new THREE.Vector4(0, 0, 99, 0));
  private next = 0;

  /** air = the colour of the haze; flash = how bright the lightning is; lamp = a lantern near the water, w = its strength. */
  constructor(fog: THREE.Fog, flash: { value: number }, lamp: { value: THREE.Vector4 }) {
    const material = new THREE.ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      transparent: true,
      uniforms: {
        uTime: this.time,
        uLevel: this.high,
        uRings: { value: this.rings },
        uFlash: flash,
        uLamp: lamp,
        uHaze: { value: fog.color },
        uFar: { value: 120 },
      },
    });
    this.mesh = new THREE.Mesh(surface(), material);
    this.mesh.renderOrder = 0.5; // it hides the quiet water below it
    this.mesh.visible = false;
  }

  get on(): boolean {
    return this.mesh.visible;
  }

  set on(on: boolean) {
    this.mesh.visible = on;
  }

  get level(): number {
    return this.high.value;
  }

  set level(metres: number) {
    this.high.value = metres;
  }

  /** Height of the surface at this point, without its waves. */
  at(x: number, z: number): number {
    return REST + (this.high.value - REST) * share(x, z);
  }

  /** The same with the waves, for a boat. */
  heaves(x: number, z: number): number {
    const y = this.at(x, z);
    return y + wave(x, z, this.time.value) * ease(0.1, 1.2, y - landHeight(x, z));
  }

  /** Somebody or a boat moves here: a ring runs outwards. */
  ring(x: number, z: number, strength: number): void {
    this.rings[this.next].set(x, z, 0, strength);
    this.next = (this.next + 1) % RINGS;
  }

  update(dt: number, see: number): void {
    this.time.value += dt;
    this.mesh.material.uniforms.uFar.value = see;
    for (const ring of this.rings) ring.z += dt;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

/** Flat squares wherever the flood can come; at each corner the height of the land and the current. */
function surface(): THREE.BufferGeometry {
  const [x0, z0, x1, z1] = AREA;
  const columns = Math.round((x1 - x0) / STEP) + 1;
  const rows = Math.round((z1 - z0) / STEP) + 1;
  const position: number[] = [];
  const land: number[] = [];
  const part: number[] = [];
  const flow: number[] = [];
  const wet: boolean[] = [];
  for (let k = 0; k < rows; k++)
    for (let i = 0; i < columns; i++) {
      const [x, z] = [x0 + i * STEP, z0 + k * STEP];
      const height = landHeight(x, z);
      const reached = share(x, z);
      position.push(x, 0, z);
      land.push(height);
      part.push(reached);
      flow.push(...current(x, z));
      wet.push((reached > 0.01 || height < REST) && insidePond(x, z) < -2);
    }
  const index: number[] = [];
  for (let k = 0; k < rows - 1; k++)
    for (let i = 0; i < columns - 1; i++) {
      const a = k * columns + i;
      const corners = [a, a + columns, a + 1, a + columns + 1];
      if (!corners.some((c) => wet[c])) continue;
      const [p, q, r, s] = corners;
      index.push(p, q, r, r, q, s);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute("land", new THREE.Float32BufferAttribute(land, 1));
  g.setAttribute("part", new THREE.Float32BufferAttribute(part, 1));
  g.setAttribute("flow", new THREE.Float32BufferAttribute(flow, 2));
  g.setIndex(index);
  return g;
}

const VERTEX = /* glsl */ `
  uniform float uTime, uLevel;
  attribute float land, part;
  attribute vec2 flow;
  varying vec3 vAt;
  varying float vDepth, vLane;
  varying vec2 vFlow;
  void main() {
    vAt = position;
    vAt.y = mix(${REST.toFixed(2)}, uLevel, part);
    vDepth = vAt.y - land;
    float t = uTime;
    float wave = 0.055 * sin(vAt.x * 0.5 + vAt.z * 0.35 + t * 1.3) + 0.035 * sin(vAt.z * 0.8 - vAt.x * 0.9 + t * 2.1);
    vAt.y += wave * smoothstep(0.1, 1.2, vDepth);
    vFlow = flow;
    vLane = ${LANES} * part * (1.0 - length(flow));
    gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0);
  }`;

const FRAGMENT = /* glsl */ `
  uniform float uTime, uFlash, uFar;
  uniform vec3 uHaze;
  uniform vec4 uRings[${RINGS}], uLamp;
  varying vec3 vAt;
  varying float vDepth, vLane;
  varying vec2 vFlow;
  const vec2 LANE = vec2(${ALONG});
  float hash1(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  vec2 hash(vec2 p) { p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))); return fract(sin(p) * 43758.5453) * 2.0 - 1.0; }
  vec2 slope(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
  }
  float soft(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash1(i), hash1(i + vec2(1, 0)), f.x), mix(hash1(i + vec2(0, 1)), hash1(i + vec2(1, 1)), f.x), f.y);
  }
  vec2 ruffled(vec2 p) {
    return slope(p * 0.8 + uTime * vec2(0.24, 0.17)) * 0.5 + slope(p * 2.3 - uTime * vec2(0.4, 0.3)) * 0.36 + slope(p * 6.1 + uTime * 0.9) * 0.2;
  }
  // foam lies in long streaks along the current
  float streaks(vec2 p, vec2 way) {
    vec2 q = vec2(dot(p, way) * 0.22, dot(p, vec2(-way.y, way.x)) * 1.5);
    return smoothstep(0.60, 0.86, soft(q) * 0.65 + soft(q * 3.1 + 7.0) * 0.35);
  }
  // each drop makes a small ring
  vec2 drops(vec2 p, float size, float seed) {
    vec2 cell = floor(p / size);
    float own = hash1(cell + seed);
    float t = fract(uTime * 1.5 + own);
    vec2 middle = 0.5 + 0.28 * hash(cell + seed + floor(uTime * 1.5 + own));
    vec2 d = (fract(p / size) - middle) * size;
    float l = length(d) + 1e-4;
    float front = l - t * size * 0.42;
    return d / l * sin(front * 70.0) * exp(-front * front * 900.0) * (1.0 - t);
  }
  void main() {
    if (vDepth < 0.004) discard;
    vec3 eye = cameraPosition - vAt;
    float away = length(eye);
    eye /= away;
    vec2 p = vAt.xz;
    float strong = length(vFlow) + vLane;
    // the picture moves with the current; two of them, so that none is ever torn apart
    vec2 drift = (vFlow + LANE * vLane) * 1.7;
    float a = fract(uTime * 0.25), b = fract(uTime * 0.25 + 0.5);
    float turn = abs(a * 2.0 - 1.0);
    vec2 pa = p - drift * (a - 0.5) * 4.0, pb = p - drift * (b - 0.5) * 4.0 + 13.7;
    vec2 n = mix(ruffled(pa), ruffled(pb), turn) * (0.17 + 0.09 * strong);
    float near = 1.0 - smoothstep(6.0, 22.0, away);
    if (near > 0.0) n += (drops(p, 0.37, 1.0) + drops(p + 0.19, 0.29, 5.0) + drops(p + 0.4, 0.45, 9.0)) * 0.22 * near;
    n *= 1.0 - 0.7 * smoothstep(15.0, 90.0, away);
    for (int i = 0; i < ${RINGS}; i++) {
      vec4 r = uRings[i];
      if (r.z > 2.6) continue;
      vec2 d = p - r.xy;
      float l = length(d) + 0.001;
      float front = l - r.z * 0.95 - 0.12;
      n += d / l * sin(front * 14.0) * exp(-front * front * 14.0) * exp(-r.z * 1.4) * r.w * 0.36;
    }
    vec3 normal = normalize(vec3(-n.x, 1.0, -n.y));
    float facing = clamp(dot(normal, eye), 0.0, 1.0);
    float fresnel = 0.04 + 0.96 * pow(1.0 - facing, 4.0);
    vec3 r = reflect(-eye, normal);
    vec3 sky = mix(uHaze * 1.25, uHaze * 0.6 + vec3(0.006, 0.008, 0.012), smoothstep(0.0, 0.5, r.y));
    vec3 mud = mix(vec3(0.036, 0.032, 0.024), vec3(0.017, 0.018, 0.017), smoothstep(0.2, 2.2, vDepth));
    vec3 body = mud * (0.75 + uFlash * 3.0) * max(0.25, 1.0 + dot(n, vec2(0.75, 0.55)) * 4.0);
    float foam = length(vFlow) * mix(streaks(pa, normalize(vFlow + 1e-4)), streaks(pb, normalize(vFlow + 1e-4)), turn);
    if (vLane > 0.02) {
      // round houses and trees it winds
      vec2 winds = vec2(sin(p.y * 0.31 + p.x * 0.1), sin(p.x * 0.27)) * 0.9;
      foam += vLane * 1.3 * mix(streaks(pa + winds, LANE), streaks(pb + winds, LANE), turn);
    }
    foam = max(foam * 0.42, (1.0 - smoothstep(0.0, 0.09, vDepth)) * 0.25 * soft(p * 5.0 + uTime * 0.4));
    body = mix(body, vec3(0.075, 0.083, 0.096) * (1.0 + uFlash * 3.0), foam);
    vec3 color = mix(body, sky, fresnel * (1.0 - foam * 0.5));
    // the lantern lights the water round it and draws a long glow on the waves
    vec3 to = uLamp.xyz - vAt;
    float far = length(to);
    to /= far;
    float reach = uLamp.w / (1.0 + far * far * 0.12);
    vec3 warm = vec3(1.0, 0.56, 0.22);
    color += (mud + foam * 0.1) * warm * reach * max(0.0, dot(normal, to)) * 11.0;
    color += warm * uLamp.w / (1.0 + far * 0.22) * pow(max(dot(r, to), 0.0), 90.0) * 1.6;
    color = mix(color, uHaze, smoothstep(uFar * 0.2, uFar, away));
    float clear = smoothstep(0.0, 0.45, vDepth);
    float alpha = max(mix(0.45, 0.985, clear), fresnel) * smoothstep(0.004, 0.05, vDepth);
    gl_FragColor = vec4(color, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;
