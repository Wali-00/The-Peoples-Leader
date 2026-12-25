import * as THREE from "three";

/** What happens to the picture after it has been drawn. */
export interface Effects {
  /** Soft shade in corners and under things. */
  shade: boolean;
  /** Bright lamps, glass and water shine a little into their surroundings. */
  glow: boolean;
}

/** The shine is made of pictures that are each half as large as the one before. */
const LEVELS = 5;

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
      c *= max(0.0, b - uFloor) / max(b, 1e-4);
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
  uniform sampler2D tPicture, tShade, tGlow;
  uniform float uShade, uGlow;
  void main() {
    vec3 c = texture2D(tPicture, vUv).rgb;
    float open = mix(1.0, texture2D(tShade, vUv).r, uShade);
    // direct sunlight reaches into corners too
    float bright = clamp(dot(c, vec3(0.2126, 0.7152, 0.0722)) * 0.55, 0.0, 0.6);
    c *= mix(open, 1.0, bright);
    c += texture2D(tGlow, vUv).rgb * uGlow / max(toneMappingExposure, 0.01);
    gl_FragColor = vec4(c, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    if (uGlow > 0.0) {
      // a little more colour, darker corners like through a lens
      vec3 s = gl_FragColor.rgb;
      s = mix(vec3(dot(s, vec3(0.299, 0.587, 0.114))), s, 1.07);
      vec2 q = vUv - 0.5;
      s *= 1.0 - dot(q, q) * 0.28;
      gl_FragColor.rgb = s;
    }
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
 * soft edges, shade in corners, shining lights.
 */
export class PostEffects {
  /** The scene is drawn in here. */
  readonly picture: THREE.WebGLRenderTarget;
  private readonly shades = [target(), target()];
  private readonly glows = Array.from({ length: LEVELS }, () => target());
  private readonly screen = new THREE.Mesh(new THREE.BufferGeometry());
  private readonly flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly shade = pass(SHADE, { tDepth: null, uRange: vec2(), uLens: vec2(), uTexel: vec2() });
  private readonly soften = pass(SOFTEN, { tShade: null, uStep: vec2() });
  private readonly shrink = pass(SHRINK, { tMap: null, uTexel: vec2(), uFloor: 0, toneMappingExposure: 1 });
  private readonly grow = pass(GROW, { tMap: null, uTexel: vec2() });
  private readonly last = pass(FINISH, { tPicture: null, tShade: null, tGlow: null, uShade: 0, uGlow: 0 });
  private readonly size = new THREE.Vector2();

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
    this.glows.forEach((t, i) => t.setSize(...part(2 ** (i + 1))));
  }

  render(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    effects: Effects,
  ): void {
    renderer.setRenderTarget(this.picture);
    renderer.render(scene, camera);
    if (effects.shade) this.makeShade(renderer, camera);
    if (effects.glow) this.makeGlow(renderer);
    const { uniforms } = this.last;
    uniforms.tPicture.value = this.picture.texture;
    uniforms.tShade.value = this.shades[0].texture;
    uniforms.tGlow.value = this.glows[0].texture;
    uniforms.uShade.value = effects.shade ? 1 : 0;
    uniforms.uGlow.value = effects.glow ? 0.13 : 0;
    this.draw(renderer, this.last, null);
  }

  private makeShade(renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera): void {
    const [a, b] = this.shades;
    const { uniforms } = this.shade;
    const high = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    uniforms.tDepth.value = this.picture.depthTexture;
    uniforms.uRange.value.set(camera.near, camera.far);
    uniforms.uLens.value.set(high * camera.aspect, high);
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

  private makeGlow(renderer: THREE.WebGLRenderer): void {
    const { uniforms } = this.shrink;
    uniforms.toneMappingExposure.value = renderer.toneMappingExposure;
    this.glows.forEach((to, i) => {
      const from = i === 0 ? this.picture : this.glows[i - 1];
      uniforms.tMap.value = from.texture;
      uniforms.uTexel.value.set(0.5 / to.width, 0.5 / to.height);
      uniforms.uFloor.value = i === 0 ? 2 : 0;
      this.draw(renderer, this.shrink, to);
    });
    const clear = renderer.autoClear;
    renderer.autoClear = false;
    for (let i = LEVELS - 1; i > 0; i--) {
      const from = this.glows[i];
      this.grow.uniforms.tMap.value = from.texture;
      this.grow.uniforms.uTexel.value.set(1 / from.width, 1 / from.height);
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
    for (const t of [this.picture, ...this.shades, ...this.glows]) t.dispose();
    for (const m of [this.shade, this.soften, this.shrink, this.grow, this.last]) m.dispose();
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
    uniforms,
    vertexShader: VERTEX,
    fragmentShader,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
}
