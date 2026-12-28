import type * as THREE from "three";

/**
 * How the pictures of a surface are named, by their endings:
 * none = its colour, _n = its bumps, _m = what light does on it (red: shade in the gaps,
 * green: how rough, blue: how much bare metal). The grounds have their height in the
 * fourth channel of the colour instead, because their shader already reads many pictures.
 */
export const isColour = (name: string): boolean => !/_[nm]$/.test(name);

/** Every point of the surface is as rough, as metallic and as shaded as in reality. */
export function wear(material: THREE.MeshStandardMaterial, light: THREE.Texture, metal = 0): void {
  material.roughnessMap = material.aoMap = light;
  material.roughness = 1;
  material.metalness = metal;
  if (metal > 0) material.metalnessMap = light;
}

/** For ground shaders: light and bumps that follow from the height of stones, blades and clods. */
export const GROUND_HEIGHT = /* glsl */ `
  // the pictures keep the height between 0.3 and 1
  float gHigh(float a) { return clamp((a - 0.3) / 0.7, 0.0, 1.0); }
  // where two grounds meet, the higher one stays on top
  float gOver(float part, float upper, float lower) {
    return smoothstep(0.3, 0.7, part + (gHigh(upper) - gHigh(lower)) * 0.55 * (1.0 - abs(part * 2.0 - 1.0)));
  }
  // slope of the height picture
  vec2 gSlope(sampler2D ground, vec2 uv, float here) {
    const float e = 1.5 / 1024.0;
    return vec2(here - texture2D(ground, uv + vec2(e, 0.0)).a, here - texture2D(ground, uv + vec2(0.0, e)).a);
  }`;
