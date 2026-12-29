import * as THREE from "three";

/** Half the side of the square with sharp shadows round the hero, and of the wider one round it, in metres. */
const NEAR = 10;
const WIDE = 38;
/** The light stands this far away from the ground it looks at. */
const AWAY = 60;
/** The wider picture is drawn with each picture of this number, and moves in steps of so many metres. */
const REST = 3;
const STRIDE = 4;

/**
 * three.js draws the shadows of one light in one picture. For a whole village that
 * picture would be too coarse, so the sun is three lights, one behind the other: `near` makes
 * sharp moving shadows round the hero, `wide` those of people and leaves farther away, and
 * `far` drew everything that never moves once, at the start. With this change every material
 * takes the sharpest picture that it lies in.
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
/** 0 inside a shadow picture, 1 outside, with a soft edge. */
const outside = (i: number, name: string) => /* glsl */ `
      vec2 ${name}Edge = abs(vDirectionalShadowCoord[${i}].xy / vDirectionalShadowCoord[${i}].w - 0.5) * 2.0;
      float ${name} = smoothstep(0.86, 0.97, max(${name}Edge.x, ${name}Edge.y));`;
const several = (count: number, shade: string) => /* glsl */ `defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS == ${count}
  {
    DirectionalLight sunLight = directionalLights[0];
    getDirectionalLightInfo(sunLight, directLight);
    if (receiveShadow) {
      float lit = 1.0;${shade}
      directLight.color *= lit;
    }
    RE_Direct(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
  }`;
const two = several(2, /* glsl */ `${outside(0, "beyond")}
      if (beyond < 1.0) lit = ${shadow(0)};
      if (beyond > 0.0) lit = mix(lit, ${shadow(1)}, beyond);`);
const three = several(3, /* glsl */ `${outside(0, "beyond")}
      if (beyond < 1.0) lit = ${shadow(0)};
      if (beyond > 0.0) {
        ${outside(1, "distant")}
        float there = 1.0;
        if (distant < 1.0) there = ${shadow(1)};
        if (distant > 0.0) there = mix(there, ${shadow(2)}, distant);
        lit = mix(lit, there, beyond);
      }`);
THREE.ShaderChunk.lights_fragment_begin = `${before}
#if ${three}
#elif ${two}
#elif defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS == 1 && NUM_DIR_LIGHTS == 3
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
  readonly wide: THREE.DirectionalLight;
  readonly far: THREE.DirectionalLight;
  private readonly way: THREE.Vector3;
  /** Pictures since the wider shadows were drawn. */
  private waited = 0;

  /** way = direction to the sun; area = everything that throws a shadow. */
  constructor(
    way: THREE.Vector3,
    color: THREE.ColorRepresentation,
    strength: number,
    area: THREE.Box3,
  ) {
    this.way = way;
    this.near = new THREE.DirectionalLight(color, strength);
    this.wide = new THREE.DirectionalLight(color, 0);
    this.far = new THREE.DirectionalLight(color, 0);
    for (const light of [this.near, this.wide, this.far]) {
      light.castShadow = true;
      light.shadow.radius = 2.5;
    }
    for (const [{ shadow }, half] of [[this.near, NEAR], [this.wide, WIDE]] as const) {
      const cam = shadow.camera;
      cam.left = cam.bottom = -half;
      cam.right = cam.top = half;
      cam.near = 5;
      cam.far = AWAY + 40;
    }
    this.near.shadow.bias = -0.0004;
    this.near.shadow.normalBias = 0.02;
    this.wide.shadow.bias = -0.0007;
    this.wide.shadow.normalBias = 0.05;
    this.wide.shadow.radius = 1.5;
    this.wide.shadow.autoUpdate = false;

    const middle = area.getCenter(new THREE.Vector3()).setY(0);
    const { x: w, z: d } = area.getSize(new THREE.Vector3());
    const reach = Math.hypot(w, d) / 2;
    this.far.target.position.copy(middle);
    this.far.position.copy(middle).addScaledVector(way, reach + 60);
    const all = this.far.shadow.camera;
    // the camera of a light keeps "up" along y, so its sides follow x and the slope
    this.far.updateMatrixWorld();
    this.far.target.updateMatrixWorld();
    all.position.copy(this.far.position);
    all.lookAt(middle);
    all.updateMatrixWorld();
    const seen = new THREE.Box3();
    const p = new THREE.Vector3();
    for (const x of [area.min.x, area.max.x])
      for (const y of [area.min.y, area.max.y])
        for (const z of [area.min.z, area.max.z])
          seen.expandByPoint(all.worldToLocal(p.set(x, y, z)));
    all.left = seen.min.x;
    all.right = seen.max.x;
    all.bottom = seen.min.y;
    all.top = seen.max.y;
    all.near = Math.max(1, -seen.max.z - 5);
    all.far = -seen.min.z + 5;
    all.updateProjectionMatrix();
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
    return [this.near, this.wide, this.far].flatMap((light) => [light, light.target]);
  }

  /** size = points of the shadow picture round the hero, wide = of the one round that; 0 = none. */
  setShadows(size: number, wide: number): void {
    for (const [light, points] of [[this.near, size], [this.wide, wide]] as const) {
      light.castShadow = points > 0;
      const { shadow } = light;
      if (points === 0 || shadow.mapSize.x === points) continue;
      shadow.mapSize.set(points, points);
      shadow.map?.dispose();
      shadow.map = null;
    }
    this.wide.shadow.needsUpdate = true;
  }

  /** Sharp shadows round this point. Call it once for every picture. */
  focus(point: THREE.Vector3): void {
    // whole steps, so shadow edges do not shimmer
    this.aim(this.near, point, 0.5);
    const { target, shadow } = this.wide;
    const far = Math.hypot(point.x - target.position.x, point.z - target.position.z);
    if (++this.waited < REST && far < STRIDE * 3) return;
    this.waited = 0;
    this.aim(this.wide, point, STRIDE);
    shadow.needsUpdate = true;
  }

  private aim(light: THREE.DirectionalLight, { x, z }: THREE.Vector3, step: number): void {
    const { target, position } = light;
    target.position.set(Math.round(x / step) * step, 0, Math.round(z / step) * step);
    position.copy(target.position).addScaledVector(this.way, AWAY);
    // it is drawn before the next look at the whole scene
    target.updateMatrixWorld();
    light.updateMatrixWorld();
  }

  /** The far shadows are drawn again with the next picture. */
  refresh(): void {
    this.far.shadow.needsUpdate = true;
  }

  dispose(): void {
    this.near.dispose();
    this.wide.dispose();
    this.far.dispose();
  }
}
