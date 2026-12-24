import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { keepFullFarAway } from "./Foliage";
import {
  type Spot,
  createBananas,
  createPalms,
  createTreeLine,
} from "./Scenery";
import { Kit, type Look } from "./bazaar/Kit";
import { type Lamp, LampLight } from "./bazaar/LampLight";
import { buildShops } from "./bazaar/shops";
import { motorbike } from "./bazaar/vehicles";
import { noise, seededRandom, smoothstep } from "./layout";

const NAMES = [
  "bazaar/tin",
  "bazaar/tin_n",
  "bazaar/asphalt",
  "bazaar/asphalt_n",
  "bazaar/wood",
  "bazaar/wood_n",
  "bazaar/concrete",
  "bazaar/concrete_n",
  "bazaar/jute",
  "bazaar/jute_n",
  "bazaar/signs",
  "bazaar/leaves",
  "village/dirt",
  "village/dirt_n",
  "village/grass",
  "village/frond",
  "village/banana",
  "village/trees",
] as const;
type Maps = Record<(typeof NAMES)[number], THREE.Texture>;

/** Half the width of the asphalt. */
export const ASPHALT = 3.6;

/** Ground height: flat where people walk, sinking to the ponds behind the shops. */
export function bazaarGround(x: number, z: number): number {
  const ax = Math.abs(x);
  const step = smoothstep(5.9, 6.12, ax) * 0.062;
  const bank = smoothstep(13.5, 19, ax + (noise(z * 0.12, 3) - 0.5) * 3);
  const beyond = smoothstep(33, 40, ax + (noise(z * 0.1, 8) - 0.5) * 6);
  return ax < 12.2 ? step : -1.1 * bank * (1 - beyond);
}

/** Street lamps: side of the road and place along it. */
const STREET: [1 | -1, number][] = [
  [1, -4.6],
  [-1, 5.5],
  [1, 14.2],
  [-1, 23.5],
  [1, 32.6],
  [-1, 42],
  [1, 51],
  [-1, -13.4],
  [1, -22.6],
  [-1, -31.5],
  [1, -40.4],
  [-1, -50],
];
const ORANGE = new THREE.Color("#ffb866");
/** The street lamp beside the tea stall is a real light with sharp shadows. */
const STAGE_LAMP = 0;

/**
 * A roadside bazaar in Bangladesh at night: a straight road, tin shops with strings
 * of bulbs on both sides, dark ponds and big trees behind them.
 */
export class BazaarWorld {
  readonly root = new THREE.Group();
  /** The street lamp and the bulb over the tea stall throw moving shadows. */
  readonly streetLamp = new THREE.SpotLight("#ffb866", 190, 24, 0.95, 0.75, 2);
  readonly stallLamp = new THREE.SpotLight("#ffd19c", 24, 11, 1.18, 0.6, 2);
  readonly materials: Record<Look, THREE.Material>;
  readonly lampLight: LampLight;
  private readonly textures: THREE.Texture[];
  private readonly environment: THREE.Texture;
  private readonly sky: THREE.Mesh;
  private readonly halo = BazaarWorld.haloPicture();

  static async create(renderer: THREE.WebGLRenderer): Promise<BazaarWorld> {
    const loader = new THREE.TextureLoader();
    const base = `${import.meta.env.BASE_URL}textures/`;
    const loaded = await Promise.all(
      NAMES.map((n) => loader.loadAsync(`${base}${n}.webp`)),
    );
    const maps = {} as Maps;
    NAMES.forEach((n, i) => {
      const t = loaded[i];
      if (!n.endsWith("_n")) t.colorSpace = THREE.SRGBColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      maps[n] = t;
    });
    return new BazaarWorld(renderer, maps);
  }

