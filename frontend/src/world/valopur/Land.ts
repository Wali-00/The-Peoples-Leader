import * as THREE from "three";
import { GROUND_HEIGHT } from "../pbr";
import { SHINE } from "../../engine/post/Reflections";
import { ASPHALT_GLSL } from "../asphalt.glsl";
import { rained } from "../wet";
import { LandPaint } from "./LandPaint";
import { BRIDGE, ROAD_Z, WATER, landHeight } from "./plan";

/** The land is cut into squares of this size; only those with a slope get many points. */
const CELL = 8;
const FINE = 16;
/** Land without details goes on to the horizon. */
const EDGE = { x0: -304, x1: 336, z0: -304, z1: 240 };

export interface LandMaps {
  dirt: THREE.Texture;
  dirtN: THREE.Texture;
  grass: THREE.Texture;
  field: THREE.Texture;
  asphalt: THREE.Texture;
  asphaltN: THREE.Texture;
}

/** A shop with its own picture of the light on the ground around it. */
export interface GroundShade {
  picture: THREE.Texture;
  x: number;
  /** The picture counts up to this distance from the shop. */
  wide: number;
}

/** The ground of the whole village: roads, yards, grass, fields and the beds of the waters. */
export function createLand(
  maps: LandMaps,
  paint: LandPaint,
  shades: GroundShade[],
): THREE.Group {
  const material = landMaterial(maps, paint, shades);
  const flat: number[] = [];
  const group = new THREE.Group();
  /** Neighbouring sloping squares become one mesh, so it can be skipped when not seen. */
  const steep = new Map<string, [number, number][]>();
  for (let x = EDGE.x0; x < EDGE.x1; x += CELL)
    for (let z = EDGE.z0; z < EDGE.z1; z += CELL) {
      let lowest = 0;
      for (let i = 0; i <= 8; i++)
        for (let k = 0; k <= 8; k++)
          lowest = Math.min(lowest, landHeight(x + i, z + k));
      if (lowest === 0) {
        flat.push(x, 0, z, x, 0, z + CELL, x + CELL, 0, z);
        flat.push(x + CELL, 0, z, x, 0, z + CELL, x + CELL, 0, z + CELL);
        continue;
      }
      const key = `${Math.floor(x / 48)},${Math.floor(z / 48)}`;
      const list = steep.get(key);
      if (list) list.push([x, z]);
      else steep.set(key, [[x, z]]);
    }
  // the road goes on over the bridge
  const [bx0, bz0, bx1, bz1] = BRIDGE;
  flat.push(bx0, 0, bz0, bx0, 0, bz1, bx1, 0, bz0);
  flat.push(bx1, 0, bz0, bx0, 0, bz1, bx1, 0, bz1);
  const plain = new THREE.BufferGeometry();
  plain.setAttribute("position", new THREE.Float32BufferAttribute(flat, 3));
  group.add(new THREE.Mesh(plain, material));
  for (const cells of steep.values())
    group.add(new THREE.Mesh(slopes(cells), material));
  for (const mesh of group.children as THREE.Mesh[]) {
    const g = mesh.geometry;
    if (!g.attributes.normal) {
      const up = new Float32Array(g.attributes.position.count * 3);
      for (let i = 1; i < up.length; i += 3) up[i] = 1;
      g.setAttribute("normal", new THREE.BufferAttribute(up, 3));
    }
    g.setAttribute(
      "uv",
      new THREE.BufferAttribute(
        new Float32Array(g.attributes.position.count * 2),
        2,
      ),
    );
    mesh.receiveShadow = true;
    mesh.position.y = -0.006;
  }
  return group;
}

