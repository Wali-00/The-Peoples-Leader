import * as THREE from "three";
import { wear } from "../pbr";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { CollisionWorld } from "../../engine/Collision";
import {
  type Plant,
  crossedCards,
  inPatches,
  keepFullFarAway,
  plantMaterial,
  plantPatches,
  scatterGrass,
} from "../Foliage";
import { type Spot, createBananas, createPalms } from "../Scenery";
import { noise, seededRandom } from "../layout";
import type { LandPaint } from "./LandPaint";
import { Meadow } from "./Meadow";
import type { Sight } from "./Sight";
import { BANYAN, BANYAN_PILLARS, BANYAN_ROOM, BANYAN_THICK, createBanyan } from "./Banyan";
import { type Crown, type TreeMaps, createTrees } from "./Trees";
import { sunThrough } from "../sunThrough";
import { swaying } from "../wind";
import {
  type Crop,
  DEN,
  FIELDS,
  LIMIT,
  ROAD_Z,
  type Rect,
  insideBanks,
  landHeight,
  type Point,
} from "./plan";

/** Plants of the fields and the grass are drawn up to this distance. */
const REACH = 62;

/** How many big trees, palms, bananas and bamboos grow where. */
type Grove = [
  rect: Rect,
  trees: number,
  palms: number,
  bananas: number,
  bamboos: number,
];

const GROVES: Grove[] = [
  [[-111, 34, 14, 89], 66, 34, 34, 13], // round the southern hamlet
  [[-80, 22, 14, 36], 14, 8, 8, 2],
  [[-111, -88, -44, -42], 26, 16, 14, 5], // round the western hamlet
  [[-36, -31, 13, -5], 3, 3, 3, 0], // behind the shops
  [[-30, -90, 18, -84], 6, 3, 0, 1],
  [[24, -140, 74, -50], 46, 24, 16, 6], // between school road and river
  [[47, -46, 78, 0], 15, 9, 6, 2],
  [[24, 21, 74, 89], 16, 14, 9, 2], // round the pond
  [[84, 13, 142, 37], 17, 12, 8, 3],
  [[84, -36, 106, 2], 3, 3, 1, 1],
  [[98, -140, 112, -50], 6, 5, 0, 1],
  [[-111, 0, -80, 3], 2, 1, 0, 0],
  // beyond the end of the hero's world, up to the painted forest
  [[-190, -140, -112, 130], 40, 14, 0, 0],
  [[-112, 90, 150, 140], 44, 14, 0, 0],
  [[143, -40, 210, 120], 30, 10, 0, 0],
  [[-120, -200, 60, -142], 26, 8, 0, 0],
  [[143, -190, 230, -60], 18, 8, 0, 0],
];

interface CropLook {
  picture: "rice" | "mustard" | "tuft";
  step: number;
  height: number;
  low: string;
  high: string;
}

const CROPS: Record<Crop, CropLook | null> = {
  rice: { picture: "rice", step: 0.52, height: 0.86, low: "#86bb5c", high: "#a9d173" },
  ripe: { picture: "rice", step: 0.52, height: 0.95, low: "#dcc87c", high: "#ffe3a0" },
  mustard: { picture: "mustard", step: 0.5, height: 0.92, low: "#ffffff", high: "#f2ffd8" },
  greens: { picture: "tuft", step: 0.6, height: 0.34, low: "#6fae4a", high: "#9fd268" },
  soil: null,
};

export interface PlantMaps extends TreeMaps {
  rice: THREE.Texture;
  mustard: THREE.Texture;
  tuft: THREE.Texture;
  frond: THREE.Texture;
  banana: THREE.Texture;
}

/** The meadow behind the bank of the river: people work there in mission দ. */
const MEADOW: Rect = [53, -125.8, 66, -98.4];
/** Neither in the shade of the great banyan nor on that meadow. */
const inTheOpen = (x: number, z: number) =>
  Math.hypot(x - BANYAN[0], z - BANYAN[1]) > BANYAN_ROOM &&
  !(x > MEADOW[0] && z > MEADOW[1] && x < MEADOW[2] && z < MEADOW[3]);

