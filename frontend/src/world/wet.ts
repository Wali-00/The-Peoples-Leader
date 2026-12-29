import * as THREE from "three";

type Shader = Parameters<THREE.Material["onBeforeCompile"]>[0];

/** Seconds of rain until everything is wet, and of dry weather until the puddles are gone. */
const SOAKS = 9;
const DRIES = 260;

/** How wet the rain has made the land: 0 = dry, 1 = puddles everywhere. */
export const rained = { value: 0 };

/** Rain falls or it does not; amount = how wet it will get. */
export function soak(dt: number, amount: number): void {
  const { value } = rained;
  rained.value = amount > value ? Math.min(amount, value + dt / SOAKS) : Math.max(amount, value - dt / DRIES);
}

/** Roofs under the open sky are darker and shine while they are wet. Runs where the program looks up how rough a point is. */
export function getsWet(shader: Shader): void {
  shader.uniforms.uRained = rained;
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", "#include <common>\nuniform float uRained;")
    .replace(
      "#include <roughnessmap_fragment>",
      /* glsl */ `#include <roughnessmap_fragment>
      if (uRained > 0.0) {
        vec3 wetAt = (vec4(-vViewPosition, 0.0) * viewMatrix).xyz + cameraPosition;
        vec3 wetUp = inverseTransformDirection(normalize(vNormal) * (gl_FrontFacing ? 1.0 : -1.0), viewMatrix);
        float wet = uRained * smoothstep(1.9, 2.4, wetAt.y) * smoothstep(0.15, 0.5, wetUp.y);
        diffuseColor.rgb *= 1.0 - 0.36 * wet;
        roughnessFactor *= 1.0 - 0.62 * wet;
      }`,
    );
}
