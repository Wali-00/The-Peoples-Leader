import * as THREE from "three";

/** How strongly the edge of a body shines: by day less than against a low sun or under the moon. */
export const rim = { value: 0.5 };

/** Metres towards the light where the shadow is looked up: a head does not take its own edge away. */
const CLEAR = 0.45;

const lit = new WeakSet<THREE.Material>();

/**
 * Light from behind catches the edge of hair, shoulders and arms, so that people stand out
 * from a dark background, as in a film where a lamp is hidden behind the actor. It comes
 * from the real sun or moon, and only where nothing stands before it.
 */
export function rimLit(material: THREE.Material): void {
  if (lit.has(material)) return;
  lit.add(material);
  const before = material.onBeforeCompile;
  const key = material.customProgramCacheKey.call(material);
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    // a copy of such a material brings this with it
    if (shader.fragmentShader.includes("uRim")) return;
    shader.uniforms.uRim = rim;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${COORD}`)
      .replace(
        "#include <shadowmap_vertex>",
        /* glsl */ `#include <shadowmap_vertex>
        #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
          vRimShadow = vDirectionalShadowCoord[ 0 ];
          vRimShadow.z -= ${CLEAR} * length(vec3(directionalShadowMatrix[0][0].z, directionalShadowMatrix[0][1].z, directionalShadowMatrix[0][2].z));
        #endif`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\nuniform float uRim;\n${COORD}`)
      .replace("#include <lights_fragment_maps>", `#include <lights_fragment_maps>\n${RIM}`);
  };
  material.customProgramCacheKey = () => `rim|${key}`;
  material.needsUpdate = true;
}

const COORD = /* glsl */ `
  #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
    varying vec4 vRimShadow;
  #endif`;

const RIM = /* glsl */ `
  #if defined( RE_Direct ) && NUM_DIR_LIGHTS > 0
  {
    vec3 rimWay = directionalLights[0].direction;
    float edge = pow(1.0 - saturate(dot(geometryNormal, geometryViewDir)), 3.0);
    // from behind him, and on the side that looks towards it
    float back = smoothstep(0.35, -0.75, dot(geometryViewDir, rimWay)) * smoothstep(-0.35, 0.45, dot(geometryNormal, rimWay));
    if (edge * back * uRim > 0.004) {
      float free = 1.0;
      #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
        if (receiveShadow) free = getShadow(directionalShadowMap[0], directionalLightShadows[0].shadowMapSize, directionalLightShadows[0].shadowIntensity,
          directionalLightShadows[0].shadowBias, directionalLightShadows[0].shadowRadius, vRimShadow);
      #endif
      vec3 sunColor = directionalLights[0].color;
      #if NUM_DIR_LIGHTS > 1
        sunColor += directionalLights[1].color; // see SunLight: one of them carries the colour
      #endif
      // a little of it only glances off; dark hair stays dark
      vec3 through = mix(diffuseColor.rgb, vec3(1.0), 0.16);
      reflectedLight.directDiffuse += sunColor * through * edge * back * free * uRim * RECIPROCAL_PI;
    }
  }
  #endif`;
