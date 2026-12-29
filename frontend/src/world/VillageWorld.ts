import * as THREE from "three";
import type { CollisionWorld } from "../engine/Collision";
import { DustSystem } from "./DustSystem";
import { Litter } from "./Litter";
import type { Place } from "./Place";
import { DAY, type Air, type Mood } from "../engine/Mood";
import type { GraphicsProfile } from "../game/SettingsManager";
import {
  createGrass,
  createRice,
  createStubble,
  plantReach,
  thinOut,
} from "./Foliage";
import { blow } from "./wind";
import {
  createBananas,
  createPalms,
  createStrawStack,
  createTreeLine,
  loadHouses,
} from "./Scenery";
import { GROUND_HEIGHT, isColour } from "./pbr";
import { Sky } from "./Sky";
import {
  LAND,
  PLOT,
  bankMask,
  groundHeight,
  isPaddy,
  noise,
  plotMask,
  roadMask,
  smoothstep,
  yardMask,
} from "./layout";

/** Direction to the sun: high, late morning. */
const SUN = new THREE.Vector3(-0.2, 0.74, 0.64).normalize();

/**
 * The village where the story opens: a dirt road between rice fields.
 * The opening film and the game both use this same class,
 * so the place looks the same in both.
 */
export class VillageWorld implements Place {
  readonly root = new THREE.Group();
  readonly sun = new THREE.DirectionalLight("#fff0d6", 3.4);
  readonly dust: DustSystem;
  private readonly sky = new Sky(SUN);
  private readonly textures: THREE.Texture[] = [];
  private readonly environment: THREE.Texture;
  private readonly haze: Air = {
    sun: this.sun,
    way: SUN,
    shafts: new THREE.Color("#ffe2b0").multiplyScalar(0.02),
  };
  private readonly litter = new Litter((x, z) => {
    if (isPaddy(x, z)) return null;
    const earth = Math.max(roadMask(x, z), yardMask(x, z), plotMask(x, z) * 0.35);
    return {
      height: groundHeight(x, z),
      earth,
      grass: 1 - Math.min(1, earth * 3),
      leaves: yardMask(x, z) * 0.5,
    };
  });
  private time = 0;

  /** Downloads the pictures and builds the village. density 1 = normal amount of plants. */
  static async create(
    renderer: THREE.WebGLRenderer,
    density = 1,
  ): Promise<VillageWorld> {
    const loader = new THREE.TextureLoader();
    const names = [
      "dirt",
      "dirt_n",
      "field",
      "field_n",
      "grass",
      "rice",
      "tuft",
      "frond",
      "banana",
      "trees",
      "puff",
    ] as const;
    const base = `${import.meta.env.BASE_URL}textures/village/`;
    const [houses, loaded] = await Promise.all([
      loadHouses(),
      Promise.all(names.map((n) => loader.loadAsync(`${base}${n}.webp`))),
    ]);
    const maps = {} as Record<(typeof names)[number], THREE.Texture>;
    names.forEach((n, i) => {
      const t = loaded[i];
      if (isColour(n)) t.colorSpace = THREE.SRGBColorSpace;
      if (["dirt", "dirt_n", "field", "field_n", "grass"].includes(n))
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
      maps[n] = t;
    });
    return new VillageWorld(renderer, maps, houses, density);
  }

  private constructor(
    renderer: THREE.WebGLRenderer,
    maps: Record<string, THREE.Texture>,
    houses: THREE.Group,
    density: number,
  ) {
    this.textures.push(...Object.values(maps));
    this.environment = this.sky.bakeLight(renderer);
    this.dust = new DustSystem(maps.puff);

    this.sun.castShadow = true;
    const cam = this.sun.shadow.camera;
    cam.left = cam.bottom = -13;
    cam.right = cam.top = 13;
    cam.near = 5;
    cam.far = 75;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.02;
    this.sun.shadow.radius = 2.5;
    this.focus(new THREE.Vector3(3, 0, 0));

    this.root.add(
      this.sky.mesh,
      this.sun,
      this.sun.target,
      new THREE.HemisphereLight("#e3e9ec", "#a08c60", 0.75),
      VillageWorld.createLand(maps),
      createRice(maps.rice, density),
      createGrass(maps.tuft, density),
      createStubble(density),
      createPalms(maps.frond),
      createBananas(maps.banana),
      createStrawStack(maps.field),
      houses,
      createTreeLine(maps.trees),
      this.dust.points,
      this.litter.root,
    );
  }

