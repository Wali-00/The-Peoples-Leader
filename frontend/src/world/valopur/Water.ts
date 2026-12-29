import * as THREE from "three";
import { Reflector } from "three/addons/objects/Reflector.js";
import { LANDSCAPE, LIVING } from "../layers";
import { SHEET, WATER, insideBanks, landHeight } from "./plan";

const STEP = 1;
/** The mirror picture is made only for eyes this near to the water. */
const NEAR = 95;
/** People and animals are mirrored when the water is this near. */
const LIFE = 42;
/** River water beyond the painted land. */
const FAR_OUT = 170;

/**
 * Pond, canal and river: one surface at one height, so one mirror picture serves all.
 * It mirrors sky, trees and houses, and lets the bed shine through near the banks.
 */
export class Water {
  readonly mesh: Reflector;
  private readonly time = { value: 0 };
  /** 1 while the mirror picture is fresh. */
  private readonly mirrored = { value: 0 };
  /** 1 under the moon. */
  private readonly night = { value: 0 };
  /** Rings where somebody swims: x, z, age in seconds, strength. */
  private readonly rings = Array.from(
    { length: 8 },
    () => new THREE.Vector4(0, 0, 99, 0),
  );
  private next = 0;
  /** The flood hides this water: no mirror picture is needed. */
  hidden = false;
  /** Width of the mirror picture; 0 = only the sky is mirrored. */
  private picture = 512;
  private readonly points: [number, number][] = [];

  constructor(sun: THREE.Vector3, fog: THREE.Fog) {
    this.mesh = new Reflector(this.surface(), {
      textureWidth: this.picture,
      textureHeight: Math.round(this.picture * 0.56),
      clipBias: 0.004,
      multisample: 0,
      shader: {
        name: "Water",
        uniforms: {
          color: { value: null },
          tDiffuse: { value: null },
          textureMatrix: { value: null },
        },
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
      },
    });
    const material = this.mesh.material as THREE.ShaderMaterial;
    Object.assign(material.uniforms, {
      uTime: this.time,
      uMirror: this.mirrored,
      uSun: { value: sun },
      uRings: { value: this.rings },
      uNight: this.night,
      fogColor: { value: fog.color },
      fogNear: { value: fog.near },
      fogFar: { value: fog.far },
    });
    material.transparent = true;
    material.depthWrite = false;
    this.mesh.rotation.x = -Math.PI / 2; // the mirror of three.js looks along +Z
    this.mesh.position.y = WATER;
    this.mesh.renderOrder = 1;
    const render = this.mesh.onBeforeRender;
    this.mesh.onBeforeRender = (...args) => {
      const [, , camera] = args;
      const near = this.picture > 0 && !this.hidden && this.close(camera.position, NEAR);
      this.mirrored.value = near ? 1 : 0;
      if (!near) return;
      const { layers } = this.mesh.getReflectionCamera(camera);
      layers.set(LANDSCAPE);
      if (this.close(camera.position, LIFE)) layers.enable(LIVING);
      render.apply(this.mesh, args);
    };
  }

  setNight(on: boolean, fog: THREE.Fog): void {
    this.night.value = on ? 1 : 0;
    const { fogNear, fogFar } = (this.mesh.material as THREE.ShaderMaterial).uniforms;
    fogNear.value = fog.near;
    fogFar.value = fog.far;
  }

  setPicture(size: number): void {
    this.picture = size;
    if (size > 0) this.mesh.getRenderTarget().setSize(size, Math.round(size * 0.56));
  }

  private close(eye: THREE.Vector3, reach: number): boolean {
    return this.points.some(([x, z]) => Math.hypot(x - eye.x, z - eye.z) < reach);
  }

  /** Flat squares wherever there is water; depth = metres of water below. */
  private surface(): THREE.BufferGeometry {
    const position: number[] = [];
    const depth: number[] = [];
    const corner = (x: number, z: number) => {
      position.push(x, -z, 0);
      depth.push(WATER - landHeight(x, z));
    };
    const cells = (rect: readonly number[], step: number) => {
      for (let x = rect[0]; x < rect[2]; x += step)
        for (let z = rect[1]; z < rect[3]; z += step) {
          const wet = [0, 1].some((i) =>
            [0, 1].some((k) => landHeight(x + i * step, z + k * step) < WATER),
          );
          if (!wet) continue;
          corner(x, z);
          corner(x, z + step);
          corner(x + step, z);
          corner(x + step, z);
          corner(x, z + step);
          corner(x + step, z + step);
          if (x % 12 === 0 && z % 12 === 0) this.points.push([x, z]);
        }
    };
    cells([26, SHEET[1], SHEET[2], 74], STEP);
    cells([26, SHEET[1] - FAR_OUT, 120, SHEET[1]], 4);
    cells([SHEET[2], -60, SHEET[2] + FAR_OUT, 40], 4);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
    g.setAttribute("depth", new THREE.Float32BufferAttribute(depth, 1));
    return g;
  }

  /** Metres of water at a point, 0 on land. */
  depth(x: number, z: number): number {
    if (insideBanks(x, z) < 0) return 0;
    return Math.max(0, WATER - landHeight(x, z));
  }

