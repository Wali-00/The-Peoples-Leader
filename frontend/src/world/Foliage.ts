import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import {
  LAND,
  bankMask,
  groundHeight,
  isPaddy,
  noise,
  plotMask,
  roadEdge,
  roadMask,
  seededRandom,
  yardMask,
} from "./layout";
import { TREAD, treading } from "./tread";
import { sunThrough } from "./sunThrough";
import { WIND, feelWind } from "./wind";

/** Plants can be seen this much further than usual. */
export const plantReach = { value: 1 };
/** Plants are this much wider than usual: where only a few stand, each must hide more ground. */
const plantWidth = { value: 1 };

/** Two or three crossed picture planes that bend. Local height is 0 to 1. */
export function crossedCards(planes: number, segments: number): THREE.BufferGeometry {
  const cards: THREE.BufferGeometry[] = [];
  for (let i = 0; i < planes; i++) {
    const g = new THREE.PlaneGeometry(1, 1, 1, segments);
    g.translate(0, 0.5, 0);
    g.rotateY((i / planes) * Math.PI);
    cards.push(g);
  }
  const merged = mergeGeometries(cards);
  // Light plants from above, like a thick crop, not like flat boards.
  const n = merged.attributes.normal;
  for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0);
  return merged;
}

type Shader = Parameters<THREE.Material["onBeforeCompile"]>[0];

/**
 * Leaves cut out of a picture get thin and flicker in the small mip-maps used far
 * away. This keeps them full, and gives both sides of a leaf the same light.
 */
function fullLeaves(shader: Shader, map: THREE.Texture): void {
  shader.uniforms.uTextureSize = {
    value: (map.image as { width: number }).width,
  };
  shader.fragmentShader = shader.fragmentShader
    .replace(
      "#include <common>",
      "#include <common>\nuniform float uTextureSize;",
    )
    .replace(
      "#include <normal_fragment_begin>",
      "vec3 normal = normalize(vNormal);\nvec3 nonPerturbedNormal = normal;",
    )
    .replace(
      "#include <alphatest_fragment>",
      "diffuseColor.a *= 1.0 + 0.16 * max(0.0, log2(length(fwidth(vMapUv)) * uTextureSize));\n#include <alphatest_fragment>",
    );
}

/** For leaves that do not move in the wind. */
export function keepFullFarAway(m: THREE.Material, map: THREE.Texture): void {
  m.onBeforeCompile = (shader) => fullLeaves(shader, map);
}

/** reach = plants farther from the eye than this (metres) sink into the ground. */
export function plantMaterial(
  map: THREE.Texture,
  sway: number,
  baseShade: number,
  reach = 1000,
) {
  const material = new THREE.MeshStandardMaterial({
    map,
    alphaTest: 0.42,
    side: THREE.DoubleSide,
    roughness: 0.85,
    envMapIntensity: 0.7,
  });
  material.alphaToCoverage = true;
  material.customProgramCacheKey = () => `plant|${reach}`;
  material.onBeforeCompile = (shader) => {
    feelWind(shader);
    treading(shader);
    shader.uniforms.uReach = plantReach;
    shader.uniforms.uWidth = plantWidth;
    shader.uniforms.uSway = { value: sway };
    shader.uniforms.uBaseShade = { value: baseShade };
    fullLeaves(shader, map);
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>\n${WIND}\n${TREAD}\nuniform float uSway, uReach, uWidth;\nvarying float vTall, vBent;`,
      )
      .replace(
        "#include <project_vertex>",
        /* glsl */ `
        vTall = position.y;
        transformed.xz *= uWidth;
        float farOff = distance(instanceMatrix[3].xz, cameraPosition.xz) / (${reach.toFixed(1)} * uReach);
        transformed.y *= 1.0 - smoothstep(0.7, 1.0, farOff);
        vec4 mvPosition = instanceMatrix * vec4(transformed, 1.0);
        vec2 push = windAt(mvPosition.xz);
        float strong = length(push);
        // every stalk nods in its own time
        float nod = sin(uTime * 2.6 + instanceMatrix[3].x * 1.7 + instanceMatrix[3].z * 2.3);
        float flutter = sin(mvPosition.x * 2.1 + mvPosition.z * 1.7 + uTime * 3.7);
        vec2 bend = push * uSway * (1.0 + 0.22 * nod) * vTall * vTall;
        mvPosition.xz += bend + vec2(0.16, 0.08) * flutter * uSway * strong * vTall;
        mvPosition.y -= dot(bend, bend) * 0.9;
        vBent = strong / (1.0 + uForce) * vTall;
        if (farOff < 0.4) mvPosition.xyz = tread(mvPosition.xyz, instanceMatrix[3].xyz, vTall);
        mvPosition = modelViewMatrix * mvPosition;
        gl_Position = projectionMatrix * mvPosition;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying float vTall, vBent;\nuniform float uBaseShade;",
      )
      // The foot of the plant stays in shade.
      .replace(
        "#include <color_fragment>",
        "#include <color_fragment>\ndiffuseColor.rgb *= mix(uBaseShade, 1.12, smoothstep(0.0, 0.85, vTall));\n// bent ears turn their bright side up: one sees the gust run over the field\ndiffuseColor.rgb *= 0.90 + 0.34 * vBent;",
      );
    sunThrough(shader, 0.45);
  };
  return material;
}

