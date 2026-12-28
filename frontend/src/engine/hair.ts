import * as THREE from "three";

/** Strands thinner than `from` are not drawn at all, from `to` on they are solid. */
const STRAND = { from: 0.1, to: 0.36 };
/** Metres towards the light where hair looks for shadows: no head is that thick. */
const CLEAR = 0.32;

/** Meshes that are made of strips with strands of hair, by name. */
export const isHair = (name: string): boolean => /^(Hair|Beard|Moustache|Brows)/.test(name);
/** The dark core inside the hair, which has no strands. */
const isCore = (name: string): boolean => /^Cap/.test(name);

const groomed = new WeakSet<THREE.Material>();

/**
 * The hair comes as see-through strips. Drawn like glass they leave a grey cloud round
 * the head, because mist and shade behind them are worked out for the wrong distance.
 * Here every strand is either there or not, with smooth edges, like leaves.
 * Its shadows are looked up a little nearer to the sun: a tree still darkens the hair,
 * but the head and the strips do not throw patches on themselves.
 */
export function groom(mesh: THREE.Mesh): void {
  const strands = isHair(mesh.name);
  if (!strands && !isCore(mesh.name)) return;
  const material = mesh.material as THREE.MeshStandardMaterial;
  if (groomed.has(material)) return;
  groomed.add(material);
  if (strands) {
    material.transparent = false;
    material.depthWrite = true;
    material.alphaTest = STRAND.from;
    material.alphaToCoverage = true;
  }
  const before = material.onBeforeCompile;
  const key = material.customProgramCacheKey.call(material);
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    shader.vertexShader = shader.vertexShader.replace(
      "#include <shadowmap_vertex>",
      /* glsl */ `#include <shadowmap_vertex>
      #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
        #pragma unroll_loop_start
        for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
          vDirectionalShadowCoord[ i ].z -= ${CLEAR} * length( vec3( directionalShadowMatrix[ i ][ 0 ].z, directionalShadowMatrix[ i ][ 1 ].z, directionalShadowMatrix[ i ][ 2 ].z ) );
        }
        #pragma unroll_loop_end
      #endif`,
    );
    if (!strands) return;
    shader.fragmentShader = shader.fragmentShader
      // some strips lie the wrong way round; their light comes from outside all the same
      .replace(
        "#include <normal_fragment_begin>",
        THREE.ShaderChunk.normal_fragment_begin.replace("gl_FrontFacing ? 1.0 : - 1.0", "1.0"),
      )
      .replace(
        "#include <alphatest_fragment>",
        /* glsl */ `diffuseColor.a = smoothstep( ${STRAND.from}, ${STRAND.to}, diffuseColor.a );
        #ifdef ALPHA_TO_COVERAGE
          if ( diffuseColor.a < 0.02 ) discard;
        #else
          if ( diffuseColor.a < 0.45 ) discard;
        #endif`,
      );
  };
  material.customProgramCacheKey = () => `hair${strands}|${key}`;
  material.needsUpdate = true;
}
