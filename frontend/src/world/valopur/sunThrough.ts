import type * as THREE from "three";

type Shader = Parameters<THREE.Material["onBeforeCompile"]>[0];

/**
 * Leaves and blades are thin: the sun shines through them, most of all when one looks
 * towards it. For Lambert materials.
 */
export function sunThrough(shader: Shader, strength: number): void {
  shader.fragmentShader = shader.fragmentShader.replace(
    "#include <lights_fragment_begin>",
    /* glsl */ `#include <lights_fragment_begin>
    {
      float facing = saturate(dot(geometryViewDir, -directLight.direction));
      float behind = saturate(0.55 - 0.45 * dot(geometryNormal, directLight.direction));
      vec3 through = diffuseColor.rgb * vec3(1.15, 1.25, 0.55);
      reflectedLight.directDiffuse += directLight.color * through * RECIPROCAL_PI
        * (behind * 0.55 + pow(facing, 3.0) * 0.9) * ${strength.toFixed(2)};
    }`,
  );
}