export interface Plant {
  x: number;
  y: number;
  z: number;
  width: number;
  height: number;
  turn: number;
  tint: THREE.Color;
}

/** Shows only a part of all plants below an object: 1 = every one. */
export function thinOut(root: THREE.Object3D, share: number): void {
  plantWidth.value = share ** -0.3;
  root.traverse((o) => {
    const all: number | undefined = o.userData.plants;
    if (all) (o as THREE.InstancedMesh).count = Math.ceil(all * share);
  });
}

/**
 * Splits plants into square patches, so patches behind the camera are skipped.
 * Inside a patch they are mixed: whichever are left out, the rest stands evenly.
 */
export function plantPatches(
  plants: Plant[],
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  patch: number,
): THREE.Group {
  const patches = new Map<string, Plant[]>();
  for (const p of plants) {
    const key = `${Math.floor(p.x / patch)},${Math.floor(p.z / patch)}`;
    const list = patches.get(key);
    if (list) list.push(p);
    else patches.set(key, [p]);
  }
  const group = new THREE.Group();
  const dummy = new THREE.Object3D();
  const random = seededRandom(3);
  for (const list of patches.values()) {
    for (let i = list.length - 1; i > 0; i--) {
      const k = Math.floor(random() * (i + 1));
      [list[i], list[k]] = [list[k], list[i]];
    }
    const mesh = new THREE.InstancedMesh(geometry, material, list.length);
    list.forEach((p, i) => {
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.y = p.turn;
      dummy.scale.set(p.width, p.height, p.width);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, p.tint);
    });
    mesh.userData.plants = list.length;
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    group.add(mesh);
  }
  return group;
}

/** Ripening rice in every field: thick near the road, thinner far away. */
export function createRice(map: THREE.Texture, density: number): THREE.Group {
  const random = seededRandom(11);
  const plants: Plant[] = [];
  const green = new THREE.Color("#93c06c");
  const gold = new THREE.Color("#f7dfa0");
  for (let x = -LAND + 10; x < LAND - 10; ) {
    const far = Math.max(0, Math.abs(x) - 14);
    const stepX = (0.4 + Math.min(1, far / 45) * 0.75) / Math.sqrt(density);
    for (let z = -LAND + 10; z < LAND - 10; ) {
      const d = Math.max(0, Math.hypot(x - 4, z) - 15);
      const step = (0.4 + Math.min(1, d / 50) * 0.9) / Math.sqrt(density);
      const px = x + (random() - 0.5) * stepX * 0.8;
      const pz = z + (random() - 0.5) * step * 0.8;
      z += step;
      if (!isPaddy(px, pz)) continue;
      const patch = noise(px * 0.07 + 9, pz * 0.07);
      const size = 0.92 + random() * 0.28 + Math.min(1, d / 50) * 0.35;
      plants.push({
        x: px,
        y: groundHeight(px, pz) - 0.03,
        z: pz,
        width: size,
        height: 0.92 + patch * 0.16 + random() * 0.16,
        turn: random() * Math.PI,
        tint: green
          .clone()
          .lerp(gold, Math.min(1, patch * 0.7 + random() * 0.25))
          .multiplyScalar(0.95 + random() * 0.25),
      });
    }
    x += stepX;
  }
  return plantPatches(
    plants,
    crossedCards(2, 3),
    plantMaterial(map, 0.17, 0.3),
    18,
  );
}

