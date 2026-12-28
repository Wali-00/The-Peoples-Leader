import * as THREE from "three";

const VERTEX = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.0);
  gl_Position = p.xyww;
}`;

const FRAGMENT = /* glsl */ `
varying vec3 vDir;
uniform vec3 uSun;
uniform float uTime;
uniform float uNeutral;
uniform float uNight;
uniform float uEvening;
uniform float uStorm;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 6; i++) { v += a * vnoise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= 0.5; }
  return v;
}
float cloud(vec2 p) {
  float big = vnoise(p * 0.55 + 3.7);
  return smoothstep(0.52, 0.80, fbm(p * 1.5) + (big - 0.55) * 0.55);
}
float hash3(vec3 p) { p = fract(p * vec3(127.1, 311.7, 74.7)); p += dot(p, p.yzx + 19.19); return fract((p.x + p.y) * p.z); }
// stars, a nearly full moon where the sun stands by day, and thin clouds that it lights
vec3 night(vec3 d, float h) {
  vec3 sky = mix(vec3(0.040, 0.066, 0.130), vec3(0.010, 0.020, 0.058), pow(smoothstep(0.0, 0.75, h), 0.55));
  sky += vec3(0.030, 0.036, 0.046) * exp(-h * 9.0);
  float s = max(dot(d, uSun), 0.0);
  vec3 cell = floor(d * 80.0);
  float star = hash3(cell);
  vec3 middle = (cell + 0.5 + (vec3(hash3(cell + 3.0), hash3(cell + 7.0), hash3(cell + 11.0)) - 0.5) * 0.6) / 80.0;
  float size = 0.0011 + 0.0013 * fract(star * 71.0);
  float spark = 1.0 - smoothstep(size * 0.3, size, length(d - normalize(middle)));
  float twinkle = 0.75 + 0.25 * sin(uTime * (1.5 + 3.0 * fract(star * 13.0)) + star * 90.0);
  vec3 stars = mix(vec3(0.75, 0.84, 1.0), vec3(1.0, 0.86, 0.68), fract(star * 37.0)) * spark * step(0.93, star) * twinkle * (0.35 + fract(star * 53.0) * 1.1);
  stars *= smoothstep(0.03, 0.28, h) * (1.0 - smoothstep(0.90, 0.995, s) * 0.85);
  vec2 uv = d.xz / (d.y + 0.16) * 0.9 + vec2(uTime * 0.004, 0.0) + vec2(5.3, 1.4);
  float c = cloud(uv) * smoothstep(0.02, 0.2, d.y) * 0.8;
  float close = pow(s, 14.0);
  vec3 cover = mix(vec3(0.050, 0.066, 0.105), vec3(0.42, 0.47, 0.56), close * (1.0 - c * 0.5));
  vec3 col = sky + stars;
  col += vec3(0.62, 0.74, 1.0) * (pow(s, 24.0) * 0.045 + pow(s, 420.0) * 0.30);
  // the disc with its dark seas
  vec3 side = normalize(cross(uSun, vec3(0.0, 1.0, 0.0)));
  vec2 on = vec2(dot(d, side), dot(d, cross(side, uSun))) / 0.0165;
  float disc = 1.0 - smoothstep(0.94, 1.0, length(on));
  float seas = smoothstep(0.42, 0.68, fbm(on * 1.25 + 4.2));
  vec3 moon = vec3(2.9, 2.82, 2.55) * (1.0 - 0.42 * seas) * (1.0 - 0.16 * dot(on, on));
  col = mix(col, moon, disc * step(0.0, dot(d, uSun)));
  return mix(col, cover, c * (1.0 - disc * 0.45));
}
void main() {
  vec3 d = normalize(vDir);
  float h = max(d.y, 0.0);
  if (uNight > 0.5) {
    gl_FragColor = vec4(night(d, h), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    return;
  }
  vec3 sky = mix(vec3(0.36, 0.60, 0.88), vec3(0.045, 0.19, 0.58), pow(smoothstep(0.0, 0.75, h), 0.55));
  sky = mix(sky, vec3(0.70, 0.82, 0.90), exp(-h * 14.0) * 0.7);
  float s = max(dot(d, uSun), 0.0);
  // in the evening the lower part of the sky is golden, most of all below the sun
  float toSun = 0.5 + 0.5 * dot(normalize(d.xz + 1e-4), normalize(uSun.xz));
  vec3 gold = mix(vec3(0.86, 0.62, 0.50), vec3(1.25, 0.72, 0.32), toSun * toSun);
  sky = mix(sky, mix(vec3(0.20, 0.30, 0.56), gold, exp(-h * 3.2)), uEvening);
  sky += vec3(1.0, 0.92, 0.78) * (pow(s, 9.0) * 0.10 + pow(s, 180.0) * 0.5 + smoothstep(0.9994, 0.9997, s) * 20.0);
  vec2 uv = d.xz / (d.y + 0.16) * 1.05 + vec2(uTime * 0.0035, 0.0) + vec2(2.3, 0.4);
  float c = cloud(uv) * smoothstep(0.02, 0.16, d.y);
  float lit = clamp(0.62 + (cloud(uv) - cloud(uv + uSun.xz * 0.10)) * 1.1, 0.0, 1.0);
  vec3 col = mix(vec3(0.72, 0.80, 0.92), vec3(1.7, 1.66, 1.6), lit);
  col = mix(col, mix(vec3(0.62, 0.47, 0.52), vec3(1.75, 1.12, 0.72), lit), uEvening);
  vec3 seen = mix(sky, col, c * 0.88);
  // before a storm heavy clouds come up from the river in the east and close the sky
  float edge = dot(normalize(d.xz + 1e-4), vec2(0.85, -0.53)) * 0.55 + 0.55;
  float cover = smoothstep(1.05, 0.45, 1.6 - uStorm * 1.35 - edge * 0.5 + (fbm(uv * 1.3) - 0.5) * 0.5);
  float heavy = fbm(uv * 0.9 + vec2(uTime * 0.012, 0.0));
  vec3 dark = mix(vec3(0.085, 0.105, 0.135), vec3(0.34, 0.37, 0.41), smoothstep(0.25, 0.85, heavy));
  dark = mix(dark, vec3(0.36, 0.40, 0.42), exp(-h * 9.0) * 0.65);
  seen = mix(seen, dark, cover * uStorm);
  gl_FragColor = vec4(mix(seen, dot(seen, vec3(0.3, 0.5, 0.2)) * vec3(1.16, 1.12, 1.02), uNeutral), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** The times of day that the village knows. */
export type Hour = "day" | "evening" | "night";

/** A clear blue midday sky with a few drifting clouds, a golden evening or a moonlit night, drawn by a shader. */
export class Sky {
  readonly mesh: THREE.Mesh;
  private readonly material: THREE.ShaderMaterial;

  constructor(sunDirection: THREE.Vector3) {
    this.material = new THREE.ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      uniforms: {
        uSun: { value: sunDirection.clone().normalize() },
        uTime: { value: 0 },
        uNeutral: { value: 0 },
        uNight: { value: 0 },
        uEvening: { value: 0 },
        uStorm: { value: 0 },
      },
      side: THREE.BackSide,
      depthWrite: false,
    });
    this.mesh = new THREE.Mesh(
      new THREE.SphereGeometry(1, 48, 32),
      this.material,
    );
    this.mesh.scale.setScalar(150);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3; // last, so hidden sky costs nothing
  }

  setHour(hour: Hour): void {
    const { uNight, uEvening } = this.material.uniforms;
    uNight.value = hour === "night" ? 1 : 0;
    uEvening.value = hour === "evening" ? 1 : 0;
    this.setStorm(0);
  }

  /** Dark clouds close the sky by day: 0 = as usual, 1 = everywhere. */
  setStorm(part: number): void {
    this.material.uniforms.uStorm.value = part;
  }

  /** The day turns golden little by little: 0 = noon, 1 = late afternoon. */
  setEvening(part: number): void {
    this.material.uniforms.uEvening.value = part;
  }

  /**
   * Soft light from the sky for every material in the scene.
   * earth = what fields and yards throw back.
   */
  bakeLight(renderer: THREE.WebGLRenderer, earth = "#8a7a50"): THREE.Texture {
    const scene = new THREE.Scene();
    const sky = new THREE.Mesh(this.mesh.geometry, this.material);
    sky.scale.setScalar(50);
    // Light bounced up from fields and earth.
    const ground = new THREE.Mesh(
      new THREE.CircleGeometry(49, 32),
      new THREE.MeshBasicMaterial({ color: earth }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -1;
    scene.add(sky, ground);
    // Haze and dust make real shade less blue than the sky itself.
    this.material.uniforms.uNeutral.value = 0.72;
    const pmrem = new THREE.PMREMGenerator(renderer);
    const map = pmrem.fromScene(scene, 0.02, 0.1, 100).texture;
    pmrem.dispose();
    this.material.uniforms.uNeutral.value = 0;
    ground.geometry.dispose();
    ground.material.dispose();
    return map;
  }

  update(time: number): void {
    this.material.uniforms.uTime.value = time;
  }
}
