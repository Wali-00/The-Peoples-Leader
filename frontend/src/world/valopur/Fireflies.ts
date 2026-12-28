import * as THREE from "three";
import { wind } from "../Foliage";
import { seededRandom } from "../layout";
import { insideBanks, landHeight, type Rect } from "./plan";

const COUNT = 420;

/** On a warm night fireflies blink over the grass, near water and trees. */
export class Fireflies {
  readonly points: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;

  /** wild = how much of nature is left at a point, 0 to 1. */
  constructor(area: Rect, wild: (x: number, z: number) => number) {
    const r = seededRandom(909);
    const at: number[] = [];
    const own: number[] = [];
    for (let i = 0; i < COUNT * 40 && at.length < COUNT * 3; i++) {
      const x = area[0] + r() * (area[2] - area[0]);
      const z = area[1] + r() * (area[3] - area[1]);
      const shore = Math.max(0, 1 - Math.abs(insideBanks(x, z) + 1) / 5);
      if (r() > wild(x, z) * (0.12 + shore)) continue;
      at.push(x, Math.max(landHeight(x, z), -1.1) + 0.4 + r() * 1.5, z);
      own.push(r());
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
    g.setAttribute("own", new THREE.Float32BufferAttribute(own, 1));
    const height = { value: 720 };
    const material = new THREE.ShaderMaterial({
      uniforms: { uTime: wind.uTime, uHeight: height },
      vertexShader: /* glsl */ `
        attribute float own;
        uniform float uTime, uHeight;
        varying float vLight;
        void main() {
          vec3 p = position;
          float t = uTime * (0.25 + own * 0.2) + own * 40.0;
          p += vec3(sin(t * 1.3) + sin(t * 0.7 + 2.0), 0.35 * sin(t * 2.1), cos(t * 1.1) + sin(t * 0.5)) * 0.8;
          // a short flash and a long pause
          vLight = pow(max(0.0, sin(uTime * (0.9 + own * 0.7) + own * 91.0)), 6.0);
          vec4 mv = viewMatrix * vec4(p, 1.0);
          vLight *= smoothstep(70.0, 25.0, -mv.z) * smoothstep(0.5, 1.5, -mv.z);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = max(2.0, 0.045 * uHeight * projectionMatrix[1][1] * 0.5 / max(0.1, -mv.z));
          if (vLight < 0.01) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        varying float vLight;
        void main() {
          float d = length(gl_PointCoord - 0.5) * 2.0;
          float a = max(0.0, 1.0 - d);
          // brighter than anything lit: the shine round it comes from the camera
          gl_FragColor = vec4(vec3(2.6, 4.4, 0.7) * a * a * vLight, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.points = new THREE.Points(g, material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 4;
    this.points.visible = false;
    this.points.onBeforeRender = (renderer) => {
      height.value = renderer.getRenderTarget()?.height ?? renderer.domElement.height;
    };
  }
}
