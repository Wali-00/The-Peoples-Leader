import * as THREE from "three";
import { seededRandom } from "./layout";

const MAX = 320;

/** Soft puffs of road dust: under feet, and drifting in the air. */
export class DustSystem {
  readonly points: THREE.Points;
  private readonly position = new Float32Array(MAX * 3);
  private readonly look = new Float32Array(MAX * 3); // size, alpha, turn
  private readonly velocity = new Float32Array(MAX * 3);
  private readonly life = new Float32Array(MAX);
  private readonly span = new Float32Array(MAX).fill(1);
  private readonly strength = new Float32Array(MAX);
  private readonly size = new Float32Array(MAX);
  private readonly random = seededRandom(77);
  private readonly material: THREE.ShaderMaterial;
  private next = 0;
  private drift = 0;

  /** Turns a point on a road along z, in the middle of the world, to the real road. */
  private readonly road: THREE.Matrix4;

  /** road = where the haze drifts, if not over a road along z through the middle. */
  constructor(map: THREE.Texture, road = new THREE.Matrix4()) {
    this.road = road;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(this.position, 3));
    g.setAttribute("look", new THREE.BufferAttribute(this.look, 3));
    this.material = new THREE.ShaderMaterial({
      uniforms: { map: { value: map }, uScale: { value: 800 }, uLight: { value: new THREE.Color("#fff") } },
      vertexShader: /* glsl */ `
        attribute vec3 look; varying vec2 vLook; uniform float uScale;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          // fade out right in front of the lens
          vLook = vec2(look.y * smoothstep(0.4, 1.6, -mv.z), look.z);
          gl_PointSize = look.x * uScale / max(0.1, -mv.z);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D map; uniform vec3 uLight; varying vec2 vLook;
        void main() {
          vec2 p = gl_PointCoord - 0.5;
          float c = cos(vLook.y), s = sin(vLook.y);
          float a = texture2D(map, mat2(c, -s, s, c) * p + 0.5).a * vLook.x * smoothstep(0.5, 0.3, length(p));
          if (a < 0.003) discard;
          gl_FragColor = vec4(vec3(1.0, 0.84, 0.62) * uLight, a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      transparent: true,
      depthWrite: false,
    });
    this.points = new THREE.Points(g, this.material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
  }

  /** Colour of the light that falls on it: white by day. */
  lightBy(color: THREE.ColorRepresentation): void {
    this.material.uniforms.uLight.value.set(color);
  }

  /** Height of the picture in pixels and the camera angle set the puff size. */
  setView(pixelHeight: number, fovDegrees: number): void {
    this.material.uniforms.uScale.value =
      pixelHeight / (2 * Math.tan((fovDegrees * Math.PI) / 360));
  }

  /** A puff at a foot. power: 0.5 for a step, 2 for a fall. */
  puff(x: number, z: number, power = 1): void {
    const n = Math.round(6 + power * 6);
    for (let i = 0; i < n; i++) {
      const a = this.random() * Math.PI * 2;
      const v = (0.15 + this.random() * 0.35) * power;
      this.spawn(
        x + Math.cos(a) * 0.08,
        0.03 + this.random() * 0.05,
        z + Math.sin(a) * 0.08,
        Math.cos(a) * v + 0.12,
        0.16 + this.random() * 0.3 * power,
        Math.sin(a) * v,
        0.12 + this.random() * 0.16 * power,
        0.42 + this.random() * 0.25,
        0.9 + this.random() * 0.9,
      );
    }
  }

  private spawn(...v: number[]): void {
    const i = this.next;
    this.next = (this.next + 1) % MAX;
    this.position.set(v.slice(0, 3), i * 3);
    this.velocity.set(v.slice(3, 6), i * 3);
    this.size[i] = v[6];
    this.strength[i] = v[7];
    this.life[i] = this.span[i] = v[8];
    this.look[i * 3 + 2] = this.random() * 6.28;
  }

  update(dt: number): void {
    // thin haze that the wind lifts off the road
    this.drift += dt * 6;
    while (this.drift > 1) {
      this.drift -= 1;
      const at = new THREE.Vector3(
        (this.random() - 0.5) * 3.4,
        0.04 + this.random() * 0.08,
        (this.random() - 0.5) * 44,
      ).applyMatrix4(this.road);
      this.spawn(
        ...at.toArray(),
        0.3 + this.random() * 0.35,
        0.03,
        0.1,
        0.22 + this.random() * 0.2,
        0.1,
        3.5 + this.random() * 2,
      );
    }
    const drag = Math.exp(-1.6 * dt);
    for (let i = 0; i < MAX; i++) {
      if (this.life[i] <= 0) {
        this.look[i * 3 + 1] = 0;
        continue;
      }
      this.life[i] -= dt;
      const t = 1 - Math.max(0, this.life[i]) / this.span[i];
      for (let k = 0; k < 3; k++)
        this.position[i * 3 + k] += this.velocity[i * 3 + k] * dt;
      if (this.span[i] < 3) {
        this.velocity[i * 3] = (this.velocity[i * 3] - 0.15) * drag + 0.15;
        this.velocity[i * 3 + 1] *= drag;
        this.velocity[i * 3 + 2] *= drag;
      }
      this.look[i * 3] = this.size[i] * (1 + t * 2.6);
      this.look[i * 3 + 1] =
        this.strength[i] * Math.min(1, t * 9) * (1 - t) ** 1.4;
    }
    const g = this.points.geometry;
    g.attributes.position.needsUpdate = true;
    g.attributes.look.needsUpdate = true;
  }

  dispose(): void {
    this.points.geometry.dispose();
    this.material.dispose();
  }
}