  private constructor(renderer: THREE.WebGLRenderer, maps: Maps) {
    this.textures = Object.values(maps);
    this.materials = BazaarWorld.surfaces(maps);
    this.sky = BazaarWorld.nightSky();
    this.environment = BazaarWorld.skyLight(renderer, this.sky);

    const kit = new Kit();
    const { lamps, screens, bulbs } = buildShops(kit);
    kit.base.identity();
    this.streetPoles(kit, lamps, bulbs);
    BazaarWorld.parkedBikes(kit);
    // the bulbs over the stage are partly replaced by a real light
    for (const l of lamps)
      if (l.at.x > 0 && l.at.x < 7 && Math.abs(l.at.z) < 2.6)
        l.light.multiplyScalar(0.62);
    this.lampLight = new LampLight(lamps, screens);

    const goods = kit.build(this.materials);
    for (const mesh of goods.children as THREE.Mesh[]) {
      // things near the tea stall throw sharp shadows, the roofs do not
      mesh.geometry.computeBoundingBox();
      const { min, max } = mesh.geometry.boundingBox!;
      mesh.castShadow =
        mesh.name !== "tin" &&
        mesh.name !== "glow" &&
        min.z < 12 &&
        max.z > -12;
    }
    const contact = BazaarWorld.contactShade(renderer, goods);
    this.textures.push(contact.texture);

    const trees = createTreeLine(maps["village/trees"]);
    (trees.material as THREE.MeshBasicMaterial).color.set("#0d141c");
    trees.scale.setScalar(1.35);
    this.root.add(
      goods,
      BazaarWorld.land(maps, contact.texture),
      BazaarWorld.ponds(),
      createPalms(
        maps["village/frond"],
        BazaarWorld.behindShops(9, 12, 16, 40),
        bazaarGround,
      ),
      createBananas(
        maps["village/banana"],
        BazaarWorld.behindShops(21, 16, 13.2, 17),
        bazaarGround,
      ),
      BazaarWorld.bigTrees(maps["bazaar/leaves"]),
      trees,
      this.sky,
    );
    this.lampLight.lightAll(this.root);
    const moon = new THREE.DirectionalLight("#93b2ff", 1.15);
    moon.position.set(-40, 70, -60);
    this.root.add(
      this.glow(bulbs),
      new THREE.HemisphereLight("#5873b8", "#1c1a18", 1.0),
      moon,
    );

    const [side, z] = STREET[STAGE_LAMP];
    this.streetLamp.position.set(side * 4.35, 6.5, z);
    this.streetLamp.target.position.set(side * 3.4, 0, z + 2.2);
    this.stallLamp.position.set(5.75, 3.0, 0.45);
    this.stallLamp.target.position.set(5.6, 0, 0.4);
    for (const l of [this.streetLamp, this.stallLamp]) {
      l.castShadow = true;
      l.shadow.mapSize.set(2048, 2048);
      l.shadow.bias = -0.0006;
      l.shadow.normalBias = 0.025;
      l.shadow.radius = 3;
      l.shadow.camera.near = 0.4;
      this.root.add(l, l.target);
    }
  }

  /** Puts the bazaar, its air and its light into a scene. */
  addTo(scene: THREE.Scene): void {
    scene.add(this.root);
    scene.fog = new THREE.FogExp2("#0a1018", 0.0085);
    scene.environment = this.environment;
    scene.environmentIntensity = 1;
  }

  update(camera: THREE.Camera): void {
    this.sky.position.copy(camera.position);
  }

