import * as THREE from "three";

/** Half the side of the square with sharp shadows round the hero, in metres. */
const NEAR = 14;
/** The light stands this far away from the ground it looks at. */
const AWAY = 60;

/**
 * three.js draws the shadows of one light in one picture. For a whole village that
 * picture would be too coarse, so the sun is two lights: `near` makes sharp moving
 * shadows round the hero, `far` drew everything that never moves once, at the start.
 * With this change every material takes the near picture and, outside it, the far one.
 * On a weak computer only `far` throws shadows; three.js then puts it first in its list.
 */
const chunk = THREE.ShaderChunk.lights_fragment_begin;
const start = chunk.indexOf("DirectionalLight directionalLight;");
const end = chunk.indexOf(
  "#pragma unroll_loop_end",
  chunk.indexOf("directionalLights[ i ]"),
);
/** Fires and torches are lights with a place; most of the time they are off and cost nothing. */
const HIT = "RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );";
const before = chunk.slice(0, start).replace(HIT, `if ( directLight.visible ) ${HIT}`);
if (start < 0 || end < start || before.length === start) throw new Error("three.js has changed its lights");
const one = chunk.slice(start, end);
const shadow = (i: number) => /* glsl */ `
  getShadow(directionalShadowMap[${i}], directionalLightShadows[${i}].shadowMapSize, directionalLightShadows[${i}].shadowIntensity,
    directionalLightShadows[${i}].shadowBias, directionalLightShadows[${i}].shadowRadius, vDirectionalShadowCoord[${i}])`;
THREE.ShaderChunk.lights_fragment_begin = `${before}
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS == 2
  {
    DirectionalLight sunLight = directionalLights[0];
    getDirectionalLightInfo(sunLight, directLight);
    if (receiveShadow) {
      vec2 toEdge = abs(vDirectionalShadowCoord[0].xy / vDirectionalShadowCoord[0].w - 0.5) * 2.0;
      float outside = smoothstep(0.86, 0.97, max(toEdge.x, toEdge.y));
      float lit = 1.0;
      if (outside < 1.0) lit = ${shadow(0)};
      if (outside > 0.0) lit = mix(lit, ${shadow(1)}, outside);
      directLight.color *= lit;
    }
    RE_Direct(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
  }
#elif defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS == 1 && NUM_DIR_LIGHTS == 2
  {
    getDirectionalLightInfo(directionalLights[0], directLight);
    directLight.color += directionalLights[1].color;
    if (receiveShadow) directLight.color *= ${shadow(0)};
    RE_Direct(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
  }
#else
  ${one}
  #pragma unroll_loop_end
#endif
${chunk.slice(end + "#pragma unroll_loop_end".length)}`;

/** The sun over a large place, with shadows near and far. */
export class SunLight {
  readonly near: THREE.DirectionalLight;
  readonly far: THREE.DirectionalLight;
  private readonly way: THREE.Vector3;

  /** way = direction to the sun; area = everything that throws a shadow. */
  constructor(
    way: THREE.Vector3,
    color: THREE.ColorRepresentation,
    strength: number,
    area: THREE.Box3,
  ) {
    this.way = way;
    this.near = new THREE.DirectionalLight(color, strength);
    this.far = new THREE.DirectionalLight(color, 0);
    for (const light of [this.near, this.far]) {
      light.castShadow = true;
      light.shadow.radius = 2.5;
    }
    const cam = this.near.shadow.camera;
    cam.left = cam.bottom = -NEAR;
    cam.right = cam.top = NEAR;
    cam.near = 5;
    cam.far = AWAY + 40;
    this.near.shadow.bias = -0.0004;
    this.near.shadow.normalBias = 0.02;

    const middle = area.getCenter(new THREE.Vector3()).setY(0);
    const { x: w, z: d } = area.getSize(new THREE.Vector3());
    const reach = Math.hypot(w, d) / 2;
    this.far.target.position.copy(middle);
    this.far.position.copy(middle).addScaledVector(way, reach + 60);
    const wide = this.far.shadow.camera;
    // the camera of a light keeps "up" along y, so its sides follow x and the slope
    this.far.updateMatrixWorld();
    this.far.target.updateMatrixWorld();
    wide.position.copy(this.far.position);
    wide.lookAt(middle);
    wide.updateMatrixWorld();
    const seen = new THREE.Box3();
    const p = new THREE.Vector3();
    for (const x of [area.min.x, area.max.x])
      for (const y of [area.min.y, area.max.y])
        for (const z of [area.min.z, area.max.z])
          seen.expandByPoint(wide.worldToLocal(p.set(x, y, z)));
    wide.left = seen.min.x;
    wide.right = seen.max.x;
    wide.bottom = seen.min.y;
    wide.top = seen.max.y;
    wide.near = Math.max(1, -seen.max.z - 5);
    wide.far = -seen.min.z + 5;
    wide.updateProjectionMatrix();
    this.far.shadow.mapSize.set(4096, 4096);
    this.far.shadow.bias = -0.0012;
    this.far.shadow.normalBias = 0.12;
    this.far.shadow.radius = 1.4;
    this.far.shadow.autoUpdate = false;
  }

  /** Sun or moon: they stand at the same place, so the still shadows serve both. */
  shine(color: THREE.ColorRepresentation, strength: number): void {
    this.near.color.set(color);
    this.near.intensity = strength;
  }

  get lights(): THREE.Object3D[] {
    return [this.near, this.near.target, this.far, this.far.target];
  }

  /** size = points of the shadow picture round the hero; 0 = only the still shadows. */
  setShadows(size: number): void {
    this.near.castShadow = size > 0;
    const { shadow } = this.near;
    if (size === 0 || shadow.mapSize.x === size) return;
    shadow.mapSize.set(size, size);
    shadow.map?.dispose();
    shadow.map = null;
  }

  /** Sharp shadows round this point. */
  focus(point: THREE.Vector3): void {
    // whole steps, so shadow edges do not shimmer
    const x = Math.round(point.x * 2) / 2;
    const z = Math.round(point.z * 2) / 2;
    this.near.target.position.set(x, 0, z);
    this.near.position.set(x, 0, z).addScaledVector(this.way, AWAY);
  }

  /** The far shadows are drawn again with the next picture. */
  refresh(): void {
    this.far.shadow.needsUpdate = true;
  }

  dispose(): void {
    this.near.dispose();
    this.far.dispose();
  }
}
