import * as THREE from "three";
import { PLAIN, blendGrades, type Air, type Grade, type Mood } from "./Mood";

/** What happens to the picture after it has been drawn. */
export interface Effects {
  /** Soft shade in corners and under things. */
  shade: boolean;
  /** Bright lamps, glass and water shine a little into their surroundings. */
  glow: boolean;
  /** Steps of the light on its way through the air; 0 = clear air. */
  air: number;
}

/** The shine is made of pictures that are each half as large as the one before. */
const LEVELS = 6;
/** So far into the air the shafts of light are looked for, in metres. */
const FAR_AIR = 75;

const VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 1.0, 1.0);
  }`;

/** From the depth picture back to a point in front of the camera. */
const DEPTH = /* glsl */ `
  uniform sampler2D tDepth;
  uniform vec2 uRange;   // near and far end of the camera
  uniform vec2 uLens;    // half the width and height of the picture, one metre away
  float away(vec2 uv) {
    float d = texture2D(tDepth, uv).r;
    return uRange.x * uRange.y / (uRange.y - (uRange.y - uRange.x) * d);
  }
  vec3 pointAt(vec2 uv) {
    float z = away(uv);
    return vec3((uv * 2.0 - 1.0) * uLens * z, -z);
  }`;

/**
 * Shade between things: around every point some others are looked up. Those that rise
 * in front of its surface hide a part of the sky from it.
 */
const SHADE = /* glsl */ `
  varying vec2 vUv;
  uniform vec2 uTexel;
  ${DEPTH}
  const float RADIUS = 0.75;
  void main() {
    vec3 p = pointAt(vUv);
    float fade = 1.0 - smoothstep(28.0, 60.0, -p.z);
    if (fade <= 0.0) { gl_FragColor = vec4(1.0, -p.z, 0.0, 1.0); return; }
    // the surface runs to the neighbour whose depth is closer
    vec3 l = p - pointAt(vUv - vec2(uTexel.x, 0.0)), r = pointAt(vUv + vec2(uTexel.x, 0.0)) - p;
    vec3 d = p - pointAt(vUv - vec2(0.0, uTexel.y)), u = pointAt(vUv + vec2(0.0, uTexel.y)) - p;
    vec3 n = normalize(cross(abs(l.z) < abs(r.z) ? l : r, abs(d.z) < abs(u.z) ? d : u));
    vec2 reach = min(vec2(0.5 * RADIUS / -p.z) / uLens, vec2(0.16));
    float turn = 6.2832 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    float sum = 0.0;
    float bias = 0.012 - p.z * 0.0022;
    for (int i = 0; i < 14; i++) {
      float a = (float(i) + 0.5) / 14.0;
      float w = turn + a * 6.2832 * 5.0;
      vec3 v = pointAt(vUv + vec2(cos(w), sin(w)) * a * reach) - p;
      float vv = dot(v, v);
      float f = max(RADIUS * RADIUS - vv, 0.0);
      sum += f * f * f * max((dot(v, n) - bias) / (vv + 0.02), 0.0);
    }
    float open = max(0.0, 1.0 - sum * 2.6 / (pow(RADIUS, 6.0) * 14.0));
    gl_FragColor = vec4(mix(1.0, open, fade), -p.z, 0.0, 1.0);
  }`;

/** Smooths the shade, but not over the edge of a thing. */
const SOFTEN = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D tShade;
  uniform vec2 uStep;
  void main() {
    vec2 here = texture2D(tShade, vUv).rg;
    float sum = here.r, all = 1.0;
    for (int i = -4; i <= 4; i++) {
      if (i == 0) continue;
      vec2 s = texture2D(tShade, vUv + uStep * float(i)).rg;
      float w = exp(-float(i * i) * 0.09) * max(0.0, 1.0 - abs(s.g - here.g) / (0.05 + here.g * 0.02));
      sum += s.r * w;
      all += w;
    }
    gl_FragColor = vec4(sum / all, here.g, 0.0, 1.0);
  }`;