/** Squares with many points, for banks and beds. */
function slopes(cells: [number, number][]): THREE.BufferGeometry {
  const position: number[] = [];
  const normal: number[] = [];
  const index: number[] = [];
  const step = CELL / FINE;
  const w = FINE + 1;
  for (const [x0, z0] of cells) {
    const base = position.length / 3;
    for (let k = 0; k <= FINE; k++)
      for (let i = 0; i <= FINE; i++) {
        const x = x0 + i * step;
        const z = z0 + k * step;
        position.push(x, landHeight(x, z), z);
        const e = 0.3;
        const n = new THREE.Vector3(
          landHeight(x - e, z) - landHeight(x + e, z),
          2 * e,
          landHeight(x, z - e) - landHeight(x, z + e),
        ).normalize();
        normal.push(n.x, n.y, n.z);
      }
    for (let k = 0; k < FINE; k++)
      for (let i = 0; i < FINE; i++) {
        const a = base + k * w + i;
        index.push(a, a + w, a + 1, a + 1, a + w, a + w + 1);
      }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
  g.setIndex(index);
  return g;
}

/** Some pictures of the same size as one, the first at the top: a program may read only 16 pictures. */
function beneath(pictures: THREE.Texture[]): THREE.CanvasTexture {
  const images = pictures.map(({ image }) => image as HTMLImageElement);
  const canvas = document.createElement("canvas");
  canvas.width = images[0].width;
  canvas.height = images[0].height * images.length;
  const pen = canvas.getContext("2d")!;
  images.forEach((image, i) => pen.drawImage(image, 0, images[0].height * i));
  const all = new THREE.CanvasTexture(canvas);
  all.generateMipmaps = false;
  all.minFilter = THREE.LinearFilter;
  return all;
}

function landMaterial(
  maps: LandMaps,
  paint: LandPaint,
  shades: GroundShade[],
): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({
    map: maps.dirt,
    normalMap: maps.dirtN,
    normalScale: new THREE.Vector2(1.1, 1.1),
    roughness: 0.97,
  });
  const road = ROAD_Z.toFixed(1);
  const pictures = [...new Set(shades.map(({ picture }) => picture))];
  const beside = shades
    .map(
      ({ picture, x, wide }) =>
        `gBeside(${pictures.indexOf(picture).toFixed(1)}, ${x.toFixed(1)}, ${wide.toFixed(1)})`,
    )
    .join(" * ");
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      uGrass: { value: maps.grass },
      uField: { value: maps.field },
      uRoad: { value: maps.asphalt },
      uRoadN: { value: maps.asphaltN },
      uShades: { value: beneath(pictures) },
      uSheet: { value: paint.ground },
      uCrops: { value: paint.crops },
      uRained: rained,
    });
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vLand;")
      .replace(
        "#include <uv_vertex>",
        "#include <uv_vertex>\nvLand = position;\nvMapUv = vec2(position.x, -position.z) / 2.6;\nvNormalMapUv = vMapUv;",
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        "#include <common>",
        /* glsl */ `#include <common>
        varying vec3 vLand;
        uniform sampler2D uGrass, uField, uShades;
        uniform float uRained;
        ${LandPaint.GLSL}
        float gHash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        float gNoise(vec2 p) {
          vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(gHash(i), gHash(i + vec2(1, 0)), f.x), mix(gHash(i + vec2(0, 1)), gHash(i + vec2(1, 1)), f.x), f.y);
        }
        ${GROUND_HEIGHT}
        ${ASPHALT_GLSL}
        vec3 gSheet;
        float gWet;
        float gTop;   // height of the point on its stone or blade, 0..1
        float gRough;
        float gPool = 0.0;   // standing water
        float gShine = 0.0;  // wet and level enough to reflect what stands there
        vec2 gBump;   // slope of blades and clods
        // light of the sky that reaches the ground beside a shop that stands at x
        float gBeside(float which, float x, float wide) {
          vec2 uv = vec2((vLand.x - x + 8.0) / 16.0, (9.0 - vLand.z) / 10.0);
          float known = (1.0 - smoothstep(wide - 0.7, wide, abs(vLand.x - x))) * step(abs(uv.y - 0.5), 0.5);
          uv.y = (${(pictures.length - 1).toFixed(1)} - which + clamp(uv.y, 0.005, 0.995)) / ${pictures.length.toFixed(1)};
          return mix(1.0, texture2D(uShades, uv).r, known);
        }`,
      )
      .replace(
        "#include <map_fragment>",
        /* glsl */ `
        vec2 at = vLand.xz;
        float away = length(vViewPosition);
        vec2 sheet = sheetAt(at);
        vec2 within = step(vec2(0.0), sheet) * step(sheet, vec2(1.0));
        float known = within.x * within.y;
        gSheet = texture2D(uSheet, sheet).rgb * known;
        float fine = gNoise(at * 2.3), middle = gNoise(at * 0.55), wideN = gNoise(at * 0.09);
        vec4 dirtAt = texture2D(map, vMapUv);
        vec3 dirt = dirtAt.rgb;
        // the same picture, turned and larger, hides that it repeats
        dirt = mix(dirt, texture2D(map, mat2(0.8, 0.6, -0.6, 0.8) * vMapUv * 0.37).rgb, 0.4);
        dirt *= mix(0.50, 0.94, middle * 0.6 + fine * 0.4) * vec3(0.96, 0.92, 0.88);
        float off = abs(at.y - ${road});
        // dry leaves and bits of paper
        float bit = step(0.985, gHash(floor(at * 13.0))) * step(length(fract(at * 13.0) - 0.5), 0.26 + 0.2 * gNoise(at * 60.0)) * step(away, 30.0);
        dirt = mix(dirt, mix(vec3(0.20, 0.13, 0.06), vec3(0.30, 0.26, 0.17), gHash(floor(at * 13.0) + 7.0)), bit * 0.8);
        vec4 grassAt = texture2D(uGrass, vMapUv * 1.3);
        vec3 grass = mix(grassAt.rgb, texture2D(uGrass, mat2(0.6, 0.8, -0.8, 0.6) * vMapUv * 0.31).rgb, 0.45);
        grass *= mix(vec3(0.62, 0.74, 0.50), vec3(0.98, 0.90, 0.68), wideN * 0.6 + middle * 0.4);
        // earth: the main road's sides, lanes and yards, with ragged edges
        float ragged = (gNoise(at * 0.9) - 0.5) * 0.5 + (gNoise(at * 5.0) - 0.5) * 0.35;
        float side = 1.0 - smoothstep(6.4, 9.6, off + (gNoise(at * 0.9) - 0.5) * 3.0);
        float earth = max(side, smoothstep(0.34, 0.62, gSheet.r + ragged * step(0.02, gSheet.r)));
        float tuft = smoothstep(0.60, 0.78, gNoise(at * 1.6 + 9.0) * 0.6 + gNoise(at * 9.0) * 0.4) * smoothstep(3.6, 5.6, off) * 0.6;
        float bare = gOver(earth * (1.0 - tuft), dirtAt.a, grassAt.a);
        vec3 ground = mix(grass, dirt, bare);
        gTop = gHigh(mix(grassAt.a, dirtAt.a, bare));
        float crisp = 1.0 - smoothstep(12.0, 30.0, away);
        gBump = vec2(0.0);
        if (crisp > 0.0 && bare < 0.98) gBump = gSlope(uGrass, vMapUv * 1.3, grassAt.a) * (1.0 - bare) * crisp * 2.6;
        // fields: soil between the plants, the colour of the crop from far away
        vec3 crop = texture2D(uCrops, sheet).rgb;
        float field = smoothstep(0.35, 0.6, gSheet.g + ragged * 0.25);
        if (known < 0.5) {
          // the land beyond the village
          vec2 plot = floor(vec2(at.x / 19.0 + floor(at.y / 13.0) * 0.37, at.y / 13.0));
          vec2 in1 = fract(vec2(at.x / 19.0 + floor(at.y / 13.0) * 0.37, at.y / 13.0));
          float h = gHash(plot);
          crop = h < 0.45 ? vec3(0.155, 0.31, 0.045) : h < 0.65 ? vec3(0.50, 0.37, 0.07) : h < 0.8 ? vec3(0.66, 0.50, 0.01) : vec3(0.19, 0.12, 0.06);
          field = step(0.03, min(min(in1.x, 1.0 - in1.x), min(in1.y, 1.0 - in1.y)));
          field *= smoothstep(12.0, 16.0, off);
        }
        vec4 soilAt = texture2D(uField, vMapUv * 1.1);
        vec3 soil = soilAt.rgb * 0.62;
        gTop = mix(gTop, gHigh(soilAt.a), field);
        if (crisp > 0.0 && field > 0.02) gBump = mix(gBump, gSlope(uField, vMapUv * 1.1, soilAt.a) * crisp * 3.4, field);
        float far = smoothstep(16.0, 62.0, away);
        vec3 grown = crop * mix(0.62, 1.12, gNoise(at * 1.7) * 0.5 + wideN * 0.3 + gNoise(at * 7.0) * 0.2);
        ground = mix(ground, mix(mix(soil, crop, 0.22), grown, far), field);
        // banks: bare mud, darker and wet towards the water
        float down = -vLand.y;
        float bank = smoothstep(0.10, 0.42, down + ragged * 0.35);
        gWet = smoothstep(${(-WATER - 0.38).toFixed(2)}, ${(-WATER - 0.04).toFixed(2)}, down + ragged * 0.12);
        vec3 mud = dirt * mix(vec3(1.02, 0.94, 0.84), vec3(0.52, 0.48, 0.42), gWet);
        ground = mix(ground, mud, bank);
        diffuseColor.rgb = ground;
        gRoad = 0.0;
        gPaint = 0.0;
        if (off < 5.0 && down < 0.03) {
          vec3 paved = asphalt(vec2(at.y - ${road}, at.x), vec2(at.x, -at.y) / 4.5, dirt, 1.2);
          diffuseColor.rgb = mix(ground, paved, gRoad);
          gTop = mix(gTop, gHigh(texture2D(uRoad, vec2(at.x, -at.y) / 4.5).a), gRoad);
          gBump *= 1.0 - gRoad;
        }
        // stones are smoother than the dust between them; mud at the water shines
        gRough = mix(mix(0.99 - gTop * 0.16 * (1.0 - field), 0.34, gWet), 0.90 - gTop * 0.30 - gPaint * 0.12, gRoad);
        if (uRained > 0.0) {
          // rain makes the earth dark, and stands in its hollows
          float wet = uRained * (1.0 - smoothstep(0.05, 0.4, gSheet.b));
          float puddle = smoothstep(0.50, 0.62, gNoise(at * 0.6 + 3.0) * 0.72 + (1.0 - gTop) * 0.28) * max(bare, gRoad);
          diffuseColor.rgb *= mix(1.0, mix(0.55, 0.30, puddle), wet);
          gRough = mix(gRough, mix(0.5, 0.14, puddle), wet);
          gPool = puddle * wet;
          gShine = max(gPool, gRoad * wet * 0.42);
          gBump *= 1.0 - gPool;
        }`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        "float roughnessFactor = gRough;",
      )
      .replace("#include <dithering_fragment>", `#include <dithering_fragment>\n${SHINE("gShine")}`)
      .replace(
        "#include <normal_fragment_maps>",
        /* glsl */ `
        vec3 mapN = mix(texture2D(normalMap, vNormalMapUv).xyz, texture2D(uRoadN, vec2(vLand.x, -vLand.z) / 4.5).xyz, gRoad) * 2.0 - 1.0;
        mapN.xy = mapN.xy * normalScale + gBump * 3.0;
        normal = normalize(tbn * mapN);`,
      )
      .replace(
        "#include <lights_fragment_maps>",
        /* glsl */ `#include <lights_fragment_maps>
        {
          float open = (1.0 - gSheet.b) * ${beside} * mix(0.58, 1.14, gTop);
          irradiance *= open; iblIrradiance *= open;
          // a night sky is hardly seen in a puddle: at full strength it looks like snow
          radiance *= open * (1.0 - 0.7 * gPool);
        }`,
      );
  };
  return material;
}
