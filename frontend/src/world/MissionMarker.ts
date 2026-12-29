import * as THREE from "three";

const RADIUS = 0.5;
/** Whoever comes so near to a signal, in metres, does not have to step into it any more. */
const NEAR = 1.5;
const RED = new THREE.Color("#ff2a1c");

/**
 * The red signal on the ground: whoever steps into it starts what waits there,
 * a mission or a service in a shop.
 */
export class MissionMarker {
  readonly root = new THREE.Group();
  private readonly time = { value: 0 };
  /** It grows from nothing, so one that nobody wants yet is never seen. */
  private readonly strength = { value: 0 };
  private readonly bright = { value: 1 };
  private readonly arrow: THREE.Mesh;
  /** The letter of a mission, over the arrow. */
  private sign: THREE.Sprite | null = null;
  private written: string | null = null;
  /** One comes from farther away; after use one has to go away before it works again... */
  private armed = false;
  /** ...or at least out of its ring, and then right into it. */
  private ringArmed = true;
  private on = true;
  /** Words over the arrow instead of a letter are smaller, so that they fit. */
  private wide = 1;
  /** So near one has to come, in metres; on a bicycle one does not meet the middle. */
  reach = NEAR;
  /** Its arrow hangs so high; a bigger signal has it lower, so that one still sees it. */
  high = 1.95;

  constructor(at: THREE.Vector3, letter?: string) {
    this.root.position.copy(at);
    const paint = new THREE.MeshBasicMaterial({ color: RED, toneMapped: false });
    const light = new THREE.Mesh(
      new THREE.CylinderGeometry(RADIUS, RADIUS, 1.5, 48, 1, true),
      this.glow(/* glsl */ `
        float up = vUv.y;
        a = pow(1.0 - up, 2.2) * 0.62;
        a += smoothstep(0.05, 0.0, up) * 0.5;
        // waves of light that climb
        a *= 0.8 + 0.35 * sin(up * 16.0 - uTime * 4.0);`),
    );
    light.position.y = 0.75;
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(RADIUS * 3.2, RADIUS * 3.2),
      this.glow(/* glsl */ `
        float r = length(vUv - 0.5) * 3.2;
        a = smoothstep(0.07, 0.0, abs(r - 1.0)) * 0.95;
        a += smoothstep(1.0, 0.2, r) * 0.22;
        a += smoothstep(1.6, 1.0, r) * step(1.0, r) * 0.22;
        // a ring that runs outwards
        float run = fract(uTime * 0.6);
        a += smoothstep(0.06, 0.0, abs(r - run)) * (1.0 - run) * 0.5;`),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = 0.012;
    this.arrow = new THREE.Mesh(
      new THREE.ConeGeometry(0.13, 0.26, 4).rotateX(Math.PI),
      paint,
    );
    this.arrow.onBeforeRender = (renderer) => {
      paint.color.copy(RED).multiplyScalar(MissionMarker.dim(renderer));
    };
    ground.onBeforeRender = light.onBeforeRender = (renderer) => {
      this.bright.value = MissionMarker.dim(renderer);
    };
    for (const mesh of [light, ground]) mesh.renderOrder = 6;
    this.root.add(light, ground, this.arrow);
    this.letter = letter ?? null;
    this.update(0);
  }

  /** The mission that needs this place now; null = none. */
  set letter(letter: string | null) {
    if (letter === this.written) return;
    this.written = letter;
    this.sign?.removeFromParent();
    this.sign?.material.map?.dispose();
    this.sign?.material.dispose();
    this.wide = letter && letter.length > 3 ? 3.4 : 1;
    this.sign = letter ? MissionMarker.badge(letter, this.wide) : null;
    if (this.sign) this.root.add(this.sign);
  }

  /** A red disc with a letter, or a red sign with a word, that always looks at the camera. */
  private static badge(letter: string, wide: number): THREE.Sprite {
    const canvas = document.createElement("canvas");
    canvas.height = 128;
    canvas.width = 128 * wide;
    const c = canvas.getContext("2d")!;
    c.beginPath();
    c.roundRect(7, 7, 128 * wide - 14, 114, 57);
    c.fillStyle = "#c2170d";
    c.fill();
    c.lineWidth = 7;
    c.strokeStyle = "#ffe2a8";
    c.stroke();
    c.fillStyle = "#fff";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.font = '700 74px "Hind Siliguri", sans-serif';
    c.fillText(letter, 64 * wide, 71);
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    const material = new THREE.SpriteMaterial({ map, toneMapped: false });
    const sign = new THREE.Sprite(material);
    sign.onBeforeRender = (renderer) => {
      material.color.setScalar(MissionMarker.dim(renderer));
    };
    return sign;
  }

  /** With effects the whole picture gets its brightness later; the signal stays as it is. */
  private static dim(renderer: THREE.WebGLRenderer): number {
    return renderer.getRenderTarget() ? 0.95 / renderer.toneMappingExposure : 1;
  }

  private glow(alpha: string): THREE.ShaderMaterial {
    return new THREE.ShaderMaterial({
      uniforms: { uTime: this.time, uStrength: this.strength, uBright: this.bright },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        varying vec2 vUv; uniform float uTime, uStrength, uBright;
        void main() {
          float a = 0.0;
          ${alpha}
          gl_FragColor = vec4(vec3(1.0, 0.09, 0.05) * uBright, clamp(a, 0.0, 1.0) * uStrength);
        }`,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
  }

  /** One can step into it now. */
  get shown(): boolean {
    return this.on;
  }

  /** Another signal is near, and more important: for this one he has to step into the ring. */
  narrow = false;

  /** A film or a fight goes on: nobody sees the signal or steps into it. */
  set hushed(on: boolean) {
    // the film may leave him beside it: that alone does not mean that he wants to go in
    if (this.quiet && !on) this.armed = this.ringArmed = false;
    this.quiet = on;
  }
  private quiet = false;

  set visible(on: boolean) {
    // it may appear right where he stands: then he first has to go away and come back
    if (on && !this.on) this.armed = this.ringArmed = false;
    this.on = on;
  }

  /** True once, at the moment someone comes. open = there is no wall between him and the signal. */
  entered(who: THREE.Vector3, open: () => boolean = () => true): boolean {
    const d = Math.hypot(
      who.x - this.root.position.x,
      who.z - this.root.position.z,
    );
    if (d > this.reach + 0.15) this.armed = true;
    if (d > RADIUS * 1.5) this.ringArmed = true;
    if (!this.on || this.quiet) return false;
    const near = this.armed && !this.narrow && d <= this.reach;
    const inside = this.ringArmed && d <= RADIUS;
    if (!(near && open()) && !inside) return false;
    this.armed = this.ringArmed = false;
    return true;
  }

  update(dt: number): void {
    this.time.value += dt;
    this.strength.value = THREE.MathUtils.damp(
      this.strength.value,
      this.on && !this.quiet ? 1 : 0,
      6,
      dt,
    );
    this.root.visible = this.strength.value > 0.02;
    this.arrow.scale.setScalar(this.strength.value);
    this.arrow.position.y = this.high + Math.sin(this.time.value * 3) * 0.07;
    this.arrow.rotation.y += dt * 1.8;
    this.sign?.scale.set(this.wide, 1, 1).multiplyScalar(this.strength.value * 0.3);
    this.sign?.position.set(0, this.arrow.position.y + 0.36, 0);
  }

  dispose(): void {
    this.sign?.material.map?.dispose();
    this.sign?.material.dispose();
    this.root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
    });
  }
}