/**
 * Light in the air. The way from the eye to the surface is walked in steps; at each one
 * the shadow picture of the sun tells if its light gets there, and the grid of the lamps
 * how much of theirs does. What arrives is scattered by dust and mist into the eye.
 */
const AIR = /* glsl */ `
  precision highp sampler3D;
  precision highp sampler2DShadow;
  varying vec2 vUv;
  ${DEPTH}
  uniform sampler2DShadow tSun;
  uniform mat4 uToSun, uToWorld;
  uniform vec3 uSunWay, uShafts;
  uniform sampler3D uLampAmount;
  uniform vec3 uLampMin, uLampSize;
  uniform float uLamps;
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
    float turn = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    float sun = 0.0, before = 0.0;
    vec3 lamps = vec3(0.0);
    for (int i = 0; i < STEPS; i++) {
      float to = end * pow(float(i + 1) / float(STEPS), 1.6);
      float part = to - before;
      vec3 p = eye + ray * (before + part * turn);
      before = to;
      // mist lies low
      float thick = part * exp(-max(p.y, 0.0) * 0.11);
      vec4 s = uToSun * vec4(p, 1.0);
      s.xyz /= s.w;
      vec3 inside = step(vec3(0.0), s.xyz) * step(s.xyz, vec3(1.0));
      sun += thick * mix(1.0, texture(tSun, vec3(s.xy, s.z - 0.0006)), inside.x * inside.y * inside.z);
      if (uLamps > 0.0) {
        vec3 g = (p - uLampMin) / uLampSize;
        vec3 known = step(vec3(0.0), g) * step(g, vec3(1.0));
        lamps += part * min(texture(uLampAmount, g).rgb, vec3(3.0)) * known.x * known.y * known.z;
      }
    }
    gl_FragColor = vec4(uShafts * sun * onwards + lamps * uLamps, z);
  }`;

/** Smooths the light in the air along one line, but not over the edge of a thing. */
const SPREAD = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D tAir;
  uniform vec2 uStep;
  void main() {
    vec4 here = texture2D(tAir, vUv);
    vec3 sum = here.rgb;
    float all = 1.0;
    for (int i = -3; i <= 3; i++) {
      if (i == 0) continue;
      vec4 s = texture2D(tAir, vUv + uStep * float(i));
      float w = exp(-float(i * i) * 0.12) * max(0.0, 1.0 - abs(s.a - here.a) / (0.2 + here.a * 0.08));
      sum += s.rgb * w;
      all += w;
    }
    gl_FragColor = vec4(sum / all, here.a);
  }`;

/** Half the size; the first time only what is brighter than white paper stays. */
const SHRINK = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D tMap;
  uniform vec2 uTexel;
  uniform float uFloor;
  uniform float toneMappingExposure;
  void main() {
    vec3 c = vec3(0.0);
    for (int x = -1; x <= 1; x += 2)
      for (int y = -1; y <= 1; y += 2)
        c += min(texture2D(tMap, vUv + uTexel * vec2(x, y)).rgb, vec3(24.0));
    c *= 0.25;
    if (uFloor > 0.0) {
      c *= toneMappingExposure;
      float b = max(c.r, max(c.g, c.b));
      // it begins softly, half as bright as the floor
      float knee = uFloor * 0.5;
      float soft = clamp(b - uFloor + knee, 0.0, 2.0 * knee);
      c *= max(soft * soft / (4.0 * knee), b - uFloor) / max(b, 1e-4);
    }
    gl_FragColor = vec4(c, 1.0);
  }`;

