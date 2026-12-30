import * as THREE from "three";
import { PLAIN, blendGrades, type Grade, type Mood } from "./Mood";
import { AirLight, PACKED } from "./post/AirLight";
import { DAZZLED, Eyes } from "./post/Eyes";
import { BLUR, Motion } from "./post/Motion";
import { Reflections } from "./post/Reflections";
import { DEPTH, DITHER, Press, depthUniforms, lookInto, pass, target, vec2 } from "./post/pass";

/** What happens to the picture after it has been drawn. */
export interface Effects {
  /** Soft shade in corners and under things. */
  shade: boolean;
  /** Bright lamps, glass and water shine a little into their surroundings. */
  glow: boolean;
  /** Steps of the light on its way through the air; 0 = clear air. */
  air: number;
  /** Steps of a ray that leaves a shining floor; 0 = floors reflect only the sky. */
  floors: number;
  /** What runs past a rider is blurred. */
  blur: boolean;
}

/** The shine is made of pictures that are each half as large as the one before. */
const LEVELS = 6;

/**
 * Shade between things: around every point some others are looked up. Those that rise
 * in front of its surface hide a part of the sky from it.
 */
const SHADE = /* glsl */ `
  varying vec2 vUv;
  uniform vec2 uTexel;
  ${DEPTH}
  ${DITHER}
  const float RADIUS = 0.75, LEAST = 0.4;
  void main() {
    vec3 p = pointAt(vUv);
    float fade = 1.0 - smoothstep(28.0, 60.0, -p.z);
    if (fade <= 0.0) { gl_FragColor = vec4(1.0, -p.z, 0.0, 1.0); return; }
    // the surface runs to the neighbour whose depth is closer
    vec3 l = p - pointAt(vUv - vec2(uTexel.x, 0.0)), r = pointAt(vUv + vec2(uTexel.x, 0.0)) - p;
    vec3 d = p - pointAt(vUv - vec2(0.0, uTexel.y)), u = pointAt(vUv + vec2(0.0, uTexel.y)) - p;
    vec3 n = normalize(cross(abs(l.z) < abs(r.z) ? l : r, abs(d.z) < abs(u.z) ? d : u));
    vec2 reach = min(vec2(0.5 * RADIUS / -p.z) / uLens, vec2(0.16));
    float turn = 6.2832 * dither(gl_FragCoord.xy);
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
    // some light always comes back from the surfaces around: it never gets quite black
    float open = mix(LEAST, 1.0, exp(-sum * 2.6 / (pow(RADIUS, 6.0) * 14.0 * (1.0 - LEAST))));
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
  uniform sampler2D tPicture, tShade, tGlow, tAir, tFloors;
  uniform float uShade, uGlow, uAir, uFloors, uContrast, uColour, uCorners, uGrain, uSeed;
  uniform vec3 uDark, uBright;
  uniform vec2 uAirTexel;
  ${DEPTH}
  ${DITHER}
  ${PACKED}
  ${DAZZLED}
  ${BLUR}
  // the air was drawn small: of its four nearest points those at the same distance count
  vec4 airAt(vec2 uv) {
    float z = away(uv);
    vec2 p = uv / uAirTexel - 0.5, f = fract(p);
    vec2 at = (floor(p) + 0.5) * uAirTexel;
    vec4 sum = vec4(0.0);
    float all = 0.0;
    for (int i = 0; i < 4; i++) {
      vec2 k = vec2(i & 1, i >> 1);
      vec4 s = texture2D(tAir, at + k * uAirTexel);
      vec2 near = mix(1.0 - f, f, k);
      float w = near.x * near.y / (0.02 + abs(airFar(s.a) - z) / z) + 1e-5;
      sum += vec4(s.rgb, airThrough(s.a)) * w;
      all += w;
    }
    return sum / all;
  }
  // like the film of a camera: what is much brighter than white keeps its shape, and gets paler
  vec3 film(vec3 c) {
    float top = max(c.r, max(c.g, c.b));
    if (top <= 0.9) return c;
    float soft = 0.9 + log(1.0 + (top - 0.9) * 0.75) / 0.75;
    c *= soft / top;
    return mix(c, vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), 0.34 * smoothstep(1.2, 7.0, top));
  }
  void main() {
    vec4 drawn = texture2D(tPicture, vUv);
    vec3 c = drawn.rgb;
    float turn = dither(gl_FragCoord.xy);
    if (uBlur.x > 0.0) c = moved(c, vUv, turn);
    float open = mix(1.0, texture2D(tShade, vUv).r, uShade);
    // direct sunlight reaches into corners too
    float bright = clamp(dot(c, vec3(0.2126, 0.7152, 0.0722)) * 0.55, 0.0, 0.6);
    c *= mix(open, 1.0, bright);
    if (uFloors > 0.0) {
      vec4 seen = texture2D(tFloors, vUv) * smoothstep(0.0, 0.05, 1.0 - drawn.a);
      c = c * (1.0 - seen.a) + seen.rgb;
    }
    if (uAir > 0.0) {
      vec4 air = airAt(vUv);
      c = c * air.a + air.rgb;
    }
    c += texture2D(tGlow, vUv).rgb * uGlow / max(toneMappingExposure, 0.01);
    float eyes = dazzled() * toneMappingExposure;
    c = film(c * eyes) / max(toneMappingExposure, 0.01);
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
    // grains of the film, seen in the dark parts; at least so many that the sky gets no stripes
    float grain = fract(sin(dot(gl_FragCoord.xy + uSeed, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
    gl_FragColor.rgb = s + grain * (1.0 / 255.0 + uGrain * (1.0 - smoothstep(0.1, 0.7, light)));
  }`;