/** Trees, bamboo, crops and grass of the whole village. */
export class Greenery {
  readonly root = new THREE.Group();
  /** Everything large: it throws far shadows and is mirrored by the water. */
  readonly trees = new THREE.Group();
  readonly meadow: Meadow;
  /** Leaves and petals fall from here. */
  readonly sources: Crown[];
  /** The flowers of the mustard, which are too bright for a night. */
  private readonly mustard: THREE.MeshStandardMaterial;
  private readonly trunks: [x: number, z: number, radius: number][] = [];

  constructor(maps: PlantMaps, paint: LandPaint, sight: Sight) {
    const spots = this.plan(paint);
    const palms = createPalms(maps.frond, spots.palms, landHeight);
    giveBark(palms, maps);
    const { trees, crowns } = createTrees(maps, spots.trees, sight, inTheOpen);
    this.sources = crowns;
    this.trees.add(
      trees,
      palms,
      createBananas(maps.banana, spots.bananas, landHeight),
      createBamboos(maps.leaves, spots.bamboos),
      createBanyan(maps),
    );
    this.mustard = plantMaterial(maps.mustard, 0.15, 0.32, REACH);
    const small = [
      Greenery.crops(maps, this.mustard),
      scatterGrass(
        maps.tuft,
        Greenery.tufts(paint),
        landHeight,
        REACH * 0.75,
      ),
    ];
    this.meadow = new Meadow(paint);
    this.root.add(this.trees, ...small, this.meadow.root);
    for (const group of small)
      for (const patch of group.children) sight.add(patch, REACH);
    for (const patch of this.trees.children[2].children) sight.add(patch, 110);
  }

  /** How thickly the leaves hang over a point, 0 to 1. */
  canopy(): (x: number, z: number) => number {
    const [x0, z0, x1, z1] = LIMIT;
    const wide = Math.ceil(x1 - x0);
    const long = Math.ceil(z1 - z0);
    const thick = new Float32Array(wide * long);
    for (const [tx, tz, radius] of this.trunks) {
      if (radius < 0.3) continue;
      for (let x = Math.floor(tx - x0 - 5); x <= tx - x0 + 5; x++)
        for (let z = Math.floor(tz - z0 - 5); z <= tz - z0 + 5; z++) {
          if (x < 0 || z < 0 || x >= wide || z >= long) continue;
          const away = Math.hypot(x + 0.5 + x0 - tx, z + 0.5 + z0 - tz);
          const i = z * wide + x;
          thick[i] = Math.max(thick[i], 1 - THREE.MathUtils.smoothstep(away, 2, 5));
        }
    }
    return (x, z) => {
      const [i, k] = [Math.floor(x - x0), Math.floor(z - z0)];
      return i < 0 || k < 0 || i >= wide || k >= long ? 0 : thick[k * wide + i];
    };
  }

  /** Trees and bamboos, for the map. */
  get crowns(): Point[] {
    return this.trunks.filter((t) => t[2] > 0.3).map(([x, z]) => [x, z]);
  }

  private plan(paint: LandPaint) {
    const r = seededRandom(2024);
    const taken: [number, number, number][] = [];
    const grow = (rect: Rect, count: number, room: number, own: number) => {
      const spots: Spot[] = [];
      for (let i = 0; i < count * 14 && spots.length < count; i++) {
        const x = rect[0] + r() * (rect[2] - rect[0]);
        const z = rect[1] + r() * (rect[3] - rect[1]);
        if (Math.abs(z - ROAD_Z) < 9.5 + room * 0.5) continue;
        if (insideBanks(x, z) > -1.2) continue;
        const free = [
          [0, 0],
          [room, 0],
          [-room, 0],
          [0, room],
          [0, -room],
        ].every(([dx, dz]) => {
          const { earth, field, roof } = paint.at(x + dx, z + dz);
          return earth < 0.1 && field < 0.1 && roof < 0.03;
        });
        if (!free) continue;
        if (taken.some(([a, b, c]) => Math.hypot(a - x, b - z) < c + own))
          continue;
        taken.push([x, z, own]);
        spots.push([x, z, 0.85 + r() * 0.45, r() * 6.28]);
      }
      return spots;
    };
    const all = {
      trees: [] as Spot[],
      palms: [] as Spot[],
      bananas: [] as Spot[],
      bamboos: [] as Spot[],
    };
    for (const [rect, trees, palms, bananas, bamboos] of GROVES) {
      all.trees.push(...grow(rect, trees, 1.7, 2.9));
      all.bamboos.push(...grow(rect, bamboos, 1.6, 2.4));
      all.palms.push(...grow(rect, palms, 0.7, 1.4));
      all.bananas.push(...grow(rect, bananas, 0.7, 1));
    }
    const add = (list: Spot[], radius: number) =>
      list.forEach(([x, z, size]) => {
        if (inTheOpen(x, z)) this.trunks.push([x, z, radius * size]);
      });
    add(all.trees, 0.36);
    add(all.palms, 0.2);
    add(all.bananas, 0.14);
    add(all.bamboos, 0.7);
    // its box has corners, the trunk has none
    this.trunks.push([...BANYAN, BANYAN_THICK * 0.86], ...BANYAN_PILLARS);
    for (const list of [all.palms, all.bananas, all.bamboos])
      list.splice(0, Infinity, ...list.filter(([x, z]) => inTheOpen(x, z)));
    return all;
  }