const GROW = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D tMap;
  uniform vec2 uTexel;
  void main() {
    vec3 c = texture2D(tMap, vUv).rgb * 4.0;
    for (int x = -1; x <= 1; x++)
      for (int y = -1; y <= 1; y++) {
        if (x == 0 && y == 0) continue;
        c += texture2D(tMap, vUv + uTexel * vec2(x, y)).rgb * (x == 0 || y == 0 ? 2.0 : 1.0);
      }
    gl_FragColor = vec4(c / 16.0, 1.0);
  }`;

const FINISH = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D tPicture, tShade, tGlow, tAir;
  uniform float uShade, uGlow, uAir, uContrast, uColour, uCorners;
  uniform vec3 uDark, uBright;
  uniform vec2 uAirTexel;
  ${DEPTH}
  // the air was drawn small: of its four nearest points those at the same distance count
  vec3 airAt(vec2 uv) {
    float z = away(uv);
    vec2 p = uv / uAirTexel - 0.5, f = fract(p);
    vec2 at = (floor(p) + 0.5) * uAirTexel;
    vec3 sum = vec3(0.0);
    float all = 0.0;
    for (int i = 0; i < 4; i++) {
      vec2 k = vec2(i & 1, i >> 1);
      vec4 s = texture2D(tAir, at + k * uAirTexel);
      vec2 near = mix(1.0 - f, f, k);
      float w = near.x * near.y / (0.02 + abs(s.a - z) / z) + 1e-5;
      sum += s.rgb * w;
      all += w;
    }
    return sum / all;
  }
  void main() {
    vec3 c = texture2D(tPicture, vUv).rgb;
    float open = mix(1.0, texture2D(tShade, vUv).r, uShade);
    // direct sunlight reaches into corners too
    float bright = clamp(dot(c, vec3(0.2126, 0.7152, 0.0722)) * 0.55, 0.0, 0.6);
    c *= mix(open, 1.0, bright);
    if (uAir > 0.0) c += airAt(vUv);
    c += texture2D(tGlow, vUv).rgb * uGlow / max(toneMappingExposure, 0.01);
    gl_FragColor = vec4(c, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    vec3 s = gl_FragColor.rgb;
    // the lab: dark and bright parts get their own colour, without getting darker
    float light = dot(s, vec3(0.299, 0.587, 0.114));
    vec3 tint = mix(uDark, uBright, smoothstep(0.12, 0.72, light));
    s *= tint / dot(tint, vec3(0.299, 0.587, 0.114));
    s = clamp(s, 0.0, 1.0);
    s = mix(s, s * s * (3.0 - 2.0 * s), uContrast);
    // pale colours get more, strong ones stay as they are
    light = dot(s, vec3(0.299, 0.587, 0.114));
    float strong = max(s.r, max(s.g, s.b)) - min(s.r, min(s.g, s.b));
    s = mix(vec3(light), s, 1.0 + (uColour - 1.0) * (1.2 - strong));
    vec2 q = vUv - 0.5;
    s *= 1.0 - dot(q, q) * uCorners;
    gl_FragColor.rgb = s;
    // too fine to see, but the sky gets no stripes
    gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
  }`;

const target = (options: THREE.RenderTargetOptions = {}) =>
  new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType,
    depthBuffer: false,
    ...options,
  });

/**
 * Draws the scene into a picture first and works on that before it comes to the screen:
 * soft edges, shade in corners, light in the air, shining lamps, and at last its colours.
 */
export class PostEffects {
  /** The scene is drawn in here. */
  readonly picture: THREE.WebGLRenderTarget;
  private readonly shades = [target(), target()];
  private readonly airs = [target(), target()];
  private readonly glows = Array.from({ length: LEVELS }, () => target());
  private readonly screen = new THREE.Mesh(new THREE.BufferGeometry());
  private readonly flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly shade = pass(SHADE, { tDepth: null, uRange: vec2(), uLens: vec2(), uTexel: vec2() });
  private readonly soften = pass(SOFTEN, { tShade: null, uStep: vec2() });
  private readonly air = pass(AIR, {
    tDepth: null, uRange: vec2(), uLens: vec2(), tSun: null, uToSun: null, uToWorld: null, uSunWay: null, uShafts: null,
    uLampAmount: null, uLampMin: new THREE.Vector3(), uLampSize: new THREE.Vector3(1, 1, 1), uLamps: 0,
  });
  private readonly spread = pass(SPREAD, { tAir: null, uStep: vec2() });
  private readonly shrink = pass(SHRINK, { tMap: null, uTexel: vec2(), uFloor: 0, toneMappingExposure: 1 });
  private readonly grow = pass(GROW, { tMap: null, uTexel: vec2() });
  private readonly last = pass(FINISH, {
    tPicture: null, tShade: null, tGlow: null, tAir: null, tDepth: null, uRange: vec2(), uLens: vec2(), uAirTexel: vec2(),
    uShade: 0, uGlow: 0, uAir: 0, uContrast: 0, uColour: 1, uCorners: 0, uDark: new THREE.Vector3(), uBright: new THREE.Vector3(),
  });
  private readonly size = new THREE.Vector2();
  /** The look slides from one place to the next. */
  private grade: Grade = PLAIN;
  private lastTime = 0;

