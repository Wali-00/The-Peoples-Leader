import * as THREE from "three";
import type { Air } from "../Mood";
import { DEPTH, DITHER, type Press, depthUniforms, lookInto, pass, target, vec2 } from "./pass";

/** So far into the air the light is looked for, in metres. */
const FAR_AIR = 75;

/**
 * Distance and what comes through the mist, in one number: the whole part is the distance
 * in sixteenths of a metre, the rest how much of the thing behind it is seen.
 */
export const PACKED = /* glsl */ `
  float packAir(float z, float through) { return floor(min(z, 500.0) * 16.0) + clamp(through, 0.0, 1.0) * 0.98; }
  float airFar(float a) { return floor(a) / 16.0; }
  float airThrough(float a) { return fract(a) / 0.98; }`;

/**
 * Light in the air. The way from the eye to the surface is walked in steps; at each one
 * the shadow picture of the sun tells if its light gets there, and the grid of the lamps
 * how much of theirs does. What arrives is scattered by dust and mist into the eye. Banks of
 * mist lie low over fields and water, not on roads and under roofs, and drift with the wind.
 */
const AIR = /* glsl */ `
  precision highp sampler3D;
  precision highp sampler2DShadow;
  varying vec2 vUv;
  ${DEPTH}
  ${DITHER}
  ${PACKED}
  uniform sampler2DShadow tSun;
  uniform mat4 uToSun, uToWorld;
  uniform vec3 uSunWay, uShafts;
  uniform sampler3D uLampAmount;
  uniform vec3 uLampMin, uLampSize;
  uniform float uLamps;
  uniform sampler2D tGround;
  uniform vec4 uGround;     // where the picture of the ground begins, and 1 / its size
  uniform vec3 uMist;       // colour of the mist in the light of the sky
  uniform vec2 uMistShape;  // how thick it is, and how high
  uniform vec2 uDrift;
  float mistAt(vec3 p) {
    vec2 q = p.xz - uDrift * 0.35;
    float bank = sin(q.x * 0.11 + 1.7 * sin(q.y * 0.067)) * sin(q.y * 0.093 + p.y * 0.35 + 1.5 * sin(q.x * 0.049 + 1.0));
    float wisp = sin(q.x * 0.47 + q.y * 0.23 + 2.2 * bank) * sin(q.y * 0.41 - q.x * 0.17 + p.y * 1.1);
    float thick = smoothstep(-0.45, 0.9, bank + 0.3 * wisp);
    vec3 land = texture2D(tGround, (p.xz - uGround.xy) * uGround.zw).rgb;
    return uMistShape.x * thick * exp(-max(p.y, 0.0) / uMistShape.y) * (1.0 - 0.75 * land.r) * (1.0 - min(1.0, land.b * 1.6));
  }
  void main() {
    float z = away(vUv);
    vec3 eye = uToWorld[3].xyz;
    vec3 ray = mat3(uToWorld) * vec3((vUv * 2.0 - 1.0) * uLens, -1.0);
    float slant = length(ray);
    ray /= slant;
    float end = min(z * slant, ${FAR_AIR.toFixed(1)});
    // dust throws most of the light onwards: shafts are seen best against the sun
    float c = dot(ray, uSunWay);
    float onwards = 0.06 + 0.94 * 0.0625 / pow(max(1.5625 - 1.5 * c, 0.02), 1.5);
    float turn = dither(gl_FragCoord.xy);
    float sun = 0.0, before = 0.0, through = 1.0, seen = 0.0;
    vec3 lamps = vec3(0.0);
    for (int i = 0; i < STEPS; i++) {
      float to = end * pow(float(i + 1) / float(STEPS), 1.6);
      float part = to - before;
      vec3 p = eye + ray * (before + part * turn);
      before = to;
      float mist = uMistShape.x > 0.0 ? mistAt(p) : 0.0;
      // dust lies low, too
      float thick = part * (exp(-max(p.y, 0.0) * 0.11) + mist * 22.0) * through;
      vec4 s = uToSun * vec4(p, 1.0);
      s.xyz /= s.w;
      vec3 inside = step(vec3(0.0), s.xyz) * step(s.xyz, vec3(1.0));
      sun += thick * mix(1.0, texture(tSun, vec3(s.xy, s.z - 0.0006)), inside.x * inside.y * inside.z);
      if (uLamps > 0.0) {
        vec3 g = (p - uLampMin) / uLampSize;
        vec3 known = step(vec3(0.0), g) * step(g, vec3(1.0));
        lamps += part * (1.0 + mist * 30.0) * through * min(texture(uLampAmount, g).rgb, vec3(3.0)) * known.x * known.y * known.z;
      }
      float passes = exp(-mist * part);
      seen += through * (1.0 - passes);
      through *= passes;
    }
    gl_FragColor = vec4(uShafts * sun * onwards + lamps * uLamps + uMist * seen, packAir(z, through));
  }`;

