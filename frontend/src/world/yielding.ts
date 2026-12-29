import * as THREE from "three";

/** So many bodies push leaves aside at once: he, the eye of the camera, and two ends of his boat. */
const BODIES = 4;
const NOBODY = new THREE.Vector4(0, -1000, 0, 0);

/** Where they are: the highest point of each, and w = how wide it is, as a radius. */
const touching = { uTouch: { value: Array.from({ length: BODIES }, () => NOBODY.clone()) } };

/** Somebody comes near the leaves; null = he is not there any more. Leaves follow a little later. */
export function touchLeaves(i: number, top: THREE.Vector3 | null, radius: number, dt: number): void {
  const body = touching.uTouch.value[i];
  if (!top) return void body.copy(NOBODY);
  const { x, y, z } = top;
  // from far away he is simply there
  const jumps = Math.hypot(body.x - x, body.y - y, body.z - z) > 4;
  const k = jumps ? 1 : 1 - Math.exp(-14 * dt);
  body.set(body.x + (x - body.x) * k, body.y + (y - body.y) * k, body.z + (z - body.z) * k, radius);
}

/** One leaf of a plant: which way it hangs, how long it is and how low it comes. The shader turns it as a whole. */
export function markLeaf(leaf: THREE.BufferGeometry, turn: number, long: number): void {
  const { count } = leaf.attributes.position;
  leaf.computeBoundingBox();
  const low = leaf.boundingBox!.min.y;
  const values = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) values.set([Math.cos(turn), -Math.sin(turn), long, low], i * 4);
  leaf.setAttribute("hangs", new THREE.BufferAttribute(values, 4));
}

/** Leaves swing to the side and up when somebody walks into them, instead of going through him. */
export function yielding<M extends THREE.Material>(material: M): M {
  const before = material.onBeforeCompile;
  const key = material.customProgramCacheKey.call(material);
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    shader.uniforms.uTouch = touching.uTouch;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\nattribute vec4 hangs;\nuniform vec4 uTouch[${BODIES}];`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>\n${YIELD}`);
  };
  material.customProgramCacheKey = () => `yielding|${key}`;
  return material;
}

const YIELD = /* glsl */ `
  {
    mat3 own = mat3(instanceMatrix);
    float size = length(own[1]);
    float far = length(transformed.xz);
    float swing = 0.0, lift = 0.0;
    for (int i = 0; i < ${BODIES}; i++) {
      vec4 body = uTouch[i];
      if (body.w <= 0.0) continue;
      // as the plant sees him
      vec3 at = transpose(own) * (body.xyz - instanceMatrix[3].xyz) / (size * size);
      float wide = body.w / size;
      float away = max(length(at.xz), 0.05);
      // he touches only leaves that are as long as this, and hang so low
      float near = (1.0 - smoothstep(hangs.z * 0.8, hangs.z + wide, away)) * smoothstep(hangs.w - 0.1, hangs.w + 0.15, at.y);
      if (near <= 0.0) continue;
      vec2 to = at.xz / away;
      // the angle from him to the leaf, and how much room both need
      float off = atan(hangs.x * to.y - hangs.y * to.x, dot(hangs.xy, to));
      float room = asin(min(0.92, (wide + 0.36) / away));
      float lacks = max(0.0, 1.0 - abs(off) / room) * near;
      // a leaf right before him cannot decide for a side: it goes up over his head
      swing -= room * lacks * off / sqrt(off * off + 0.02);
      lift = max(lift, lacks * max(0.0, at.y + 0.2 - hangs.w) * 0.8);
    }
    swing = clamp(swing, -1.3, 1.3) * smoothstep(0.0, 0.5, far);
    float c = cos(swing), s = sin(swing);
    transformed.xz = vec2(c * transformed.x - s * transformed.z, s * transformed.x + c * transformed.z);
    transformed.y += lift * smoothstep(0.1, 0.9, far) * (1.0 + 0.25 * far);
  }`;