  /** Somebody moves here: a ring runs outwards. */
  ring(x: number, z: number, strength: number): void {
    this.rings[this.next].set(x, z, 0, strength);
    this.next = (this.next + 1) % this.rings.length;
  }

  update(dt: number): void {
    this.time.value += dt;
    for (const ring of this.rings) ring.z += dt;
  }

  dispose(): void {
    this.mesh.dispose();
    this.mesh.geometry.dispose();
  }
}

const VERTEX = /* glsl */ `
  uniform mat4 textureMatrix;
  attribute float depth;
  varying vec4 vMirror;
  varying vec3 vAt;
  varying float vDepth;
  void main() {
    vMirror = textureMatrix * vec4(position, 1.0);
    vAt = (modelMatrix * vec4(position, 1.0)).xyz;
    vDepth = depth;
    gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0);
  }`;

const FRAGMENT = /* glsl */ `
  uniform sampler2D tDiffuse;
  uniform float uTime, uMirror, uNight, fogNear, fogFar;
  uniform vec3 uSun, fogColor;
  uniform vec4 uRings[8];
  varying vec4 vMirror;
  varying vec3 vAt;
  varying float vDepth;
  vec2 hash(vec2 p) { p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))); return fract(sin(p) * 43758.5453) * 2.0 - 1.0; }
  // slope of soft noise
  vec2 slope(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
  }
  void main() {
    if (vDepth < 0.0) discard;
    vec3 eye = cameraPosition - vAt;
    float away = length(eye);
    eye /= away;
    vec2 p = vAt.xz;
    // the pond is still, the river flows
    float river = 1.0 - step(p.x, 68.0) * step(20.0, p.y);
    vec2 flow = river * vec2(0.22, 0.34) * uTime;
    vec2 n = slope(p * 0.9 + flow + uTime * 0.10) * 0.5 + slope(p * 2.7 - flow * 0.6 - uTime * 0.21) * 0.32 + slope(p * 7.3 + uTime * 0.5) * 0.16;
    n *= mix(0.030, 0.062, river) * (1.0 - 0.75 * smoothstep(10.0, 90.0, away));
    for (int i = 0; i < 8; i++) {
      vec4 r = uRings[i];
      if (r.z > 2.6) continue;
      vec2 d = p - r.xy;
      float l = length(d) + 0.001;
      float front = l - r.z * 0.95 - 0.12;
      n += d / l * sin(front * 16.0) * exp(-front * front * 18.0) * exp(-r.z * 1.5) * r.w * 0.34;
    }
    vec3 normal = normalize(vec3(-n.x, 1.0, -n.y));
    float facing = clamp(dot(normal, eye), 0.0, 1.0);
    float fresnel = 0.035 + 0.965 * pow(1.0 - facing, 5.0);
    vec3 r = reflect(-eye, normal);
    vec3 sky = mix(vec3(0.60, 0.74, 0.86), vec3(0.22, 0.42, 0.74), smoothstep(0.02, 0.6, r.y));
    sky = mix(sky, mix(vec3(0.040, 0.062, 0.115), vec3(0.012, 0.022, 0.060), smoothstep(0.02, 0.6, r.y)), uNight);
    vec2 uv = vMirror.xy / vMirror.w + normal.xz * vec2(1.3, 2.2) * min(1.0, 6.0 / away + 0.35);
    // small waves draw the mirror picture out, up and down, more so at a flat angle
    float rough = (0.0035 + 0.011 * river) * (1.0 + 2.0 * (1.0 - facing));
    vec3 mirror = vec3(0.0);
    for (int i = -2; i <= 2; i++)
      mirror += texture2D(tDiffuse, clamp(uv + vec2(0.0, rough * float(i)), 0.002, 0.998)).rgb * (i == 0 ? 0.32 : abs(i) == 1 ? 0.22 : 0.12);
    vec3 seen = mix(sky, mirror, uMirror * (1.0 - smoothstep(${(NEAR * 0.6).toFixed(1)}, ${NEAR.toFixed(1)}, away) * 0.6));
    vec3 green = mix(vec3(0.075, 0.095, 0.035), vec3(0.030, 0.052, 0.026), smoothstep(0.2, 2.0, vDepth));
    vec3 brown = mix(vec3(0.165, 0.150, 0.092), vec3(0.085, 0.092, 0.066), smoothstep(0.3, 2.6, vDepth));
    vec3 body = mix(green, brown, river) * mix(vec3(1.35), vec3(0.060, 0.075, 0.110), uNight);
    float glitter = pow(max(dot(r, uSun), 0.0), 420.0) * 9.0;
    vec3 color = mix(body, seen, fresnel) + mix(vec3(1.0, 0.93, 0.8), vec3(0.10, 0.115, 0.13), uNight) * glitter;
    float clear = smoothstep(0.0, 0.85, vDepth);
    float alpha = max(mix(0.30, 0.97, clear), fresnel) * smoothstep(0.0, 0.05, vDepth);
    color = mix(color, fogColor, smoothstep(fogNear, fogFar, away));
    gl_FragColor = vec4(color, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;