/** Smooths the light in the air along one line, but not over the edge of a thing. */
const SPREAD = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D tAir;
  uniform vec2 uStep;
  ${PACKED}
  void main() {
    vec4 here = texture2D(tAir, vUv);
    float z = airFar(here.a), through = airThrough(here.a);
    vec3 sum = here.rgb;
    float all = 1.0;
    for (int i = -3; i <= 3; i++) {
      if (i == 0) continue;
      vec4 s = texture2D(tAir, vUv + uStep * float(i));
      float w = exp(-float(i * i) * 0.12) * max(0.0, 1.0 - abs(airFar(s.a) - z) / (0.2 + z * 0.08));
      sum += s.rgb * w;
      through += airThrough(s.a) * w;
      all += w;
    }
    gl_FragColor = vec4(sum / all, packAir(z, through / all));
  }`;

/** Sunbeams, the glow round lamps and mist, drawn small. */
export class AirLight {
  // every point is read for itself, never between two of them
  private readonly pictures = [0, 1].map(() =>
    target({ type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }),
  );
  private readonly air = pass(AIR, {
    ...depthUniforms(), tSun: null, uToSun: null, uToWorld: null, uSunWay: null, uShafts: null,
    uLampAmount: null, uLampMin: new THREE.Vector3(), uLampSize: new THREE.Vector3(1, 1, 1), uLamps: 0,
    tGround: null, uGround: new THREE.Vector4(), uMist: new THREE.Color(), uMistShape: vec2(), uDrift: vec2(),
  });
  private readonly spread = pass(SPREAD, { tAir: null, uStep: vec2() });

  get picture(): THREE.WebGLRenderTarget {
    return this.pictures[0];
  }

  setSize(x: number, y: number): void {
    for (const t of this.pictures) t.setSize(x, y);
  }

  draw(press: Press, renderer: THREE.WebGLRenderer, scene: THREE.WebGLRenderTarget, camera: THREE.PerspectiveCamera, air: Air, steps: number): void {
    const { shadow } = air.sun;
    if (this.air.defines.STEPS !== steps) {
      this.air.defines.STEPS = steps;
      this.air.needsUpdate = true;
    }
    lookInto(this.air, scene, camera);
    const { uniforms } = this.air;
    uniforms.tSun.value = shadow.map?.depthTexture ?? null;
    uniforms.uToSun.value = shadow.matrix;
    uniforms.uToWorld.value = camera.matrixWorld;
    uniforms.uSunWay.value = air.way;
    uniforms.uShafts.value = air.shafts;
    uniforms.uLamps.value = air.lamps?.strength ?? 0;
    if (air.lamps)
      for (const name of ["uLampAmount", "uLampMin", "uLampSize"])
        uniforms[name].value = air.lamps.grid[name].value;
    const { mist } = air;
    uniforms.uMistShape.value.set(mist?.thick ?? 0, mist?.high ?? 1);
    if (mist) {
      uniforms.uMist.value = mist.colour;
      uniforms.tGround.value = mist.ground;
      uniforms.uGround.value = mist.sheet;
      uniforms.uDrift.value = mist.drift;
    }
    const [a, b] = this.pictures;
    press.draw(renderer, this.air, a);
    const soft = this.spread.uniforms;
    soft.tAir.value = a.texture;
    soft.uStep.value.set(1 / a.width, 0);
    press.draw(renderer, this.spread, b);
    soft.tAir.value = b.texture;
    soft.uStep.value.set(0, 1 / a.height);
    press.draw(renderer, this.spread, a);
  }

  dispose(): void {
    for (const one of [...this.pictures, this.air, this.spread]) one.dispose();
  }
}