  constructor() {
    this.picture = target({ depthBuffer: true, samples: 4 });
    this.picture.depthTexture = new THREE.DepthTexture(1, 1, THREE.UnsignedIntType);
    this.grow.blending = THREE.AdditiveBlending;
    this.last.toneMapped = true;
    // one big triangle covers the screen
    const g = this.screen.geometry;
    g.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
    this.screen.frustumCulled = false;
  }

  /** As many points as the canvas has. */
  setSize(renderer: THREE.WebGLRenderer): void {
    const { x, y } = renderer.getDrawingBufferSize(this.size);
    this.picture.setSize(x, y);
    const part = (by: number) => [Math.max(1, Math.round(x / by)), Math.max(1, Math.round(y / by))] as const;
    for (const t of this.shades) t.setSize(...part(2));
    for (const t of this.airs) t.setSize(...part(3));
    this.glows.forEach((t, i) => t.setSize(...part(2 ** (i + 1))));
  }

  render(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    effects: Effects,
    mood: Mood = { grade: PLAIN },
  ): void {
    this.slide(mood.grade);
    const { grade } = this;
    renderer.setRenderTarget(this.picture);
    renderer.render(scene, camera);
    const air = effects.air > 0 ? mood.air : undefined;
    if (effects.shade) this.makeShade(renderer, camera);
    if (air) this.makeAir(renderer, camera, air, effects.air);
    if (effects.glow) this.makeGlow(renderer, grade.glow.from);
    const { uniforms } = this.last;
    this.look(uniforms, camera);
    uniforms.tPicture.value = this.picture.texture;
    uniforms.tShade.value = this.shades[0].texture;
    uniforms.tGlow.value = this.glows[0].texture;
    uniforms.tAir.value = this.airs[0].texture;
    uniforms.uAirTexel.value.set(1 / this.airs[0].width, 1 / this.airs[0].height);
    uniforms.uShade.value = effects.shade ? 1 : 0;
    uniforms.uAir.value = air ? 1 : 0;
    uniforms.uGlow.value = effects.glow ? grade.glow.strength : 0;
    uniforms.uContrast.value = grade.contrast;
    uniforms.uColour.value = grade.colour;
    uniforms.uCorners.value = grade.corners;
    uniforms.uDark.value.set(...grade.shadows);
    uniforms.uBright.value.set(...grade.lights);
    this.draw(renderer, this.last, null);
  }

  /** After a pause, e.g. a black screen, the new look is there at once. */
  private slide(to: Grade): void {
    const now = performance.now();
    const since = (now - this.lastTime) / 1000;
    this.lastTime = now;
    this.grade = blendGrades(this.grade, to, since > 0.4 ? 1 : 1 - Math.exp(-3 * since));
  }

  /** What a program needs to know the distance of every point. */
  private look(uniforms: Record<string, THREE.IUniform>, camera: THREE.PerspectiveCamera): void {
    const high = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    uniforms.tDepth.value = this.picture.depthTexture;
    uniforms.uRange.value.set(camera.near, camera.far);
    uniforms.uLens.value.set(high * camera.aspect, high);
  }

