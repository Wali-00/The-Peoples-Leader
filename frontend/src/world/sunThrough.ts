import type * as THREE from "three";

type Shader = Parameters<THREE.Material["onBeforeCompile"]>[0];
type Tint = readonly [red: number, green: number, blue: number];

const LEAF: Tint = [1.15, 1.25, 0.55];

/**
 * Leaves and blades are thin: the sun shines through them, most of all when one looks
 * towards it. tint = what it does to their colour: a leaf gets yellow. Cloth keeps its own.
 */
export function sunThrough(shader: Shader, strength: number, tint: Tint = LEAF): void {
  shader.fragmentShader = shader.fragmentShader.replace(
    "#include <lights_fragment_begin>",
    /* glsl */ `#include <lights_fragment_begin>
    {
      float facing = saturate(dot(geometryViewDir, -directLight.direction));
      float behind = saturate(0.55 - 0.45 * dot(geometryNormal, directLight.direction));
      vec3 through = diffuseColor.rgb * vec3(${tint.map((v) => v.toFixed(2)).join(", ")});
      reflectedLight.directDiffuse += directLight.color * through * RECIPROCAL_PI
        * (behind * 0.55 + pow(facing, 3.0) * 0.9) * ${strength.toFixed(2)};
    }`,
  );
}
