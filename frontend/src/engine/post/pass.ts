import * as THREE from "three";

const VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 1.0, 1.0);
  }`;

/** From the depth picture back to a point in front of the camera. */
export const DEPTH = /* glsl */ `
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

/** Another number for every point of the picture, spread evenly among its neighbours. */
export const DITHER = /* glsl */ `
  float dither(vec2 at) { return fract(52.9829189 * fract(dot(at, vec2(0.06711056, 0.00583715)))); }`;

export const vec2 = (): THREE.Vector2 => new THREE.Vector2();

/** What a program that uses DEPTH needs. */
export const depthUniforms = () => ({ tDepth: null, uRange: vec2(), uLens: vec2() });

/** A picture that is worked on. */
export const target = (options: THREE.RenderTargetOptions = {}) =>
  new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType,
    depthBuffer: false,
    ...options,
  });

/** A program that works on whole pictures. */
export function pass(fragmentShader: string, values: Record<string, unknown>): THREE.ShaderMaterial {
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

/** Draws one picture into another. */
export class Press {
  private readonly screen = new THREE.Mesh(new THREE.BufferGeometry());
  private readonly flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  constructor() {
    // one big triangle covers the screen
    const g = this.screen.geometry;
    g.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
    this.screen.frustumCulled = false;
  }

  draw(renderer: THREE.WebGLRenderer, material: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null): void {
    this.screen.material = material;
    renderer.setRenderTarget(to);
    renderer.render(this.screen, this.flat);
  }

  dispose(): void {
    this.screen.geometry.dispose();
  }
}

/** Tells a program that uses DEPTH how far every point of this picture is away. */
export function lookInto(material: THREE.ShaderMaterial, picture: THREE.WebGLRenderTarget, camera: THREE.PerspectiveCamera): void {
  const { uniforms } = material;
  const high = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
  uniforms.tDepth.value = picture.depthTexture;
  uniforms.uRange.value.set(camera.near, camera.far);
  uniforms.uLens.value.set(high * camera.aspect, high);
}
