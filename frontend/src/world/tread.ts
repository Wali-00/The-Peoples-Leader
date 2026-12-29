import * as THREE from "three";

type Shader = Parameters<THREE.Material["onBeforeCompile"]>[0];

/** Where he stands and where he has just been; then the people and wheels nearest to him. */
const TRAIL = 5;
const OTHERS = 3;
const ALL = TRAIL + OTHERS;
/** Metres between two points of his trail. */
const STEP = 0.55;
/** Seconds until the grass has got up again. */
const RISES = 5;
/** Half as wide is the ground that somebody presses down. */
const WIDE = 0.42;

/** x, y, z of a foot and how far round it the grass gives way; 0 = nobody. */
const feet = { uTread: { value: Array.from({ length: ALL }, () => new THREE.Vector4()) } };

export const TREAD = /* glsl */ `
  uniform vec4 uTread[${ALL}];
  // blades bend away from feet and lie flat under them; tall = 0 at the root, 1 at the tip
  vec3 tread(vec3 at, vec3 root, float tall) {
    for (int i = 0; i < ${ALL}; i++) {
      vec4 foot = uTread[i];
      vec2 d = root.xz - foot.xz;
      float l = dot(d, d);
      if (foot.w <= 0.0 || l > foot.w * foot.w || abs(root.y - foot.y) > 0.8) continue;
      l = sqrt(l) + 1e-3;
      float down = 1.0 - smoothstep(foot.w * 0.25, foot.w, l);
      at.xz += d / l * down * tall * ${(WIDE * 0.62).toFixed(2)};
      at.y -= (at.y - root.y) * down * min(0.8, 0.12 / max(at.y - root.y, 0.05) * tall + 0.25);
    }
    return at;
  }`;

/** Gives a program the feet; its text has to contain TREAD. */
export function treading(shader: Shader): void {
  shader.uniforms.uTread = feet.uTread;
}

/** Everybody who presses grass down: the hero with his trail, and others near him. */
export class Treading {
  private readonly ages = new Array<number>(TRAIL).fill(RISES);
  private next = 1;

  update(dt: number, hero: THREE.Vector3, others: readonly THREE.Vector3[]): void {
    const spots = feet.uTread.value;
    const [now] = spots;
    const last = spots[this.next === 1 ? TRAIL - 1 : this.next - 1];
    if (Math.hypot(hero.x - last.x, hero.z - last.z) > STEP) {
      spots[this.next].set(hero.x, hero.y, hero.z, WIDE);
      this.ages[this.next] = 0;
      this.next = (this.next % (TRAIL - 1)) + 1;
    }
    now.set(hero.x, hero.y, hero.z, WIDE);
    for (let i = 1; i < TRAIL; i++) {
      this.ages[i] += dt;
      const flat = 1 - this.ages[i] / RISES;
      spots[i].w = flat > 0 ? WIDE * (0.35 + 0.65 * flat) : 0;
    }
    for (let i = 0; i < OTHERS; i++) {
      const at = others[i];
      if (at) spots[TRAIL + i].set(at.x, at.y, at.z, WIDE);
      else spots[TRAIL + i].w = 0;
    }
  }

  dispose(): void {
    for (const spot of feet.uTread.value) spot.w = 0;
  }
}
