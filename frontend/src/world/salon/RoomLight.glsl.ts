/**
 * The light of a shop was worked out beforehand in Blender (light bouncing from
 * wall to wall takes seconds per picture, far too slow for a game).
 * These pieces of shader read that light. Only the sun stays live, with moving shadows.
 */

/** Things that are added before the program of every material of a shop. */
export const ROOM_HEAD = /* glsl */ `
#include <common>
uniform float uOpen;          // brightness of the light under the open sky
uniform vec3 uRoomAt;         // where the shop stands; all the rest is measured from there
uniform vec3 uRoomLow, uRoomHigh; // corners of the room
uniform vec3 uTube;           // middle of the tube light
uniform vec3 uTubeHalf;       // from there to its end
uniform vec3 uDoor;           // the doorway in the front wall: from x to x, height
uniform vec3 uTubeColor;
uniform float uIndoorGain;    // the room is a little brighter than worked out
uniform vec4 uBodies[4];      // people: x, z, size (0 = nobody)
uniform vec3 uToneOut, uToneIn; // white by day; at night the light outside and inside
#define LAMP_SHARE (1.0 - inside)
float roomHash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float roomNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(roomHash(i), roomHash(i + vec2(1, 0)), f.x), mix(roomHash(i + vec2(0, 1)), roomHash(i + vec2(1, 1)), f.x), f.y);
}
// how much of the light a ball takes away from a surface
float ballShade(vec3 p, vec3 n, vec3 at, float r) {
  vec3 d = at - p;
  float l2 = max(dot(d, d), r * r);
  float l = sqrt(l2);
  return 1.0 - clamp(dot(n, d) / l, 0.0, 1.0) * (r * r) / l2;
}
float peopleShade(vec3 p, vec3 n) {
  float s = 1.0;
  for (int i = 0; i < 4; i++) {
    float k = uBodies[i].z;
    if (k <= 0.0) continue;
    vec3 c = vec3(uBodies[i].x, 0.0, uBodies[i].y);
    vec3 d = p - c;
    if (dot(d.xz, d.xz) > 4.0) continue;
    s *= ballShade(p, n, c + vec3(0.0, 0.10, 0.0), 0.15 * k);
    s *= ballShade(p, n, c + vec3(0.0, 0.42, 0.0), 0.15 * k);
    s *= ballShade(p, n, c + vec3(0.0, 0.88, 0.0), 0.20 * k);
    s *= ballShade(p, n, c + vec3(0.0, 1.30, 0.0), 0.23 * k);
  }
  return s;
}
// the shine of the tube light and of the bright doorway on smooth things
float glint(vec3 way, vec3 n, vec3 eye, float rough) {
  vec3 h = normalize(way + eye);
  float a = rough * rough;
  float nh = clamp(dot(n, h), 0.0, 1.0);
  float q = nh * nh * (a * a - 1.0) + 1.0;
  float f = 0.04 + 0.96 * (1.0 - rough) * pow(1.0 - clamp(dot(h, eye), 0.0, 1.0), 5.0);
  return a * a / (3.14159 * q * q) * f * 0.25 * clamp(dot(n, way), 0.0, 1.0);
}`;

