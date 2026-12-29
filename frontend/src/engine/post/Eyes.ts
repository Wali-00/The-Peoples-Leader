import * as THREE from "three";
import { type Press, pass, target } from "./pass";

/** Seconds until eyes are used to another light. */
const SLOW = 1.1;

/** One point: how bright the picture is now (green) and what the eyes are used to (red), in stops. */
const MEASURE = /* glsl */ `
  uniform sampler2D tPicture, tBefore;
  uniform float uShare, toneMappingExposure;
  void main() {
    float sum = 0.0, all = 0.0;
    for (int y = 0; y < 5; y++)
      for (int x = 0; x < 7; x++) {
        vec2 uv = (vec2(x, y) + 0.5) / vec2(7.0, 5.0);
        // the middle counts more, a lamp or the sun not more than white paper
        float w = 1.0 - 0.7 * length(uv - 0.5);
        vec3 c = min(texture2D(tPicture, uv).rgb * toneMappingExposure, vec3(2.0));
        sum += w * log2(dot(c, vec3(0.2126, 0.7152, 0.0722)) + 0.004);
        all += w;
      }
    float now = sum / all;
    gl_FragColor = vec4(mix(texture2D(tBefore, vec2(0.5)).r, now, uShare), now, 0.0, 1.0);
  }`;

/** For the last program: who steps out of a dark room is dazzled, and sees little when he comes in again. */
export const DAZZLED = /* glsl */ `
  uniform sampler2D tEyes;
  float dazzled() {
    vec2 light = texture2D(tEyes, vec2(0.5)).rg;
    return exp2(clamp((light.g - light.r) * 0.42, -0.55, 0.5));
  }`;

/** Eyes get used to another light only after a moment. */
export class Eyes {
  private points = [0, 1].map(() => target({ minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }));
  private readonly measure = pass(MEASURE, { tPicture: null, tBefore: null, uShare: 1, toneMappingExposure: 1 });

  get texture(): THREE.Texture {
    return this.points[0].texture;
  }

  /** dt = seconds since the last picture; fresh = another place or another shot of a film. */
  draw(press: Press, renderer: THREE.WebGLRenderer, picture: THREE.WebGLRenderTarget, dt: number, fresh: boolean): void {
    const { uniforms } = this.measure;
    uniforms.tPicture.value = picture.texture;
    uniforms.tBefore.value = this.points[0].texture;
    uniforms.uShare.value = fresh ? 1 : 1 - Math.exp(-dt / SLOW);
    uniforms.toneMappingExposure.value = renderer.toneMappingExposure;
    press.draw(renderer, this.measure, this.points[1]);
    this.points.reverse();
  }

  dispose(): void {
    for (const one of [...this.points, this.measure]) one.dispose();
  }
}