  addWalls(world: CollisionWorld): void {
    // the banyan is so thick that it hides the view, too
    const [bx, bz] = BANYAN;
    world.addBox(new THREE.Box3(new THREE.Vector3(bx - 0.9, 0, bz - 0.9), new THREE.Vector3(bx + 0.9, 4, bz + 0.9)));
    for (const [x, z, radius] of this.trunks) {
      if (x < LIMIT[0] || x > LIMIT[2] || z < LIMIT[1] || z > LIMIT[3]) continue;
      world.addPost(x, z, radius, 6);
    }
  }

  /** The moon takes the colour out of the yellow fields. */
  setNight(on: boolean): void {
    this.mustard.color.set(on ? "#4d6a9c" : "#d6cdb4");
  }

  private static crops(maps: PlantMaps, mustard: THREE.MeshStandardMaterial): THREE.Group {
    const r = seededRandom(11);
    const lists = { rice: [], mustard: [], tuft: [] } as Record<
      CropLook["picture"],
      Plant[]
    >;
    for (const { rect, crop } of FIELDS) {
      const look = CROPS[crop];
      if (!look) continue;
      const { step } = look;
      const low = new THREE.Color(look.low);
      const high = new THREE.Color(look.high);
      const [x0, z0, x1, z1] = rect;
      for (let x = x0 + 0.3; x < x1 - 0.2; x += step)
        for (let z = z0 + 0.3; z < z1 - 0.2; z += step) {
          const px = x + (r() - 0.5) * step * 0.8;
          const pz = z + (r() - 0.5) * step * 0.8;
          const patch = noise(px * 0.12, pz * 0.12);
          const size = look.height * (0.85 + patch * 0.2 + r() * 0.2);
          if (px > DEN[0] && px < DEN[2] && pz > DEN[1] && pz < DEN[3]) continue;
          lists[look.picture].push({
            x: px,
            y: -0.03,
            z: pz,
            width: size * (1 + r() * 0.3),
            height: size,
            turn: r() * Math.PI,
            tint: low
              .clone()
              .lerp(high, patch * 0.7 + r() * 0.3)
              .multiplyScalar(0.92 + r() * 0.25),
          });
        }
    }
    const group = new THREE.Group();
    const cards = crossedCards(2, 2);
    for (const name of ["rice", "mustard", "tuft"] as const)
      group.add(
        ...plantPatches(
          lists[name],
          cards,
          name === "mustard"
            ? mustard
            : plantMaterial(maps[name], name === "tuft" ? 0.09 : 0.15, 0.32, REACH),
          16,
        ).children,
      );
    return group;
  }

  /** Grass grows where nobody walks. */
  private static tufts(paint: LandPaint): [number, number, number][] {
    const r = seededRandom(77);
    const spots: [number, number, number][] = [];
    const [x0, z0, x1, z1] = LIMIT;
    const count = 42000;
    for (let i = 0; i < count; i++) {
      const x = x0 + r() * (x1 - x0);
      const z = z0 + r() * (z1 - z0);
      const { earth, field, roof } = paint.at(x, z);
      const edge = earth > 0.04 && earth < 0.4;
      if (earth >= 0.4 || field > 0.3 || roof > 0.01) continue;
      if (Math.abs(z - ROAD_Z) < 7.5 + r() * 2.5) continue;
      if (landHeight(x, z) < -0.75) continue;
      // it grows in patches, and higher along the paths
      const patch = noise(x * 0.16, z * 0.16);
      if (!edge && patch < 0.3 + r() * 0.25) continue;
      spots.push([x, z, (edge ? 0.2 : 0.3) * (0.5 + r() * 0.8)]);
    }
    return spots;
  }
}

