/** Half the width of the asphalt road. */
export const ASPHALT = 3.6;

/**
 * An old asphalt road with worn white lines, dusty towards its ragged edges.
 * Needs gNoise(). Sets gRoad (1 on the asphalt) and gPaint (1 on the lines).
 */
export const ASPHALT_GLSL = /* glsl */ `
  uniform sampler2D uRoad, uRoadN;
  float gRoad, gPaint;
  // at = metres across the road from its middle, and along it; bright = 1 as in the picture
  vec3 asphalt(vec2 at, vec2 uv, vec3 dirt, float bright) {
    float ax = abs(at.x);
    float side = sign(at.x);
    vec3 stone = mix(texture2D(uRoad, uv).rgb, textureLod(uRoad, uv, 7.0).rgb, 0.4);
    float ragged = (gNoise(vec2(at.y * 1.3, side * 7.0)) - 0.5) * 0.35 + (gNoise(vec2(at.y * 6.0, side * 3.0 + at.x * 3.0)) - 0.5) * 0.16;
    gRoad = 1.0 - smoothstep(-0.05, 0.05, ax - ${ASPHALT.toFixed(2)} + ragged);
    // dust carried onto the road, thicker towards the edges
    float dust = smoothstep(2.4, 3.9, ax + gNoise(at * vec2(1.6, 0.5)) * 1.5) * 0.62;
    dust *= gNoise(at * 3.1) * 0.6 + 0.4;
    // white paint, worn by wheels
    float px = fwidth(at.x) + 0.004;
    float pz = fwidth(at.y) + 0.004;
    float line = 1.0 - smoothstep(0.055, 0.055 + px, abs(ax - 3.12));
    float dash = (1.0 - smoothstep(0.055, 0.055 + px, ax)) * (1.0 - smoothstep(0.9, 0.9 + pz, abs(mod(at.y, 5.4) - 2.7)));
    gPaint = max(line, dash) * smoothstep(0.22, 0.5, gNoise(at * vec2(9.0, 5.0)) * 0.55 + gNoise(at * 31.0) * 0.45) * 0.9;
    vec3 road = mix(stone * bright, vec3(0.62, 0.60, 0.55), gPaint);
    return mix(road, dirt * 1.15, dust);
  }
`;