/**
 * Draws the scene into a picture first and works on that before it comes to the screen:
 * soft edges, shade in corners, reflections in shining floors, light and mist in the air,
 * shining lamps, blur of quick rides, and at last its colours.
 */
export class PostEffects {
  /** The scene is drawn in here. */
  readonly picture: THREE.WebGLRenderTarget;
  private readonly press = new Press();
  private readonly air = new AirLight();
  private readonly floors = new Reflections();
  private readonly eyes = new Eyes();
  private readonly motion = new Motion();
  private readonly shades = [target(), target()];
  private readonly glows = Array.from({ length: LEVELS }, () => target());
  private readonly shade = pass(SHADE, { ...depthUniforms(), uTexel: vec2() });
  private readonly soften = pass(SOFTEN, { tShade: null, uStep: vec2() });
  private readonly shrink = pass(SHRINK, { tMap: null, uTexel: vec2(), uFloor: 0, toneMappingExposure: 1 });
  private readonly grow = pass(GROW, { tMap: null, uTexel: vec2() });
  private readonly last = pass(FINISH, {
    ...depthUniforms(), tPicture: null, tShade: null, tGlow: null, tAir: null, tFloors: null, tEyes: null, uAirTexel: vec2(),
    uShade: 0, uGlow: 0, uAir: 0, uFloors: 0, uContrast: 0, uColour: 1, uCorners: 0, uGrain: 0, uSeed: 0,
    uDark: new THREE.Vector3(), uBright: new THREE.Vector3(), uBefore: null, uBlur: vec2(),
  });
  private readonly size = new THREE.Vector2();
  /** The look slides from one place to the next. */
  private grade: Grade = PLAIN;
  private lastTime = 0;
  /** What the camera looks at is this far away: it and everything nearer is never blurred. */
  sharp = 4;

  constructor() {
    this.picture = target({ depthBuffer: true, samples: 4 });
    this.picture.depthTexture = new THREE.DepthTexture(1, 1, THREE.UnsignedIntType);
    this.grow.blending = THREE.AdditiveBlending;
    this.last.toneMapped = true;
  }

  /** As many points as the canvas has. */
  setSize(renderer: THREE.WebGLRenderer): void {
    const { x, y } = renderer.getDrawingBufferSize(this.size);
    this.picture.setSize(x, y);
    const part = (by: number) => [Math.max(1, Math.round(x / by)), Math.max(1, Math.round(y / by))] as const;
    for (const t of this.shades) t.setSize(...part(2));
    this.floors.setSize(...part(2));
    this.air.setSize(...part(3));
    this.glows.forEach((t, i) => t.setSize(...part(2 ** (i + 1))));
  }

