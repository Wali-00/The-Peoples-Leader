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
void main() {
  vec3 d = normalize(vDir);
  float h = max(d.y, 0.0);
  vec3 sky = mix(vec3(0.36, 0.60, 0.88), vec3(0.045, 0.19, 0.58), pow(smoothstep(0.0, 0.75, h), 0.55));
  sky = mix(sky, vec3(0.70, 0.82, 0.90), exp(-h * 14.0) * 0.7);
  float s = max(dot(d, uSun), 0.0);
  sky += vec3(1.0, 0.92, 0.78) * (pow(s, 9.0) * 0.10 + pow(s, 180.0) * 0.5 + smoothstep(0.9994, 0.9997, s) * 20.0);
  vec2 uv = d.xz / (d.y + 0.16) * 1.05 + vec2(uTime * 0.0035, 0.0) + vec2(2.3, 0.4);
  float c = cloud(uv) * smoothstep(0.02, 0.16, d.y);
  float lit = clamp(0.62 + (cloud(uv) - cloud(uv + uSun.xz * 0.10)) * 1.1, 0.0, 1.0);
  vec3 col = mix(vec3(0.72, 0.80, 0.92), vec3(1.7, 1.66, 1.6), lit);
  vec3 seen = mix(sky, col, c * 0.88);
  gl_FragColor = vec4(mix(seen, dot(seen, vec3(0.3, 0.5, 0.2)) * vec3(1.16, 1.12, 1.02), uNeutral), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** A clear blue midday sky with a few drifting clouds, drawn by a shader. */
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

  /** Soft light from the sky for every material in the scene. */
  bakeLight(renderer: THREE.WebGLRenderer): THREE.Texture {
    const scene = new THREE.Scene();
    const sky = new THREE.Mesh(this.mesh.geometry, this.material);
    sky.scale.setScalar(50);
    // Light bounced up from fields and earth.
    const ground = new THREE.Mesh(
      new THREE.CircleGeometry(49, 32),
      new THREE.MeshBasicMaterial({ color: "#8a7a50" }),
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
