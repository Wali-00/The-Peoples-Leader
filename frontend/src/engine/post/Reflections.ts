import * as THREE from "three";
import { DEPTH, DITHER, type Press, depthUniforms, lookInto, pass, target, vec2 } from "./pass";

/** So far a reflected thing may be away from the floor that shows it, in metres. */
const REACH = 26;

/**
 * Reflections in level, shining floors: puddles, wet asphalt, polished tiles. Those materials
 * write into the fourth channel of the picture how little they shine (see SHINE); for them the
 * ray that leaves the floor is followed through the depth picture until it meets something.
 */
const MIRROR = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D tPicture;
  uniform vec3 uUp;
  ${DEPTH}
  ${DITHER}
  vec3 seenAt(vec3 q) { return vec3((q.xy / -q.z) / uLens * 0.5 + 0.5, -q.z); }
  void main() {
    gl_FragColor = vec4(0.0);
    float shine = clamp(1.0 - texture2D(tPicture, vUv).a, 0.0, 1.0);
    if (shine < 0.02) return;
    vec3 p = pointAt(vUv);
    vec3 look = normalize(p);
    float turn = dither(gl_FragCoord.xy);
    vec3 way = reflect(look, uUp);
    float facing = clamp(-dot(look, uUp), 0.0, 1.0);
    float strong = shine * (0.05 + 0.95 * pow(1.0 - facing, 3.6));
    if (strong < 0.01) return;
    float before = 0.0, hit = -1.0;
    for (int i = 0; i < STEPS; i++) {
      float t = ${REACH.toFixed(1)} * pow((float(i) + 0.4 + 0.6 * turn) / float(STEPS), 2.0) + 0.03;
      vec3 s = seenAt(p + way * t);
      if (s.z < uRange.x || s.x < 0.0 || s.x > 1.0 || s.y > 1.0) break;
      float behind = s.z - away(s.xy);
      if (behind > 0.0 && behind < 0.3 + (t - before) * 1.4) { hit = t; break; }
      before = t;
    }
    if (hit < 0.0) return;
    // where exactly between the last two steps
    float low = before, high = hit;
    for (int i = 0; i < 5; i++) {
      float t = (low + high) * 0.5;
      vec3 s = seenAt(p + way * t);
      if (s.z > away(s.xy)) high = t; else low = t;
    }
    vec3 s = seenAt(p + way * high);
    if (s.z - away(s.xy) > 0.5) return;
    vec2 edge = smoothstep(vec2(0.0), vec2(0.1, 0.02), s.xy) * smoothstep(vec2(0.0), vec2(0.1, 0.16), 1.0 - s.xy);
    strong *= edge.x * edge.y * (1.0 - smoothstep(0.6, 1.0, high / ${REACH.toFixed(1)}));
    gl_FragColor = vec4(min(texture2D(tPicture, s.xy).rgb, vec3(8.0)) * strong, strong);
  }`;

/** No floor is as smooth as glass: the picture in it is drawn out, more up and down than sideways. */
const SOFTEN = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D tMap;
  uniform vec2 uTexel;
  void main() {
    vec4 sum = vec4(0.0);
    float all = 0.0;
    for (int y = -3; y <= 3; y++)
      for (int x = -1; x <= 1; x++) {
        float w = exp(-float(x * x) * 0.5 - float(y * y) * 0.16);
        sum += texture2D(tMap, vUv + uTexel * vec2(x, y)) * w;
        all += w;
      }
    gl_FragColor = sum / all;
  }`;

/** For the program of a floor, behind its last line: 0 = dull, 1 = like a puddle. */
export const SHINE = (amount: string) => `gl_FragColor.a = 1.0 - clamp(${amount}, 0.0, 1.0);`;

export class Reflections {
  private readonly pictures = [target(), target()];
  private readonly mirror = pass(MIRROR, { ...depthUniforms(), tPicture: null, uUp: new THREE.Vector3() });
  private readonly soften = pass(SOFTEN, { tMap: null, uTexel: vec2() });

  get picture(): THREE.WebGLRenderTarget {
    return this.pictures[1];
  }

  setSize(x: number, y: number): void {
    for (const t of this.pictures) t.setSize(x, y);
  }

  draw(press: Press, renderer: THREE.WebGLRenderer, scene: THREE.WebGLRenderTarget, camera: THREE.PerspectiveCamera, steps: number): void {
    if (this.mirror.defines.STEPS !== steps) {
      this.mirror.defines.STEPS = steps;
      this.mirror.needsUpdate = true;
    }
    lookInto(this.mirror, scene, camera);
    this.mirror.uniforms.tPicture.value = scene.texture;
    this.mirror.uniforms.uUp.value.set(0, 1, 0).transformDirection(camera.matrixWorldInverse);
    const [a, b] = this.pictures;
    press.draw(renderer, this.mirror, a);
    this.soften.uniforms.tMap.value = a.texture;
    this.soften.uniforms.uTexel.value.set(1 / a.width, 1 / a.height);
    press.draw(renderer, this.soften, b);
  }

  dispose(): void {
    for (const one of [...this.pictures, this.mirror, this.soften]) one.dispose();
  }
}