  render(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    effects: Effects,
    mood: Mood = { grade: PLAIN },
  ): void {
    const now = performance.now();
    const since = (now - this.lastTime) / 1000;
    this.lastTime = now;
    // after a pause, e.g. a black screen, the new look is there at once
    this.grade = blendGrades(this.grade, mood.grade, since > 0.4 ? 1 : 1 - Math.exp(-3 * since));
    const { grade, press, picture } = this;
    renderer.setRenderTarget(picture);
    renderer.render(scene, camera);
    this.motion.update(camera, since);
    const air = effects.air > 0 ? mood.air : undefined;
    const floors = effects.floors > 0 && mood.shining === true;
    if (effects.shade) this.makeShade(renderer, camera);
    if (floors) this.floors.draw(press, renderer, picture, camera, effects.floors);
    if (air) this.air.draw(press, renderer, picture, camera, air, effects.air);
    if (effects.glow) this.makeGlow(renderer, grade.glow.from);
    this.eyes.draw(press, renderer, picture, since, this.motion.cut);
    const { uniforms } = this.last;
    lookInto(this.last, picture, camera);
    uniforms.tPicture.value = picture.texture;
    uniforms.tShade.value = this.shades[0].texture;
    uniforms.tGlow.value = this.glows[0].texture;
    uniforms.tFloors.value = this.floors.picture.texture;
    uniforms.tEyes.value = this.eyes.texture;
    uniforms.tAir.value = this.air.picture.texture;
    uniforms.uAirTexel.value.set(1 / this.air.picture.width, 1 / this.air.picture.height);
    uniforms.uBefore.value = this.motion.before;
    uniforms.uBlur.value.set(effects.blur ? this.motion.strength : 0, this.sharp);
    uniforms.uShade.value = effects.shade ? 1 : 0;
    uniforms.uAir.value = air ? 1 : 0;
    uniforms.uFloors.value = floors ? 1 : 0;
    uniforms.uGlow.value = effects.glow ? grade.glow.strength : 0;
    uniforms.uContrast.value = grade.contrast;
    uniforms.uColour.value = grade.colour;
    uniforms.uCorners.value = grade.corners;
    uniforms.uGrain.value = grade.grain;
    uniforms.uSeed.value = (now * 0.06) % 97;
    uniforms.uDark.value.set(...grade.shadows);
    uniforms.uBright.value.set(...grade.lights);
    press.draw(renderer, this.last, null);
  }

  private makeShade(renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera): void {
    const [a, b] = this.shades;
    const { uniforms } = this.shade;
    lookInto(this.shade, this.picture, camera);
    uniforms.uTexel.value.set(1 / a.width, 1 / a.height);
    this.press.draw(renderer, this.shade, a);
    const soft = this.soften.uniforms;
    soft.tShade.value = a.texture;
    soft.uStep.value.set(1 / a.width, 0);
    this.press.draw(renderer, this.soften, b);
    soft.tShade.value = b.texture;
    soft.uStep.value.set(0, 1 / a.height);
    this.press.draw(renderer, this.soften, a);
  }

  private makeGlow(renderer: THREE.WebGLRenderer, from: number): void {
    const { uniforms } = this.shrink;
    uniforms.toneMappingExposure.value = renderer.toneMappingExposure;
    this.glows.forEach((to, i) => {
      uniforms.tMap.value = (i === 0 ? this.picture : this.glows[i - 1]).texture;
      uniforms.uTexel.value.set(0.5 / to.width, 0.5 / to.height);
      uniforms.uFloor.value = i === 0 ? from : 0;
      this.press.draw(renderer, this.shrink, to);
    });
    const clear = renderer.autoClear;
    renderer.autoClear = false;
    for (let i = LEVELS - 1; i > 0; i--) {
      const small = this.glows[i];
      this.grow.uniforms.tMap.value = small.texture;
      this.grow.uniforms.uTexel.value.set(1 / small.width, 1 / small.height);
      this.press.draw(renderer, this.grow, this.glows[i - 1]);
    }
    renderer.autoClear = clear;
  }

  dispose(): void {
    this.picture.depthTexture?.dispose();
    for (const t of [this.picture, ...this.shades, ...this.glows]) t.dispose();
    for (const m of [this.shade, this.soften, this.shrink, this.grow, this.last]) m.dispose();
    for (const part of [this.press, this.air, this.floors, this.eyes]) part.dispose();
  }
}