/** Wild grass on the road edges, the banks and around the plot. */
export function createGrass(map: THREE.Texture, density: number): THREE.Group {
  const random = seededRandom(23);
  const plants: Plant[] = [];
  const add = (x: number, z: number, tall: number, onRoad = true) => {
    const h = tall * (0.55 + random() * 0.75);
    const plant = {
      x,
      y: groundHeight(x, z) - 0.015,
      z,
      width: h * (1.1 + random() * 0.6),
      height: h,
      turn: random() * Math.PI,
      tint: new THREE.Color("#dff09a")
        .lerp(new THREE.Color("#ffeeb0"), random() * 0.7)
        .multiplyScalar(1.05 + random() * 0.45),
    };
    // the mud banks stop where the road crosses them
    if (onRoad || roadMask(x, z) < 0.15) plants.push(plant);
  };
  const alongRoad = Math.round(6500 * density);
  for (let i = 0; i < alongRoad; i++) {
    const z = (random() * 2 - 1) ** 3 * 70;
    const side = random() < 0.5 ? -1 : 1;
    const out = random();
    const x = side * (roadEdge(z, side) - 0.12 + out * out * 1.5);
    if (plotMask(x, z) > 0.4 && random() < 0.8) continue;
    add(x, z, 0.16 + out * 0.24);
  }
  // a few low blades between the wheel tracks
  for (let i = 0; i < 1300 * density; i++) {
    const z = (random() * 2 - 1) ** 3 * 60;
    if (noise(z * 0.35, 5) < 0.35) continue;
    add((random() - 0.5) * 0.55, z, 0.08);
  }
  for (let i = 0; i < 60000 * density && plants.length < 13000; i++) {
    const x = (random() * 2 - 1) * 60;
    const z = (random() * 2 - 1) * 72;
    const p = plotMask(x, z);
    const border = p > 0.04 && p < 0.9;
    const yard = yardMask(x, z);
    if (bankMask(x, z) > 0.4 || border || (yard > 0.05 && yard < 0.8))
      add(x, z, 0.3, false);
  }
  return plantPatches(
    plants,
    crossedCards(2, 2),
    plantMaterial(map, 0.09, 0.6),
    16,
  );
}

/** Tufts of grass. spots = x, z and height of each. */
export function scatterGrass(
  map: THREE.Texture,
  spots: [number, number, number][],
  ground: (x: number, z: number) => number = () => 0,
  reach?: number,
): THREE.Group {
  const random = seededRandom(29);
  const plants = spots.map(([x, z, height]) => ({
    x,
    y: ground(x, z) - 0.015,
    z,
    width: height * (1.1 + random() * 0.6),
    height,
    turn: random() * Math.PI,
    tint: new THREE.Color("#b9d67e")
      .lerp(new THREE.Color("#f2e6a4"), random() * 0.6)
      .multiplyScalar(1.25 + random() * 0.5),
  }));
  return plantPatches(
    plants,
    crossedCards(2, 2),
    plantMaterial(map, 0.09, 0.6, reach),
    16,
  );
}

/** Short cut stalks left in the harvested plot. */
export function createStubble(density: number): THREE.InstancedMesh {
  const random = seededRandom(31);
  const stalks: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 9; i++) {
    const g = new THREE.CylinderGeometry(0.0035, 0.005, 1, 4, 1);
    g.translate(0, 0.5, 0);
    g.scale(1, 0.6 + random() * 0.6, 1);
    g.rotateZ((random() - 0.5) * 0.7);
    g.rotateY(random() * 6.28);
    g.translate((random() - 0.5) * 0.06, 0, (random() - 0.5) * 0.06);
    stalks.push(g);
  }
  const matrices: THREE.Matrix4[] = [];
  const dummy = new THREE.Object3D();
  const step = 0.24 / Math.sqrt(density);
  for (let x = 2; x < 14; x += step) {
    for (let z = -9; z < 9; z += step) {
      const px = x + (random() - 0.5) * 0.09;
      const pz = z + (random() - 0.5) * 0.09;
      // trampled bare in the middle, where people stand
      const bare = Math.hypot((px - 5) / 3.6, pz / 4.2) + noise(px, pz) * 0.5;
      if (plotMask(px, pz) < 0.6 || random() > bare - 0.35) continue;
      dummy.position.set(px, groundHeight(px, pz) - 0.01, pz);
      dummy.rotation.y = random() * 6.28;
      dummy.scale.set(1, 0.06 + random() * 0.08, 1);
      dummy.updateMatrix();
      matrices.push(dummy.matrix.clone());
    }
  }
  const mesh = new THREE.InstancedMesh(
    mergeGeometries(stalks),
    new THREE.MeshStandardMaterial({ color: "#b79c5c", roughness: 0.9 }),
    matrices.length,
  );
  matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
  mesh.receiveShadow = true;
  return mesh;
}

/** Many copies of one shape, in square patches, so those out of sight are skipped. */
export function inPatches(
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  places: THREE.Matrix4[],
  patch: number,
): THREE.InstancedMesh[] {
  const patches = new Map<string, THREE.Matrix4[]>();
  for (const m of places) {
    const key = `${Math.floor(m.elements[12] / patch)},${Math.floor(m.elements[14] / patch)}`;
    const list = patches.get(key);
    if (list) list.push(m);
    else patches.set(key, [m]);
  }
  return [...patches.values()].map((list) => {
    const mesh = new THREE.InstancedMesh(geometry, material, list.length);
    list.forEach((m, i) => mesh.setMatrixAt(i, m));
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    return mesh;
  });
}