  private static surfaces(maps: Maps): Record<Look, THREE.Material> {
    const picture = (
      name: "tin" | "wood" | "concrete" | "jute",
      roughness: number,
      metalness = 0,
    ) =>
      new THREE.MeshStandardMaterial({
        map: maps[`bazaar/${name}`],
        normalMap: maps[`bazaar/${name}_n`],
        vertexColors: true,
        roughness,
        metalness,
        side:
          name === "tin" || name === "jute"
            ? THREE.DoubleSide
            : THREE.FrontSide,
      });
    const plain = (roughness: number, metalness = 0) =>
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness,
        metalness,
        side: THREE.DoubleSide,
      });
    return {
      tin: picture("tin", 0.72, 0.15),
      wood: picture("wood", 0.8),
      concrete: picture("concrete", 0.9),
      jute: picture("jute", 0.95),
      paint: plain(0.85),
      shiny: plain(0.32),
      metal: plain(0.36, 0.75),
      sign: new THREE.MeshStandardMaterial({
        map: maps["bazaar/signs"],
        roughness: 0.55,
        emissiveMap: maps["bazaar/signs"],
        emissive: "#ffffff",
        emissiveIntensity: 0.1,
      }),
      glow: new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(5, 5, 5),
        fog: false,
      }),
    };
  }

  /** Asphalt, painted lines, dusty shoulders and grass in one ground. */
  private static land(maps: Maps, contact: THREE.Texture): THREE.Mesh {
    const xs: number[] = [];
    for (let x = -95; x <= 95; ) {
      xs.push(x);
      const ax = Math.abs(x);
      x += ax < 6.6 ? 0.125 : ax < 14 ? 0.5 : ax < 42 ? 1 : 6;
    }
    const zs: number[] = [];
    for (let z = -100; z <= 100; z += Math.abs(z) < 65 ? 1 : 5) zs.push(z);
    const position: number[] = [];
    for (const z of zs)
      for (const x of xs) {
        // a little lower than the shop floors that lie on it
        const floor = Math.abs(x) > 6 && Math.abs(x) < 12.3 ? 0.03 : 0;
        position.push(x, bazaarGround(x, z) - floor, z);
      }
    const index: number[] = [];
    const w = xs.length;
    for (let r = 0; r < zs.length - 1; r++)
      for (let c = 0; c < w - 1; c++) {
        const a = r * w + c;
        index.push(a, a + w, a + 1, a + 1, a + w, a + w + 1);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
    const uv = position.flatMap((_, i) =>
      i % 3 === 0 ? [position[i] / 2.6, -position[i + 2] / 2.6] : [],
    );
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(index);
    g.computeVertexNormals();
    const material = new THREE.MeshStandardMaterial({
      map: maps["village/dirt"],
      normalMap: maps["village/dirt_n"],
      roughness: 0.93,
    });
    material.onBeforeCompile = (s) => {
      s.uniforms.uRoad = { value: maps["bazaar/asphalt"] };
      s.uniforms.uRoadN = { value: maps["bazaar/asphalt_n"] };
      s.uniforms.uContact = { value: contact };
      s.uniforms.uGrass = { value: maps["village/grass"] };
      s.vertexShader = s.vertexShader
        .replace(
          "#include <common>",
          "#include <common>\nvarying vec3 vGround;",
        )
        .replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nvGround = position;",
        );
      s.fragmentShader = s.fragmentShader
        .replace(
          "#include <common>",
          /* glsl */ `#include <common>
          varying vec3 vGround;
          uniform sampler2D uRoad, uRoadN, uGrass, uContact;
          float gRoad, gPaint;
          float gHash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
          float gNoise(vec2 p) {
            vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
            return mix(mix(gHash(i), gHash(i + vec2(1, 0)), f.x), mix(gHash(i + vec2(0, 1)), gHash(i + vec2(1, 1)), f.x), f.y);
          }`,
        )
        .replace(
          "#include <map_fragment>",
          /* glsl */ `
          float ax = abs(vGround.x);
          float side = sign(vGround.x);
          vec2 roadUv = vGround.xz / 4.5;
          vec3 cDirt = texture2D(map, vMapUv).rgb * mix(0.62, 1.0, gNoise(vGround.xz * 0.6)) * vec3(0.50, 0.475, 0.46);
          vec3 cRoad = mix(texture2D(uRoad, roadUv).rgb, textureLod(uRoad, roadUv, 7.0).rgb, 0.4);
          vec3 cGrass = texture2D(uGrass, vMapUv).rgb * 0.75;
          float ragged = (gNoise(vec2(vGround.z * 1.3, side * 7.0)) - 0.5) * 0.35 + (gNoise(vec2(vGround.z * 6.0, side * 3.0 + vGround.x * 3.0)) - 0.5) * 0.16;
          gRoad = 1.0 - smoothstep(-0.05, 0.05, ax - ${ASPHALT.toFixed(2)} + ragged);
          // dust carried onto the road, thicker towards the edges
          float dust = smoothstep(2.4, 3.9, ax + gNoise(vGround.xz * vec2(1.6, 0.5)) * 1.5) * 0.62;
          dust *= gNoise(vGround.xz * 3.1) * 0.6 + 0.4;
          // white paint, worn by wheels
          float px = fwidth(vGround.x) + 0.004;
          float pz = fwidth(vGround.z) + 0.004;
          float line = 1.0 - smoothstep(0.055, 0.055 + px, abs(ax - 3.12));
          float dash = (1.0 - smoothstep(0.055, 0.055 + px, ax)) * (1.0 - smoothstep(0.9, 0.9 + pz, abs(mod(vGround.z, 5.4) - 2.7)));
          gPaint = max(line, dash) * smoothstep(0.22, 0.5, gNoise(vGround.xz * vec2(9.0, 5.0)) * 0.55 + gNoise(vGround.xz * 31.0) * 0.45) * 0.9;
          vec3 road = mix(cRoad * 1.75, vec3(0.62, 0.60, 0.55), gPaint);
          road = mix(road, cDirt * 1.15, dust);
          float grass = smoothstep(12.0, 14.0, ax + gNoise(vGround.xz * 0.8) * 2.0);
          diffuseColor.rgb = mix(mix(cDirt, cGrass, grass), road, gRoad);
          // dark where things stand on the ground
          vec2 at = 0.5 - vec2(vGround.x / 28.0, vGround.z / 144.0);
          float under = max(textureLod(uContact, at, 1.6).r * 0.85, max(textureLod(uContact, at, 3.2).r * 0.95, textureLod(uContact, at, 4.6).r * 0.8));
          diffuseColor.rgb *= 1.0 - 0.8 * smoothstep(0.0, 0.95, under);`,
        )
        .replace(
          "#include <roughnessmap_fragment>",
          "float roughnessFactor = mix(roughness, 0.66 - gPaint * 0.1, gRoad);",
        )
        .replace(
          "#include <normal_fragment_maps>",
          /* glsl */ `
          vec3 mapN = mix(texture2D(normalMap, vNormalMapUv).xyz, texture2D(uRoadN, vGround.xz / 4.5).xyz, gRoad) * 2.0 - 1.0;
          normal = normalize(tbn * mapN);`,
        );
    };
    const land = new THREE.Mesh(g, material);
    land.receiveShadow = true;
    return land;
  }

  /** A picture from below of everything that touches the ground, for soft contact shadows. */
  private static contactShade(
    renderer: THREE.WebGLRenderer,
    goods: THREE.Object3D,
  ): THREE.WebGLRenderTarget {
    const target = new THREE.WebGLRenderTarget(1024, 4096, {
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
    });
    const scene = new THREE.Scene();
    scene.overrideMaterial = new THREE.MeshBasicMaterial({
      side: THREE.DoubleSide,
    });
    // Upside down in z, because the camera looks up from below.
    const camera = new THREE.OrthographicCamera(-14, 14, 72, -72, 0, 0.42);
    camera.position.y = 0.07;
    camera.up.set(0, 0, -1);
    camera.lookAt(0, 5, 0);
    const parent = goods.parent;
    scene.add(goods);
    renderer.setRenderTarget(target);
    renderer.clear();
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    scene.remove(goods);
    parent?.add(goods);
    scene.overrideMaterial.dispose();
    return target;
  }

  private static ponds(): THREE.Mesh {
    const g = new THREE.PlaneGeometry(190, 200);
    g.rotateX(-Math.PI / 2);
    const water = new THREE.Mesh(
      g,
      new THREE.MeshStandardMaterial({ color: "#05080a", roughness: 0.07 }),
    );
    water.position.y = -0.72;
    return water;
  }

  /** Random places for plants behind both rows of shops. */
  private static behindShops(
    seed: number,
    count: number,
    from: number,
    to: number,
  ): Spot[] {
    const r = seededRandom(seed);
    return Array.from({ length: count }, (_, i): Spot => {
      const side = i % 2 ? 1 : -1;
      const x = from + r() * (to - from);
      return [side * x, (r() - 0.5) * 120, 0.8 + r() * 0.4, r() * 6];
    });
  }

  /** Big rain trees and mango trees: a trunk with branches and clouds of leaves. */
  private static bigTrees(map: THREE.Texture): THREE.Group {
    const r = seededRandom(12);
    const group = new THREE.Group();
    const leaves = new THREE.MeshLambertMaterial({
      map,
      color: "#c3cfb4",
      emissive: "#0c140b",
      emissiveMap: map,
      alphaTest: 0.4,
      side: THREE.DoubleSide,
    });
    leaves.alphaToCoverage = true;
    keepFullFarAway(leaves, map);
    const bark = new THREE.MeshStandardMaterial({
      color: "#3b3027",
      roughness: 1,
    });
    for (let kind = 0; kind < 3; kind++) {
      const cards: THREE.BufferGeometry[] = [];
      const wood: THREE.BufferGeometry[] = [];
      const wide = [4.6, 3.6, 5.4][kind];
      const tall = [3.0, 3.4, 2.2][kind];
      const middle = [6.6, 6.0, 7.4][kind];
      const clouds = Array.from({ length: 11 }, (_, i) => {
        const a = i * 2.4;
        const d = Math.sqrt(i / 11) * wide * 0.78;
        return new THREE.Vector3(
          Math.cos(a) * d,
          middle + (1 - (d / wide) ** 2) * tall * 0.55 + (r() - 0.5) * 1.4,
          Math.sin(a) * d,
        );
      });
      for (const c of clouds) {
        const from = new THREE.Vector3(0, middle * 0.42, 0);
        const bend = from
          .clone()
          .lerp(c, 0.5)
          .add(new THREE.Vector3(0, -0.5, 0));
        wood.push(
          new THREE.TubeGeometry(
            new THREE.QuadraticBezierCurve3(from, bend, c),
            6,
            0.1,
            5,
          ),
        );
        for (let i = 0; i < 17; i++) {
          const n = new THREE.Vector3(
            r() - 0.5,
            r() * 0.95 - 0.35,
            r() - 0.5,
          ).normalize();
          const g = new THREE.PlaneGeometry(1.9 + r(), 1.9 + r());
          g.rotateZ(r() * 6);
          g.lookAt(
            n
              .clone()
              .add(
                new THREE.Vector3(
                  (r() - 0.5) * 0.9,
                  (r() - 0.5) * 0.9,
                  (r() - 0.5) * 0.9,
                ),
              ),
          );
          const at = c.clone().addScaledVector(n, 1.15 + r() * 0.35);
          g.translate(at.x, at.y, at.z);
          const normal = g.attributes.normal;
          for (let k = 0; k < normal.count; k++)
            normal.setXYZ(k, n.x, n.y, n.z);
          cards.push(g);
        }
      }
      wood.push(
        new THREE.CylinderGeometry(0.24, 0.42, middle * 0.62, 10).translate(
          0,
          middle * 0.29,
          0,
        ),
      );
      const spots: THREE.Matrix4[] = [];
      for (let i = 0; i < 17; i++) {
        const side = (i + kind) % 2 ? 1 : -1;
        const near = r() < 0.62;
        const x = side * (near ? 15.5 + r() * 4 : 36 + r() * 24);
        const z = (r() - 0.5) * 150;
        spots.push(
          new THREE.Matrix4().compose(
            new THREE.Vector3(x, bazaarGround(x, z) - 0.1, z),
            new THREE.Quaternion().setFromAxisAngle(
              new THREE.Vector3(0, 1, 0),
              r() * 6,
            ),
            new THREE.Vector3().setScalar(0.85 + r() * 0.5),
          ),
        );
      }
      for (const [g, m] of [
        [mergeGeometries(cards), leaves],
        [mergeGeometries(wood), bark],
      ] as const) {
        const mesh = new THREE.InstancedMesh(g, m, spots.length);
        spots.forEach((s, i) => mesh.setMatrixAt(i, s));
        group.add(mesh);
      }
    }
    return group;
  }

  /** Concrete poles with cross-arms, sagging wires and orange lamps. */
  private streetPoles(
    kit: Kit,
    lamps: Lamp[],
    bulbs: { at: THREE.Vector3; color: THREE.Color; size: number }[],
  ): void {
    const poles = new Map<number, number[]>([
      [1, []],
      [-1, []],
    ]);
    STREET.forEach(([s, z], i) => {
      const x = s * 5.35;
      poles.get(s)!.push(z);
      kit.add("concrete", new THREE.CylinderGeometry(0.09, 0.16, 8.6, 10), {
        at: [x, 4.3, z],
        color: "#a8a398",
      });
      for (const y of [7.7, 8.25]) {
        kit.box("wood", [1.5, 0.09, 0.09], [x, y, z], "#6a5a48");
        for (const k of [-0.65, -0.3, 0.3, 0.65])
          kit.add("shiny", new THREE.CylinderGeometry(0.03, 0.045, 0.12, 8), {
            at: [x + k, y + 0.1, z],
            color: "#d8d4c8",
          });
      }
      const tip = x - s * 1.0;
      kit.tube(
        "metal",
        [
          [x, 6.1, z],
          [x - s * 0.35, 6.55, z],
          [tip, 6.72, z],
        ],
        0.028,
        "#8a8e92",
        8,
      );
      kit.box("paint", [0.5, 0.1, 0.2], [tip - s * 0.12, 6.7, z], "#7c8084");
      kit.box("glow", [0.32, 0.02, 0.13], [tip - s * 0.12, 6.64, z], ORANGE);
      bulbs.push({
        at: new THREE.Vector3(tip - s * 0.12, 6.58, z),
        color: ORANGE,
        size: 8.5,
      });
      if (i !== STAGE_LAMP)
        lamps.push({
          at: new THREE.Vector3(tip - s * 0.12, 6.5, z),
          light: ORANGE.clone().multiplyScalar(105),
          range: 19,
          hooded: true,
        });
      else
        lamps.push({
          at: new THREE.Vector3(tip - s * 0.12, 6.5, z),
          light: ORANGE.clone().multiplyScalar(26),
          range: 19,
          hooded: true,
        });
    });
    for (const [s, list] of poles) {
      list.sort((a, b) => a - b);
      const ends = [list[0] - 24, ...list, list[list.length - 1] + 24];
      for (let i = 0; i < ends.length - 1; i++)
        for (const [k, y] of [
          [-0.65, 7.86],
          [0.65, 7.86],
          [-0.3, 8.41],
          [0.3, 8.41],
        ]) {
          const x = s * 5.35 + k;
          const a = ends[i];
          const b = ends[i + 1];
          kit.tube(
            "paint",
            Array.from({ length: 7 }, (_, n): [number, number, number] => {
              const t = n / 6;
              return [x, y - Math.sin(t * Math.PI) * 0.55, a + (b - a) * t];
            }),
            0.011,
            "#0c0c0d",
            4,
            18,
          );
        }
    }
  }

  private static parkedBikes(kit: Kit): void {
    const colors = ["#7a1216", "#101418", "#14305c", "#7a1216", "#1c1c20"];
    [
      [5.1, 6.9, 2.5],
      [5.15, 7.7, 2.4],
      [-5.0, -3.4, -0.7],
      [-5.05, 11.5, -2.3],
      [5.0, -13.5, 0.6],
      [-5.1, -19, -0.8],
      [5.1, 24, 2.5],
    ].forEach(([x, z, turn], i) => {
      kit.origin(x, 0, z, turn);
      motorbike(kit, colors[i % colors.length]);
    });
    kit.base.identity();
  }

  /** Soft light around every lamp, as a camera sees it at night. */
  private glow(
    bulbs: { at: THREE.Vector3; color: THREE.Color; size: number }[],
  ): THREE.Group {
    const group = new THREE.Group();
    const sizes = new Map<number, typeof bulbs>();
    for (const b of bulbs) sizes.set(b.size, [...(sizes.get(b.size) ?? []), b]);
    for (const [size, list] of sizes) {
      const g = new THREE.BufferGeometry();
      g.setAttribute(
        "position",
        new THREE.Float32BufferAttribute(
          list.flatMap((b) => b.at.toArray()),
          3,
        ),
      );
      g.setAttribute(
        "color",
        new THREE.Float32BufferAttribute(
          list.flatMap((b) => b.color.toArray()),
          3,
        ),
      );
      const points = new THREE.Points(
        g,
        this.haloMaterial(size, size > 4 ? 0.6 : 0.42),
      );
      points.material.vertexColors = true;
      points.frustumCulled = false;
      group.add(points);
    }
    return group;
  }

  haloMaterial(size: number, opacity: number): THREE.PointsMaterial {
    return new THREE.PointsMaterial({
      map: this.halo,
      size,
      opacity,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    });
  }

  private static haloPicture(): THREE.CanvasTexture {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 128;
    const ink = canvas.getContext("2d")!;
    const g = ink.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (let i = 0; i <= 16; i++) {
      const d = i / 16;
      const a = (1 / (1 + (d * 7) ** 2) - 0.02) * (1 - d ** 3);
      g.addColorStop(d, `rgba(255,255,255,${Math.max(0, a)})`);
    }
    ink.fillStyle = "#000";
    ink.fillRect(0, 0, 128, 128);
    ink.fillStyle = g;
    ink.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(canvas);
  }

  /** Deep blue night with stars and a warm haze over the bazaar. */
  private static nightSky(): THREE.Mesh {
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(300, 48, 32),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        vertexShader: /* glsl */ `
          varying vec3 vDir;
          void main() {
            vDir = position;
            gl_Position = (projectionMatrix * modelViewMatrix * vec4(position, 1.0)).xyww;
          }`,
        fragmentShader: /* glsl */ `
          varying vec3 vDir;
          float hash(vec3 p) { p = fract(p * vec3(127.1, 311.7, 74.7)); p += dot(p, p.yzx + 19.19); return fract((p.x + p.y) * p.z); }
          void main() {
            vec3 d = normalize(vDir);
            float h = max(d.y, 0.0);
            vec3 c = mix(vec3(0.020, 0.036, 0.075), vec3(0.0045, 0.010, 0.030), pow(smoothstep(0.0, 0.7, h), 0.6));
            c += vec3(0.055, 0.030, 0.012) * exp(-h * 9.0);
            vec3 cell = floor(d * 90.0);
            float star = hash(cell);
            vec3 middle = (cell + 0.5 + (vec3(hash(cell + 3.0), hash(cell + 7.0), hash(cell + 11.0)) - 0.5) * 0.6) / 90.0;
            float near = 1.0 - smoothstep(0.0, 0.0016 + 0.0012 * fract(star * 71.0), length(d - normalize(middle)));
            c += vec3(0.85, 0.92, 1.0) * near * step(0.985, star) * smoothstep(0.04, 0.3, h) * (0.35 + fract(star * 317.0));
            gl_FragColor = vec4(c, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
      }),
    );
    sky.frustumCulled = false;
    sky.renderOrder = -2;
    return sky;
  }

  private static skyLight(
    renderer: THREE.WebGLRenderer,
    sky: THREE.Mesh,
  ): THREE.Texture {
    const scene = new THREE.Scene();
    scene.add(sky);
    // the lights of the bazaar, as they mirror in paint and glass
    const warm = new THREE.MeshBasicMaterial({
      color: new THREE.Color(1.6, 0.85, 0.35),
    });
    for (const s of [-1, 1])
      for (let i = -4; i <= 4; i++) {
        const lamp = new THREE.Mesh(new THREE.SphereGeometry(1.1, 8, 6), warm);
        lamp.position.set(s * 26, 4, i * 11);
        scene.add(lamp);
      }
    const ground = new THREE.Mesh(
      new THREE.CircleGeometry(200, 32),
      new THREE.MeshBasicMaterial({ color: "#0e0906" }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -2;
    scene.add(ground);
    const pmrem = new THREE.PMREMGenerator(renderer);
    const map = pmrem.fromScene(scene, 0.03, 0.1, 400).texture;
    pmrem.dispose();
    return map;
  }

  dispose(): void {
    this.root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.geometry) return;
      mesh.geometry.dispose();
      for (const m of [mesh.material].flat()) m.dispose();
    });
    for (const t of this.textures) t.dispose();
    this.halo.dispose();
    this.environment.dispose();
    this.lampLight.dispose();
  }
}