/** The trunks of the palms are only painted; near the eye one wants to see their bark. */
function giveBark(palms: THREE.Group, { bark, barkN, barkM }: PlantMaps): void {
  // the picture stands upright, the trunk is measured from foot to top
  const along = (picture: THREE.Texture) => {
    const t = picture.clone();
    t.rotation = Math.PI / 2;
    t.repeat.set(1, 7);
    return t;
  };
  const wood = palms.children
    .map((o) => (o as THREE.Mesh).material as THREE.MeshStandardMaterial)
    .find((m) => !m.map);
  if (!wood) return;
  wood.map = along(bark);
  wood.normalMap = along(barkN);
  wear(wood, along(barkM));
  wood.color.setRGB(7.5, 7.5, 9); // the picture is dark
}

/** Clumps of bamboo: thin green stems that lean outwards, with feathery tops. */
function createBamboos(map: THREE.Texture, spots: Spot[]): THREE.Group {
  const r = seededRandom(9);
  const stems: THREE.BufferGeometry[] = [];
  const leaves: THREE.BufferGeometry[] = [];
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < 26; i++) {
    const a = r() * 6.28;
    const d = Math.sqrt(r()) * 0.75;
    const lean = 1.1 + r() * 2.4;
    const tall = 6.5 + r() * 3.2;
    const foot = new THREE.Vector3(Math.cos(a) * d, 0, Math.sin(a) * d);
    const out = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
    const curve = new THREE.QuadraticBezierCurve3(
      foot,
      foot
        .clone()
        .addScaledVector(out, lean * 0.2)
        .addScaledVector(up, tall * 0.62),
      foot.clone().addScaledVector(out, lean).addScaledVector(up, tall),
    );
    stems.push(new THREE.TubeGeometry(curve, 7, 0.036, 5));
    for (let k = 0; k < 11; k++) {
      const t = 0.42 + (k / 11) * 0.58;
      const at = curve.getPoint(t);
      const size = 1.05 + r() * 0.55;
      const g = new THREE.PlaneGeometry(size, size * 0.8);
      g.rotateX(-0.9 + r() * 0.9);
      g.rotateY(r() * 6.28);
      g.translate(
        at.x + (r() - 0.5) * 0.8,
        at.y - 0.12 + (r() - 0.5) * 0.5,
        at.z + (r() - 0.5) * 0.8,
      );
      const n = at.clone().setY(at.y - 4).normalize().lerp(up, 0.45);
      const normal = g.attributes.normal;
      for (let v = 0; v < normal.count; v++) normal.setXYZ(v, n.x, n.y, n.z);
      leaves.push(g);
    }
  }
  const dummy = new THREE.Object3D();
  const places = spots.map(([x, z, size, turn]) => {
    dummy.position.set(x, landHeight(x, z) - 0.05, z);
    dummy.rotation.y = turn;
    dummy.scale.setScalar(size);
    dummy.updateMatrix();
    return dummy.matrix.clone();
  });
  const leaf = new THREE.MeshLambertMaterial({
    map,
    color: "#f4f7a8",
    emissive: "#141c08",
    emissiveMap: map,
    alphaTest: 0.4,
    side: THREE.DoubleSide,
  });
  leaf.alphaToCoverage = true;
  keepFullFarAway(leaf, map);
  const full = leaf.onBeforeCompile;
  leaf.onBeforeCompile = (shader, renderer) => {
    full.call(leaf, shader, renderer);
    sunThrough(shader, 1.3);
  };
  leaf.customProgramCacheKey = () => "bamboo";
  swaying(leaf, 0.13);
  const stem = new THREE.MeshStandardMaterial({
    color: "#7d8f45",
    roughness: 0.6,
  });
  const group = new THREE.Group();
  group.add(
    ...inPatches(mergeGeometries(stems), stem, places, 48),
    ...inPatches(mergeGeometries(leaves), leaf, places, 48),
  );
  return group;
}
