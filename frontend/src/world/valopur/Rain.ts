import * as THREE from "three";
import { LandPaint } from "./LandPaint";

/** The rain falls in a box round the eye, in metres; what leaves it on one side comes in on the other. */
const BOX = { wide: 26, high: 13 };
const DROPS = 5200;
const SPLASHES = 520;
/** How far a splash is seen. */
const NEAR = 11;

const LIGHT = /* glsl */ `
  uniform float uFlash;
  uniform vec4 uLamp;
  uniform float uDay;
  vec3 lightOf(vec3 at) {
    vec3 to = uLamp.xyz - at;
    return vec3(0.13, 0.15, 0.185) + vec3(0.36, 0.38, 0.4) * uDay + vec3(0.5, 0.56, 0.7) * uFlash + vec3(1.0, 0.6, 0.28) * uLamp.w * 2.4 / (1.0 + dot(to, to) * 0.5);
  }`;

/** Falling streaks and small splashes on the ground. Under roofs it is dry. */
export class Rain {
  readonly root = new THREE.Group();
  private readonly uniforms: Record<string, THREE.IUniform>;
  private readonly slant = new THREE.Vector3(2.6, -15.5, 1.1);

  /** roofs = the picture of the land; its blue is dark where a roof is. */
  constructor(roofs: { value: THREE.Texture }, flash: { value: number }, lamp: { value: THREE.Vector4 }) {
    this.uniforms = {
      uTime: { value: 0 },
      uEye: { value: new THREE.Vector3() },
      uWay: { value: this.slant },
      uSheet: roofs,
      uCrops: roofs,
      uFlash: flash,
      uLamp: lamp,
      uAmount: { value: 1 },
      uDay: { value: 0 },
    };
    const material = (vertexShader: string, fragmentShader: string) =>
      new THREE.ShaderMaterial({
        vertexShader,
        fragmentShader,
        uniforms: this.uniforms,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
    this.root.add(
      many(DROPS, material(STREAK, STREAK_COLOR)),
      many(SPLASHES, material(SPLASH, SPLASH_COLOR)),
    );
    this.root.visible = false;
  }

  /** amount = 0..1; day: the grey light of the sky is on the drops. */
  update(dt: number, eye: THREE.Vector3, amount: number, day = false): void {
    const { uTime, uEye, uAmount, uDay } = this.uniforms;
    uDay.value = Number(day);
    uTime.value += dt;
    uEye.value.copy(eye);
    uAmount.value = amount;
  }

  dispose(): void {
    for (const mesh of this.root.children as THREE.Mesh<THREE.BufferGeometry, THREE.Material>[]) {
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
  }
}

/** One small upright square for each drop; `own` are four numbers of its own. */
function many(count: number, material: THREE.Material): THREE.Mesh {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0], 3));
  g.setIndex([0, 1, 2, 2, 1, 3]);
  const own = Float32Array.from({ length: count * 4 }, () => Math.random());
  g.setAttribute("own", new THREE.InstancedBufferAttribute(own, 4));
  g.instanceCount = count;
  const mesh = new THREE.Mesh(g, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  return mesh;
}

const STREAK = /* glsl */ `
  uniform float uTime, uAmount;
  uniform vec3 uEye, uWay;
  attribute vec4 own;
  varying float vAlpha;
  varying vec3 vLight;
  varying float vAcross;
  ${LandPaint.GLSL}
  ${LIGHT}
  void main() {
    vec3 box = vec3(${BOX.wide.toFixed(1)}, ${BOX.high.toFixed(1)}, ${BOX.wide.toFixed(1)});
    vec3 way = uWay * (0.85 + 0.3 * own.w);
    vec3 at = own.xyz * box + way * uTime;
    vec3 low = uEye - box * vec3(0.5, 0.42, 0.5);
    at = low + mod(at - low, box);
    vec3 eye = uEye - at;
    float away = length(eye);
    // it is dry below a roof and inside a house
    float roof = texture2D(uSheet, sheetAt(at.xz)).b;
    float dry = step(0.2, roof) * step(at.y, 5.0);
    vec3 side = normalize(cross(way, eye));
    // far drops are drawn wider, else they are thinner than a point of the screen
    float wide = 0.0022 + away * 0.00055;
    at += side * position.x * wide + normalize(way) * position.y * (0.32 + 0.3 * own.w);
    vAcross = position.x;
    vAlpha = (1.0 - dry) * smoothstep(0.5, 1.8, away) * (1.0 - smoothstep(8.0, 13.0, away)) * step(own.w, uAmount) * 0.4;
    vLight = lightOf(at);
    gl_Position = vAlpha < 0.004 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(at, 1.0);
  }`;

const STREAK_COLOR = /* glsl */ `
  varying float vAlpha, vAcross;
  varying vec3 vLight;
  void main() {
    gl_FragColor = vec4(vLight, vAlpha * (1.0 - vAcross * vAcross));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

const SPLASH = /* glsl */ `
  uniform float uTime, uAmount;
  uniform vec3 uEye;
  attribute vec4 own;
  varying vec2 vAt;
  varying float vAge, vAlpha;
  varying vec3 vLight;
  ${LandPaint.GLSL}
  ${LIGHT}
  float rand(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  void main() {
    float beat = uTime * (3.2 + own.z) + own.w * 9.0;
    vAge = fract(beat);
    // with every beat it falls somewhere else
    vec2 spot = vec2(rand(own.xy + floor(beat)), rand(own.yx + floor(beat) * 1.7)) - 0.5;
    vec3 at = vec3(uEye.x + spot.x * ${(NEAR * 2).toFixed(1)}, 0.012, uEye.z + spot.y * ${(NEAR * 2).toFixed(1)});
    float dry = step(0.2, texture2D(uSheet, sheetAt(at.xz)).b);
    float away = distance(uEye, at);
    vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), uEye - at));
    float size = 0.035 + 0.045 * vAge;
    at += side * position.x * size;
    at.y += position.y * size * 1.3;
    vAt = position.xy;
    vAlpha = (1.0 - dry) * (1.0 - vAge) * 0.55 * (1.0 - smoothstep(6.0, ${NEAR.toFixed(1)}, away)) * step(own.w, uAmount);
    vLight = lightOf(at);
    gl_Position = vAlpha < 0.01 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(at, 1.0);
  }`;

const SPLASH_COLOR = /* glsl */ `
  varying vec2 vAt;
  varying float vAge, vAlpha;
  varying vec3 vLight;
  void main() {
    // a small crown: thin drops that fly apart
    float ring = length(vec2(vAt.x, vAt.y * 1.2 - 0.1));
    float rays = 0.5 + 0.5 * sin(atan(vAt.x, vAt.y + 0.15) * 11.0);
    float crown = smoothstep(0.24, 0.0, abs(ring - 0.35 - vAge * 0.5)) * rays;
    gl_FragColor = vec4(vLight, vAlpha * crown);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;