  /** Puts the village, its air and its light into a scene. */
  addTo(scene: THREE.Scene): void {
    scene.add(this.root);
    scene.background = null;
    scene.fog = new THREE.Fog("#bcd3e2", 45, 380);
    scene.environment = this.environment;
    scene.environmentIntensity = 0.8;
  }

  /** Keeps people on the road and in the farmer's plot. */
  addWalls(world: CollisionWorld): void {
    const wall = (x0: number, x1: number, z0: number, z1: number) =>
      world.addBox(
        new THREE.Box3(
          new THREE.Vector3(x0, -1, z0),
          new THREE.Vector3(x1, 50, z1),
        ),
      );
    const end = 32;
    wall(-60, -2.3, -end, end); // left field
    wall(2.3, 60, -end, PLOT.z0 - 0.2); // right fields, before and after the plot
    wall(2.3, 60, PLOT.z1 + 0.2, end);
    wall(PLOT.x1 - 0.2, 60, PLOT.z0 - 1, PLOT.z1 + 1);
    wall(-60, 60, end, end + 10);
    wall(-60, 60, -end - 10, -end);
  }

  readonly ground = groundHeight;

  /** The camera may swing over the fields, but not down between the stalks. */
  lowest(x: number, z: number): number {
    return isPaddy(x, z) ? 1.15 : 0.3;
  }

  exposure(): number {
    return 1;
  }

  mood(): Mood {
    return { grade: DAY, air: this.haze };
  }

  dusty(): boolean {
    return true;
  }

  setQuality({ shadowSize, plants, grass, sight }: GraphicsProfile): void {
    const { sun } = this;
    sun.castShadow = shadowSize > 0;
    if (shadowSize > 0 && sun.shadow.mapSize.x !== shadowSize) {
      sun.shadow.mapSize.set(shadowSize, shadowSize);
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
    }
    thinOut(this.root, plants);
    this.litter.setReach(grass);
    plantReach.value = sight;
  }

  /** Sharp shadows follow this point. */
  focus(point: THREE.Vector3): void {
    // Move in whole steps, so shadow edges do not shimmer.
    const x = Math.round(point.x * 2) / 2;
    const z = Math.round(point.z * 2) / 2;
    this.sun.target.position.set(x, 0, z);
    this.sun.position.set(x, 0, z).addScaledVector(SUN, 38);
  }

  update(dt: number, camera: THREE.Camera): void {
    this.time += dt;
    blow(dt);
    this.sky.update(this.time);
    this.sky.mesh.position.copy(camera.position);
    this.dust.update(dt);
    this.litter.update(camera.position, 2);
  }

  /** Lines that are close together near the road and far apart in the distance. */
  private static gridLines(from: number, to: number, fine: number): number[] {
    const lines: number[] = [];
    let v = -LAND - 45;
    while (v < LAND + 45) {
      lines.push(v);
      const away = Math.max(0, from - v, v - to);
      v += fine + Math.min(5, away * 0.05);
    }
    lines.push(LAND + 45);
    return lines;
  }