  private makeAir(renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera, air: Air, steps: number): void {
    const { shadow } = air.sun;
    if (this.air.defines.STEPS !== steps) {
      this.air.defines.STEPS = steps;
      this.air.needsUpdate = true;
    }
    const { uniforms } = this.air;
    this.look(uniforms, camera);
    uniforms.tSun.value = shadow.map?.depthTexture ?? null;
    uniforms.uToSun.value = shadow.matrix;
    uniforms.uToWorld.value = camera.matrixWorld;
    uniforms.uSunWay.value = air.way;
    uniforms.uShafts.value = air.shafts;
    uniforms.uLamps.value = air.lamps?.strength ?? 0;
    if (air.lamps)
      for (const name of ["uLampAmount", "uLampMin", "uLampSize"])
        uniforms[name].value = air.lamps.grid[name].value;
    const [a, b] = this.airs;
    this.draw(renderer, this.air, a);
    const soft = this.spread.uniforms;
    soft.tAir.value = a.texture;
    soft.uStep.value.set(1 / a.width, 0);
    this.draw(renderer, this.spread, b);
    soft.tAir.value = b.texture;
    soft.uStep.value.set(0, 1 / a.height);
    this.draw(renderer, this.spread, a);
  }

  private makeShade(renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera): void {
    const [a, b] = this.shades;
    const { uniforms } = this.shade;
    this.look(uniforms, camera);
    uniforms.uTexel.value.set(1 / a.width, 1 / a.height);
    this.draw(renderer, this.shade, a);
    const soft = this.soften.uniforms;
    soft.tShade.value = a.texture;
    soft.uStep.value.set(1 / a.width, 0);
    this.draw(renderer, this.soften, b);
    soft.tShade.value = b.texture;
    soft.uStep.value.set(0, 1 / a.height);
    this.draw(renderer, this.soften, a);
  }

  private makeGlow(renderer: THREE.WebGLRenderer, from: number): void {
    const { uniforms } = this.shrink;
    uniforms.toneMappingExposure.value = renderer.toneMappingExposure;
    this.glows.forEach((to, i) => {
      uniforms.tMap.value = (i === 0 ? this.picture : this.glows[i - 1]).texture;
      uniforms.uTexel.value.set(0.5 / to.width, 0.5 / to.height);
      uniforms.uFloor.value = i === 0 ? from : 0;
      this.draw(renderer, this.shrink, to);
    });
    const clear = renderer.autoClear;
    renderer.autoClear = false;
    for (let i = LEVELS - 1; i > 0; i--) {
      const small = this.glows[i];
      this.grow.uniforms.tMap.value = small.texture;
      this.grow.uniforms.uTexel.value.set(1 / small.width, 1 / small.height);
      this.draw(renderer, this.grow, this.glows[i - 1]);
    }
    renderer.autoClear = clear;
  }

  private draw(
    renderer: THREE.WebGLRenderer,
    material: THREE.ShaderMaterial,
    to: THREE.WebGLRenderTarget | null,
  ): void {
    this.screen.material = material;
    renderer.setRenderTarget(to);
    renderer.render(this.screen, this.flat);
  }

  dispose(): void {
    this.picture.depthTexture?.dispose();
    for (const t of [this.picture, ...this.shades, ...this.airs, ...this.glows]) t.dispose();
    for (const m of [this.shade, this.soften, this.air, this.spread, this.shrink, this.grow, this.last]) m.dispose();
    this.screen.geometry.dispose();
  }
}

function vec2(): THREE.Vector2 {
  return new THREE.Vector2();
}

function pass(fragmentShader: string, values: Record<string, unknown>): THREE.ShaderMaterial {
  const uniforms = Object.fromEntries(
    Object.entries(values).map(([name, value]) => [name, { value }]),
  );
  return new THREE.ShaderMaterial({
    defines: {},
    uniforms,
    vertexShader: VERTEX,
    fragmentShader,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
}