/** Replaces the light of the sky on walls and things that never move. */
export const ROOM_LIGHT = /* glsl */ `
float inside = 0.0;
#ifdef USE_LIGHTMAP
  vec3 roomEye = cameraPosition - uRoomAt;
  vec3 roomP = (vec4(-vViewPosition, 0.0) * viewMatrix).xyz + roomEye;
  vec3 roomN = inverseTransformDirection(geometryNormal, viewMatrix);
  vec3 flatN = inverseTransformDirection(nonPerturbedNormal, viewMatrix);
  vec3 eye = normalize(roomEye - roomP);
  vec3 within = step(uRoomLow, roomP) * step(roomP, uRoomHigh);
  inside = within.x * within.y * within.z;
  vec3 baked = texture2D(lightMap, vLightMapUv).rgb * lightMapIntensity;
  // small bumps look towards the light or away from it
  vec3 toLight = mix(vec3(0.0, 1.0, 0.0), normalize(uTube - roomP), inside);
  baked *= clamp(1.0 + dot(roomN - flatN, toLight) * 1.1, 0.45, 1.6);
  baked *= peopleShade(roomP, flatN);
  baked *= mix(uToneOut, uToneIn * uIndoorGain, inside);
  #ifdef TIN
    // The back of the outer sheets: open behind the window, dark above the ceiling.
    if (!gl_FrontFacing) {
      if (roomP.y < 2.3 && abs(roomP.z + 5.5) < 0.1) discard;
      baked *= mix(1.0, 0.05, inside);
    }
  #endif
  irradiance = baked;
  float roomBright = dot(baked, vec3(0.3, 0.59, 0.11)) / uOpen;
  #ifdef USE_ENVMAP
    radiance += getIBLRadiance(geometryViewDir, geometryNormal, material.roughness) * clamp(roomBright, 0.0, 1.1);
  #endif
  if (inside > 0.5) {
    // nearest point of the tube, then the middle of the doorway
    vec3 r = reflect(-eye, roomN);
    float halfLong = length(uTubeHalf);
    vec3 along = uTubeHalf / halfLong;
    float t = clamp(dot(roomP - uTube + r * 1.5, along), -halfLong, halfLong);
    vec3 d = uTube + along * t - roomP;
    float rough = clamp(material.roughness, 0.12, 1.0);
    vec3 shine = uTubeColor * glint(normalize(d), roomN, eye, rough) / max(dot(d, d), 0.3);
    vec3 e = vec3(clamp(roomP.x + r.x * 2.0, uDoor.x, uDoor.y), clamp(roomP.y + r.y * 2.0, 0.2, uDoor.z), 0.0) - roomP;
    shine += vec3(2.6, 2.5, 2.3) * uToneOut * glint(normalize(e), roomN, eye, max(rough, 0.25)) * 1.4 / max(dot(e, e), 0.6);
    // no sun comes in higher than the door; its shadow is not exact enough to say so
    if (roomP.y > uDoor.z + 0.1) reflectedLight.directDiffuse = reflectedLight.directSpecular = vec3(0.0);
    // smooth metal shows the walls around it
    radiance = max(radiance, baked * vec3(0.13, 0.17, 0.15));
    reflectedLight.directSpecular += 0.7 * shine * mix(vec3(1.0), material.specularColorBlended * 12.0, metalnessFactor);
  }
#else
  #include <lights_fragment_maps>
#endif`;

/** People and other moving things take the light that hangs in the air around them. */
export const AIR_HEAD = /* glsl */ `
#include <common>
uniform vec3 uAir[6];         // light from +x -x +y -y +z -z
uniform float uIndoor;        // 0 = the light of the open sky, 1 = the light of the room
uniform float uClosed;        // 1 = in a closed room, where no lamp from outside shines
#define LAMP_SHARE (1.0 - uClosed)
uniform float uOpen;
vec3 airOn(vec3 n) {
  vec3 q = n * n;
  return q.x * (n.x > 0.0 ? uAir[0] : uAir[1])
       + q.y * (n.y > 0.0 ? uAir[2] : uAir[3])
       + q.z * (n.z > 0.0 ? uAir[4] : uAir[5]);
}`;

export const AIR_LIGHT = /* glsl */ `
#include <lights_fragment_maps>
{
  vec3 air = airOn(inverseTransformDirection(geometryNormal, viewMatrix));
  irradiance = mix(irradiance, air, uIndoor);
  #ifdef USE_ENVMAP
    iblIrradiance *= 1.0 - uIndoor;
    radiance *= mix(1.0, min(1.0, dot(air, vec3(0.3, 0.59, 0.11)) / uOpen), uIndoor);
  #endif
}`;

/** Things of one plain colour get old: uneven, and dusty on top. */
export const GRIME = /* glsl */ `
#include <color_fragment>
{
  vec3 p = (vec4(-vViewPosition, 0.0) * viewMatrix).xyz + cameraPosition;
  float a = roomNoise(p.xz * 3.1 + p.y * 2.3) * 0.5 + roomNoise(p.xy * 11.0 + p.z * 7.0) * 0.3 + roomNoise((p.zy + p.x) * 37.0) * 0.2;
  diffuseColor.rgb *= mix(0.62, 1.18, a);
}`;