  private static createLand(maps: Record<string, THREE.Texture>): THREE.Mesh {
    const xs = VillageWorld.gridLines(-4, 14, 0.16);
    const zs = VillageWorld.gridLines(-12, 14, 0.24);
    const count = xs.length * zs.length;
    const position = new Float32Array(count * 3);
    const uv = new Float32Array(count * 2);
    const splat = new Float32Array(count * 3);
    const color = new Float32Array(count * 3);
    let i = 0;
    for (const z of zs) {
      for (const x of xs) {
        position.set([x, groundHeight(x, z), z], i * 3);
        uv.set([x / 2.6, -z / 2.6], i * 2);
        const road = roadMask(x, z);
        const yard = yardMask(x, z);
        const plot = plotMask(x, z) * (1 - road);
        const worn = noise(x * 0.8, z * 0.8);
        const dirt = Math.max(road, yard);
        // dusty, trampled ground in the middle of the plot
        const dusty =
          plot *
          (1 -
            smoothstep(
              0.5,
              1.2,
              Math.hypot((x - 4.5) / 4.5, z / 5) + worn * 0.4,
            ));
        const soil = Math.max(plot, bankMask(x, z) * 0.55);
        // a worn strip of grass between the wheel tracks
        const strip =
          Math.exp(-((x / 0.24) ** 2)) * noise(z * 0.35, 5) * (1 - plot) * 0.75;
        splat.set([Math.max(dirt - strip, dusty * 0.6), soil, 0], i * 3);
        // light dust in the wheel tracks, darker damp soil in the fields
        const rut = Math.exp(-(((Math.abs(x) - 0.78) / 0.3) ** 2)) * road;
        const shade = 0.6 + noise(x * 0.23 + 50, z * 0.23) * 0.2 + rut * 0.2;
        color.set([shade, shade * 0.96, shade * 0.9], i * 3);
        i++;
      }
    }
    const index: number[] = [];
    const w = xs.length;
    for (let r = 0; r < zs.length - 1; r++)
      for (let c = 0; c < w - 1; c++) {
        const a = r * w + c;
        index.push(a, a + w, a + 1, a + 1, a + w, a + w + 1);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(position, 3));
    g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    g.setAttribute("splat", new THREE.BufferAttribute(splat, 3));
    g.setAttribute("color", new THREE.BufferAttribute(color, 3));
    g.setIndex(index);
    g.computeVertexNormals();

    const material = new THREE.MeshStandardMaterial({
      map: maps.dirt,
      normalMap: maps.dirt_n,
      normalScale: new THREE.Vector2(0.9, 0.9),
      roughness: 0.97,
      vertexColors: true,
      envMapIntensity: 0.8,
    });
    material.onBeforeCompile = (s) => {
      s.uniforms.uField = { value: maps.field };
      s.uniforms.uFieldN = { value: maps.field_n };
      s.uniforms.uGrass = { value: maps.grass };
      s.vertexShader = s.vertexShader
        .replace(
          "#include <common>",
          "#include <common>\nattribute vec3 splat;\nvarying vec3 vSplat;",
        )
        .replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nvSplat = splat;",
        );
      s.fragmentShader = s.fragmentShader
        .replace(
          "#include <common>",
          "#include <common>\nvarying vec3 vSplat;\nuniform sampler2D uField, uFieldN, uGrass;\nvec2 gMix;\nfloat gTop;" + GROUND_HEIGHT,
        )
        .replace(
          "#include <map_fragment>",
          /* glsl */ `
          vec4 dirtAt = texture2D(map, vMapUv), soilAt = texture2D(uField, vMapUv * 1.1), grassAt = texture2D(uGrass, vMapUv * 1.3);
          vec3 cDirt = dirtAt.rgb, cSoil = soilAt.rgb, cGrass = grassAt.rgb;
          // the texture itself breaks up the border between two grounds
          float grain = dot(cGrass, vec3(1.3)) + dot(cSoil, vec3(0.35)) - 0.75;
          gMix.x = smoothstep(0.28, 0.72, vSplat.y + grain * 0.35);
          gMix.y = smoothstep(0.28, 0.72, vSplat.x + grain * 0.35);
          // stones and clods stick out of the grass
          gMix = vec2(gOver(gMix.x, soilAt.a, grassAt.a), gOver(gMix.y, dirtAt.a, mix(grassAt.a, soilAt.a, gMix.x)));
          gTop = gHigh(mix(mix(grassAt.a, soilAt.a, gMix.x), dirtAt.a, gMix.y));
          diffuseColor.rgb *= mix(mix(cGrass, cSoil, gMix.x), cDirt, gMix.y);`,
        )
        .replace("#include <roughnessmap_fragment>", "float roughnessFactor = roughness - gTop * 0.14;")
        .replace(
          "#include <aomap_fragment>",
          "reflectedLight.indirectDiffuse *= mix(0.62, 1.12, gTop);",
        )
        .replace(
          "#include <normal_fragment_maps>",
          /* glsl */ `
          vec3 mapN = mix(texture2D(uFieldN, vMapUv * 1.1).xyz, texture2D(normalMap, vNormalMapUv).xyz, gMix.y) * 2.0 - 1.0;
          mapN.xy *= normalScale;
          normal = normalize(tbn * mapN);`,
        );
    };
    const land = new THREE.Mesh(g, material);
    land.receiveShadow = true;
    land.renderOrder = 2; // after the crops that hide most of it
    return land;
  }

  dispose(): void {
    this.root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.geometry) return;
      mesh.geometry.dispose();
      for (const m of [mesh.material].flat()) m.dispose();
    });
    this.sun.shadow.map?.dispose();
    this.litter.dispose();
    for (const t of this.textures) t.dispose();
    this.environment.dispose();
  }
}
