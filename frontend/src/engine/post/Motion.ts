import * as THREE from "three";

/** Below this speed of the camera everything is sharp, from the second one on it is fully blurred, in metres per second. */
const SPEED = { from: 3, full: 9.5 };
/** The shutter is open for this part of the time between two pictures of a film camera, in seconds. */
const OPEN = 0.5 / 24;
/** The eye jumps so far only when a film goes on with another shot. */
const CUT = 1.6;

/**
 * Behind a rider the road runs past: what the camera moves by gets blurred along its way.
 * He himself, and everything nearer than he is, stays sharp.
 */
export const BLUR = /* glsl */ `
  uniform mat4 uBefore;  // from a point before the eye to where it was in the last picture
  uniform vec2 uBlur;    // how strongly, and how near things stay sharp
  vec3 moved(vec3 c, vec2 uv, float turn) {
    float z = away(uv);
    float part = uBlur.x * smoothstep(uBlur.y, uBlur.y + 1.6, z);
    if (part <= 0.0) return c;
    vec4 was = uBefore * vec4(pointAt(uv), 1.0);
    vec2 way = (uv - (was.xy / was.w * 0.5 + 0.5)) * part;
    way *= min(1.0, 0.022 / max(length(way), 1e-5));
    float all = 1.0;
    for (int i = 0; i < 6; i++) {
      vec2 at = uv + way * ((float(i) + turn) / 6.0 - 0.5);
      float w = step(uBlur.y, away(at));
      c += texture2D(tPicture, at).rgb * w;
      all += w;
    }
    return c / all;
  }`;

/** Remembers where the camera was. */
export class Motion {
  /** From before the eye now to the last picture. */
  readonly before = new THREE.Matrix4();
  /** 0 = sharp. */
  strength = 0;
  /** The camera has jumped to another place. */
  cut = true;
  private readonly last = new THREE.Matrix4();
  private readonly eye = new THREE.Vector3();
  private readonly now = new THREE.Vector3();

  update(camera: THREE.PerspectiveCamera, dt: number): void {
    this.now.setFromMatrixPosition(camera.matrixWorld);
    const far = this.now.distanceTo(this.eye);
    this.cut = far > CUT || dt > 0.4;
    const speed = dt > 0 ? far / dt : 0;
    const share = this.cut ? 0 : THREE.MathUtils.smoothstep(speed, SPEED.from, SPEED.full);
    // on a slow computer the camera goes farther between two pictures, but the shutter is as quick
    this.strength = dt > 0 ? share * Math.min(1, OPEN / dt) : 0;
    this.before.multiplyMatrices(this.last, camera.matrixWorld);
    this.last.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.eye.copy(this.now);
  }
}
