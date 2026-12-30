import * as THREE from "three";
import type { CollisionWorld } from "../../engine/Collision";
import { DAY, EVENING, INDOORS, NIGHT, STORM, STORM_NIGHT, blendGrades, type Air, type Mist, type Mood } from "../../engine/Mood";
import { rim } from "../../engine/rim";
import { GRAPHICS, type GraphicsProfile } from "../../game/SettingsManager";
import { DustSystem } from "../DustSystem";
import { plantReach, thinOut } from "../Foliage";
import { blow, wind } from "../wind";
import { getsWet, rained, soak } from "../wet";
import type { Place } from "../Place";
import { type RestPlace, bench } from "../RestPlace";
import { createTreeLine } from "../Scenery";
import { type Hour, Sky } from "../Sky";
import { SunLight } from "../SunLight";
import { ASPHALT } from "../asphalt.glsl";
import type { Look } from "../bazaar/Kit";
import { Halos } from "../bazaar/Halos";
import { PrintShop } from "../bazaar/PrintShop";
import { type LampGrid, LampLight } from "../bazaar/LampLight";
import { LANDSCAPE, LIVING } from "../layers";
import { Litter } from "../Litter";
import { Fireflies } from "./Fireflies";
import { WaterPlants } from "./WaterPlants";
import { ClothShop } from "../rooms/ClothShop";
import { ShoeShop } from "../rooms/ShoeShop";
import { LitRoom } from "../rooms/LitRoom";
import { RoomAir } from "../rooms/RoomAir";
import { Salon } from "../salon/Salon";
import { Building, BuildingKit, loadBuilding } from "./Building";
import { BambooBridge } from "./BambooBridge";
import { Boats } from "./Boats";
import { Greenery } from "./Greenery";
import { Petals } from "./Petals";
import { Ground } from "./Ground";
import { Animals } from "./animals/Animals";
import { type BeastModels, loadBeasts } from "./animals/Beast";
import { createLand } from "./Land";
import { lightHouses } from "./houseLights";
import { Laundry } from "./Laundry";
import { LandPaint } from "./LandPaint";
import { Sight } from "./Sight";
import { SIGHT, Tempest } from "./Tempest";
import { createNamePost, createSchoolyard } from "./schoolyard";
import { type Timber, createTimber } from "./Trees";
import { Water } from "./Water";
import { POSTS, createGate } from "./gate";
import type { MapParts } from "./mapPicture";
import type { TreeBark } from "../props/CampFire";
import { MeetingGround } from "../props/MeetingGround";
import { type BuildingName, SITES } from "./places";
import {
  BAMBOO_BRIDGE,
  BRIDGE,
  DEN,
  FIELDS,
  JETTY,
  LIMIT,
  ROAD_Z,
  type Rect,
  SHEET,
  WATER,
  insideBanks,
  landHeight,
} from "./plan";
import { isColour, wear } from "../pbr";
import { touchLeaves } from "../yielding";
import { solidify } from "./solidify";
import {
  PRESS_HOUSE,
  PRESS_RECT,
  SHED,
  POLES,
  createShops,
  createStructures,
  ghatSeats,
  ghatRects,
  shopRects,
  stallRects,
} from "./structures";

/** The same late morning sun as in the village of the opening film. */
const SUN = new THREE.Vector3(-0.2, 0.74, 0.64).normalize();
/** The welcome board hangs over the road here. */
const GATE_X = 52;
/** The clothes shop stands here, on the same side as the salon. */
const CLOTH_X = -9.6;
/** And beside it the shoe shop. */
const SHOES_X = -18.5;

/** The floors of the shops one can enter. */
const SHOP_FLOORS: Rect[] = [
  [-3, -5.8, 3, 0.9],
  [CLOTH_X - 3, -5.4, CLOTH_X + 3, 2.1],
  [SHOES_X - 3, -5.4, SHOES_X + 3, 2.1],
];
/** Floors that belong to no house. */
const CROSSINGS: Rect[] = [
  BRIDGE,
  BAMBOO_BRIDGE,
  JETTY,
  // the steps of the pond, with the landing above them
  ...ghatRects().map(([x0, z0, x1, z1]): Rect => [x0 - 1, z0 - 1, x1 + 1, z1 + 1]),
];

/** The board with Rahim's name, where the path comes to his yard. */
const NAME_POST: [number, number, number] = [30.3, 0, -122.4];

/** These are not drawn from far away; trees hide them there anyway. */
const SMALL_HOUSES = new Set<BuildingName>(["hut", "mud", "khor", "mitu", "dalan"]);

/** The air of the whole village in which the lamps of the night shine. */
const LAMP_AIR: LampGrid = {
  min: new THREE.Vector3(-112, 0, -128),
  size: { x: 324, y: 10, z: 284 },
  cell: 0.75,
};

/** Sun, sky and haze by day and under the moon. */
const DAYLIGHT = {
  sun: ["#fff0d6", 3.4],
  sky: ["#e3e9ec", "#a08c60", 0.75],
  haze: ["#bcd3e2", 45, 380],
  around: 0.8,
  dust: "#ffffff",
  shafts: ["#ffe2b0", 0.02],
  lamps: 0,
  trees: 1,
} as const;
const LATE_LIGHT = {
  sun: ["#ffb56e", 3.5],
  sky: ["#dccbc4", "#a88250", 0.95],
  haze: ["#dcae86", 40, 340],
  around: 0.74,
  dust: "#ffdcb0",
  shafts: ["#ffb868", 0.034],
  lamps: 0,
  trees: 0.86,
} as const;
const MOONLIGHT = {
  sun: ["#83a6ff", 1.2],
  sky: ["#5f7cb8", "#1c2230", 1.1],
  haze: ["#0a111f", 30, 300],
  around: 3,
  dust: "#141a26",
  shafts: ["#7d9cff", 0.009],
  lamps: 0.0016,
  trees: 0.05,
} as const;

/** The night of the storm: no moon and no lamps, only what comes through the clouds. */
const STORM_LIGHT = {
  sun: "#7f93b8",
  strength: 0.95,
  sky: ["#66789a", "#2a3038", 1.7],
  haze: new THREE.Color(0.014, 0.0185, 0.026),
  around: 3.1,
} as const;
/** What lightning adds to them. */
const FLASH = { sun: 3.6, sky: 1.3, around: 3, haze: new THREE.Color(0.07, 0.085, 0.125) };

const LIGHTS = { day: DAYLIGHT, evening: LATE_LIGHT, night: MOONLIGHT };
const GRADES = { day: DAY, evening: EVENING, night: NIGHT };
/** How strongly the glass of the lamps shines. */
const LAMPS_ON = { day: 0, evening: 0.55, night: 1 };

/** So much of the water stands on the roads on the morning after the storm. */
const MORNING_AFTER = 0.85;

/**
 * Mist over fields and water: hardly any at noon, a golden veil in the evening, blue banks
 * under the moon. thick = what a metre of it hides at the ground.
 */
const MISTS = {
  day: { colour: "#c9d8df", bright: 0.62, thick: 0.0016, high: 1.6 },
  evening: { colour: "#f0bb8c", bright: 0.62, thick: 0.0075, high: 1.5 },
  night: { colour: "#6f8cc4", bright: 0.075, thick: 0.017, high: 1.25 },
  /** While the land dries after rain. */
  damp: 0.011,
} as const;

/** How strongly light from behind shines round people. */
const RIMS = { day: 0.6, evening: 1.5, night: 1.9 };

const MOON_BLUE = new THREE.Color(0.7, 0.9, 1.5);

const PICTURES = [
  "village/dirt",
  "village/dirt_n",
  "village/grass",
  "village/field",
  "village/trees",
  "village/frond",
  "village/banana",
  "village/tuft",
  "village/rice",
  "village/mustard",
  "village/puff",
  "bazaar/asphalt",
  "bazaar/asphalt_n",
  "bazaar/leaves",
  "bazaar/tin",
  "bazaar/tin_n",
  "bazaar/tin_m",
  "bazaar/wood",
  "bazaar/wood_n",
  "bazaar/wood_m",
  "bazaar/concrete",
  "bazaar/concrete_n",
  "bazaar/concrete_m",
  "bazaar/jute",
  "bazaar/jute_n",
  "bazaar/jute_m",
  "bazaar/signs",
  "valopur/gate",
  "valopur/bark",
  "valopur/bark_n",
  "valopur/bark_m",
  "valopur/straw",
] as const;
type Maps = Record<(typeof PICTURES)[number], THREE.Texture>;

/**
 * ভালোপুর, the village of the game, by day and by night: the bazaar on the paved main road, school,
 * mosque, temple, health centre and Union Parishad, hamlets, fields, pond and river.
 * Where everything lies is written in plan.ts.
 */
export class ValopurWorld implements Place {
  readonly root = new THREE.Group();
  readonly dust: DustSystem;
  readonly salon: Salon;
  readonly cloth: ClothShop;
  readonly shoes: ShoeShop;
  /** The printing house of the bazaar. */
  readonly print: PrintShop;
  readonly water: Water;
  readonly buildings: Building[];
  readonly boats: Boats;
  readonly bamboo: BambooBridge;
  readonly animals: Animals;
  /** Benches, chairs and beds. */
  readonly rests: RestPlace[];
  /** Tin, wood, paint...: what the things of the village are made of. */
  readonly surfaces: Record<Look, THREE.Material>;
  /** The bark of the trees, for wood that lies about. */
  readonly bark: TreeBark;
  /** For trees that the storm has thrown down. */
  readonly timber: Timber;
  /** Everybody who walks through the shops takes their light from here. */
  readonly air: RoomAir;
  private readonly floors = new Ground();
  private readonly paint: LandPaint;
  private readonly light: SunLight;
  private readonly sight = new Sight();
  private readonly greenery: Greenery;
  /** Stones, fallen leaves and wild flowers. */
  private readonly litter: Litter;
  private readonly fireflies: Fireflies;
  private readonly laundry: Laundry;
  /** Petals and leaves in the wind. */
  private readonly petals: Petals;
  private readonly textures: THREE.Texture[];
  private readonly kit: BuildingKit;
  private readonly sky = new Sky(SUN);
  private readonly fog = new THREE.Fog("#fff");
  private readonly environment: THREE.Texture;
  /** The light of the night sky is worked out when it is needed. */
  private darkness?: THREE.Texture;
  private readonly heaven = new THREE.HemisphereLight();
  /** The painted forest far away. */
  private readonly forest: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly forestColor: THREE.Color;
  private readonly lampLight: LampLight;
  /** What stands on the school field on the day of the first meeting. */
  readonly meeting: MeetingGround;
  /** Dust and mist, in which sunbeams and lamp light can be seen. */
  private readonly haze: Air & { lamps: NonNullable<Air["lamps"]>; mist: Mist };
  private readonly halos = new Halos();
  private readonly shine: THREE.Group;
  /** How strongly the glass of the lamps shines. */
  private readonly glowing = { value: 0 };
  private readonly renderer: THREE.WebGLRenderer;
  private scene?: THREE.Scene;
  private hour: Hour = "day";
  /** By day: how far the afternoon has gone, 0 = noon, 1 = nearly evening. */
  private late = 0;
  /** Dark clouds over the day, 0..1. */
  private storm = 0;
  /** Rain, wind, lightning and flood in the night of the storm. */
  readonly tempest: Tempest;
  private readonly walls: ((world: CollisionWorld) => void)[] = [];
  private time = 0;
  /** Where Shanto is. */
  private readonly hero = new THREE.Vector3();
  private readonly eye = new THREE.Vector3();
  private readonly golden = new THREE.Color();

  static async create(renderer: THREE.WebGLRenderer): Promise<ValopurWorld> {
    const loader = new THREE.TextureLoader();
    const base = import.meta.env.BASE_URL;
    const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const names = [...new Set(SITES.map(({ model }) => model))];
    const clothShop = ClothShop.load();
    const [kit, beasts, models, salon, cloth, shoes, shade, clothShade, , ...loaded] = await Promise.all([
      BuildingKit.load(anisotropy),
      loadBeasts(),
      Promise.all(names.map(loadBuilding)),
      Salon.load(),
      clothShop,
      ShoeShop.load(clothShop),
      loader.loadAsync(`${base}models/places/salon_ground.webp`),
      loader.loadAsync(`${base}models/places/asha_ground.webp`),
      PrintShop.letters(),
      ...PICTURES.map((n) => loader.loadAsync(`${base}textures/${n}.webp`)),
    ]);
    const maps = {} as Maps;
    PICTURES.forEach((n, i) => {
      const t = loaded[i];
      if (isColour(n)) t.colorSpace = THREE.SRGBColorSpace;
      if (!/frond|banana|tuft|leaves|puff|rice|mustard/.test(n))
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = anisotropy;
      maps[n] = t;
    });
    const byName = Object.fromEntries(
      names.map((name, i) => [name, models[i]]),
    ) as Record<BuildingName, (typeof models)[number]>;
    const buildings = SITES.map(
      ({ model, at, turns, tint }) =>
        new Building(kit, byName[model], at[0], at[1], turns, tint),
    );
    return new ValopurWorld(
      renderer,
      [kit, buildings],
      [salon, cloth, shoes],
      [shade, clothShade],
      maps,
      beasts,
    );
  }

  private constructor(
    renderer: THREE.WebGLRenderer,
    [kit, buildings]: [BuildingKit, Building[]],
    [salon, cloth, shoes]: [Salon, ClothShop, ShoeShop],
    shades: [salon: THREE.Texture, cloth: THREE.Texture],
    maps: Maps,
    beasts: BeastModels,
  ) {
    this.renderer = renderer;
    this.salon = salon;
    this.cloth = cloth;
    this.shoes = shoes;
    cloth.standAt(CLOTH_X);
    shoes.standAt(SHOES_X);
    this.kit = kit;
    this.buildings = buildings;
    this.air = new RoomAir([salon, cloth, shoes, ...buildings]);
    for (const { fans } of [salon, cloth, shoes])
      for (const fan of fans) this.air.follow(fan, 0, false);
    for (const building of buildings) this.floors.add(...building.floors());
    this.textures = [...shades, ...Object.values(maps)];
    this.dust = new DustSystem(
      maps["village/puff"],
      new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(0, 0, ROAD_Z),
    );
    this.environment = this.sky.bakeLight(renderer);
    this.light = new SunLight(
      SUN,
      DAYLIGHT.sun[0],
      DAYLIGHT.sun[1],
      new THREE.Box3(
        new THREE.Vector3(SHEET[0], -4, SHEET[1]),
        new THREE.Vector3(SHEET[2], 16, SHEET[3]),
      ),
    );
    this.focus(new THREE.Vector3(0, 0, 1));
    this.water = new Water(SUN, this.fog);

    const shops = shopRects();
    const stalls = stallRects();
    this.paint = new LandPaint([
      ...shops.map((rect) => ({ rect, dark: 0.7 })),
      ...stalls.map((rect) => ({ rect, dark: 0.45 })),
      { rect: [-3, -5.8, 3, 0], dark: 0.02 },
      ...[CLOTH_X, SHOES_X].map((x) => ({
        rect: [x - 3.7, -5.6, x + 3.7, 2] as Rect,
        dark: 0.02,
      })),
      { rect: BRIDGE, dark: 0.02 },
      ...buildings.map(({ rect }) => ({ rect, dark: 0.55 })),
    ]);
    this.tempest = new Tempest(this.fog, this.paint.ground);
    const { flash, bolt } = this.tempest.lightning;
    this.sky.joinStorm(flash, bolt, this.fog.color);
    const surfaces = this.createSurfaces(maps);
    this.surfaces = surfaces;
    this.bark = { map: maps["valopur/bark"], normalMap: maps["valopur/bark_n"], light: maps["valopur/bark_m"] };
    const gate = createGate(surfaces, maps["valopur/gate"]);
    gate.position.set(GATE_X, 0, ROAD_Z);
    const land = createLand(
      {
        dirt: maps["village/dirt"],
        dirtN: maps["village/dirt_n"],
        grass: maps["village/grass"],
        field: maps["village/field"],
        asphalt: maps["bazaar/asphalt"],
        asphaltN: maps["bazaar/asphalt_n"],
      },
      this.paint,
      [
        { picture: shades[0], x: 0, wide: 5 },
        // the shoe shop is built like the clothes shop and shades the ground like it
        { picture: shades[1], x: CLOTH_X, wide: 4.4 },
        { picture: shades[1], x: SHOES_X, wide: 4.4 },
      ],
    );
    const plants = {
      rice: maps["village/rice"],
      mustard: maps["village/mustard"],
      tuft: maps["village/tuft"],
      frond: maps["village/frond"],
      banana: maps["village/banana"],
      leaves: maps["bazaar/leaves"],
      bark: maps["valopur/bark"],
      barkN: maps["valopur/bark_n"],
      barkM: maps["valopur/bark_m"],
    };
    this.greenery = new Greenery(plants, this.paint, this.sight);
    this.timber = createTimber(plants);
    // the trees above were planted as if there were still a field
    this.paint.trample(DEN);
    this.litter = this.createLitter();
    const waterPlants = new WaterPlants(CROSSINGS);
    this.fireflies = new Fireflies(LIMIT, (x, z) => {
      const { earth, field, roof } = this.paint.at(x, z);
      return Math.abs(z - ROAD_Z) < 14 || roof > 0.01 ? 0 : (1 - earth) * (1 - field * 0.7);
    });
    const mustard = FIELDS.filter(({ crop }) => crop === "mustard").map(({ rect }) => rect);
    this.petals = new Petals(
      this.greenery.sources,
      {
        ground: (x, z) => this.ground(x, z, 1),
        water: (x, z) => (this.depth(x, z) > 0.02 ? this.waterAt(x, z) : null),
        mustard: (x, z) => mustard.some(([x0, z0, x1, z1]) => x > x0 && x < x1 && z > z0 && z < z1),
        roofed: (x, z) => this.paint.at(x, z).roof > 0.1,
      },
      GRAPHICS.max.petals,
    );
    const { rows, seats, lamps } = createShops(surfaces);
    this.print = new PrintShop(surfaces, PRESS_HOUSE, ROAD_Z);
    this.rests = [
      ...seats,
      ...ghatSeats(),
      ...buildings.flatMap((building) => building.places()),
      // the benches at the salon and on the two verandas
      bench(1.62, 0.48, 0.92, 0, 0.8),
      bench(2.2, 0.5, -2.55, -Math.PI / 2, 1.2, true),
      bench(CLOTH_X - 1.98, 0.48, 1.22, 0, 0.9),
      bench(SHOES_X - 1.98, 0.48, 1.22, 0, 0.9),
    ];
    this.bamboo = new BambooBridge(surfaces);
    const structures = createStructures(surfaces, this.floors, this.walls, lamps);
    lightHouses(buildings, surfaces, lamps);
    this.meeting = new MeetingGround(surfaces, (x, z) => this.ground(x, z));
    this.lampLight = new LampLight(lamps.rows, LAMP_AIR, this.meeting.lamps);
    this.haze = {
      sun: this.light.far,
      way: SUN,
      shafts: new THREE.Color(),
      lamps: { grid: this.lampLight.uniforms, strength: 0 },
      mist: {
        colour: new THREE.Color(),
        thick: 0,
        high: 1.5,
        drift: wind.uDrift.value,
        ground: this.paint.ground,
        sheet: LandPaint.PLACE,
      },
    };
    this.shine = this.halos.around(lamps.bulbs);
    this.shine.visible = false;
    const yard = createSchoolyard(
      { ...surfaces, concrete: kit.material("plaster") },
      kit.material("art"),
      this.walls,
    );
    this.laundry = new Laundry(surfaces, (x, z) => this.ground(x, z));
    this.walls.push((world) => this.laundry.solidify(world), (world) => world.addObstacle(this.bamboo));
    const post = createNamePost(surfaces, kit.material("art"), "rahim");
    post.position.set(...NAME_POST);
    post.rotation.y = -Math.PI / 2;
    this.boats = new Boats(surfaces, (x, z) => this.waterAt(x, z));
    this.animals = new Animals(beasts, maps["valopur/straw"], WATER, this.sight);
    this.animals.ducks.ripple = (x, z, strength) => this.ripple(x, z, strength);
    const trees = createTreeLine(maps["village/trees"], 236, 16);
    trees.position.x = 15;
    trees.position.z = -26;
    this.forest = trees;
    this.forestColor = trees.material.color.clone();
    const sky = this.heaven;
    this.root.add(
      this.sky.mesh,
      ...this.light.lights,
      sky,
      salon.root,
      cloth.root,
      shoes.root,
      this.print.root,
      ...rows,
      ...buildings.map((b) => b.root),
      structures,
      this.bamboo.root,
      yard,
      post,
      gate,
      land,
      this.greenery.root,
      this.litter.root,
      waterPlants.root,
      this.fireflies.points,
      this.petals.mesh,
      this.laundry.root,
      this.water.mesh,
      this.boats.root,
      this.animals.root,
      trees,
      this.dust.points,
      this.shine,
      ...this.tempest.parts,
    );
    this.setHour("day");
    this.root.updateMatrixWorld(true);
    for (const row of rows)
      for (const mesh of row.children)
        if (mesh.userData.small) this.sight.add(mesh, 48);
    this.sight.add(this.print.inside, 60);
    SITES.forEach(({ model }, i) => {
      if (SMALL_HOUSES.has(model))
        this.sight.add(buildings[i].root, 135);
    });
    // what the mirrors show
    for (const seen of [this.sky.mesh, land, sky, trees, ...this.light.lights])
      LitRoom.reflect(seen);
    for (const mesh of rows[0].children)
      if (!mesh.userData.small) LitRoom.reflect(mesh);
    for (const seen of [
      this.sky.mesh,
      sky,
      trees,
      structures,
      this.boats.root,
      this.greenery.trees,
      ...this.light.lights,
      ...rows,
      buildings[0].root, // the mosque stands at the pond
    ])
      seen.traverse((o) => {
        if (!o.userData.small) o.layers.enable(LANDSCAPE);
      });
    for (const seen of [this.animals.root, waterPlants.reeds])
      seen.traverse((o) => o.layers.enable(LIVING));
    this.walls.push((world) => {
      const solid = ([x0, z0, x1, z1]: readonly number[], top: number) =>
        world.addBox(
          new THREE.Box3(
            new THREE.Vector3(x0, 0, z0),
            new THREE.Vector3(x1, top, z1),
          ),
        );
      // one walks into the printing house, so its walls and things are solid one by one
      const closed = shops.filter((rect) => rect.some((v, i) => v !== PRESS_RECT[i]));
      for (const rect of closed) solid(rect, 3);
      for (const [x0, z0, x1, z1] of stalls)
        solid([x0 + 0.1, z0 + 0.4, x1 - 0.1, z1 - 0.4], 1);
      for (const [x, z] of POLES) world.addPost(x, z, 0.16, 8);
      solidify(
        [...rows, this.print.root, structures, yard, gate, salon.root, cloth.root, shoes.root],
        [...closed, ...ghatRects()],
        (x, z) => this.ground(x, z),
        world,
      );
    });
  }

  setQuality({ shadowSize, wideShadow, plants, grass, sight, mirror, petals }: GraphicsProfile): void {
    this.petals.setMost(petals);
    this.light.setShadows(shadowSize, wideShadow);
    thinOut(this.greenery.root, plants);
    this.greenery.meadow.setReach(grass);
    this.litter.setReach(grass);
    plantReach.value = sight;
    this.sight.setScale(sight);
    this.water.setPicture(mirror);
  }

  /** Houses and trees as the map shows them. */
  mapParts(): MapParts {
    return {
      houses: [
        { rect: [-3, -5.8, 3, 1], roof: "#c0563f" },
        { rect: [CLOTH_X - 3, -5.4, CLOTH_X + 3, 1], roof: "#3f7a9c" },
        { rect: [SHOES_X - 3, -5.4, SHOES_X + 3, 1], roof: "#b0672f" },
        { rect: SHED, roof: "#b98f78" },
        { rect: PRESS_RECT, roof: "#6f8fae" },
        ...this.buildings.map(({ rect }, i) => ({ rect, roof: SITES[i].roof })),
      ],
      trees: this.greenery.crowns,
    };
  }

  /** Puts the village, its air and its light into a scene. */
  addTo(scene: THREE.Scene): void {
    scene.add(this.root);
    scene.background = null;
    scene.fog = this.fog;
    this.scene = scene;
    this.setHour(this.hour);
  }

  get night(): boolean {
    return this.hour === "night";
  }

  get evening(): boolean {
    return this.hour === "evening";
  }

  /**
   * Day, late afternoon or a moonlit night. The first night takes a moment,
   * so the picture should be black meanwhile.
   */
  setHour(hour: Hour): void {
    if (this.tempest.on) this.calm();
    this.hour = hour;
    this.late = this.storm = 0;
    const on = hour === "night";
    const { sun, sky, haze, around, dust, trees } = LIGHTS[hour];
    this.light.shine(sun[0], sun[1]);
    this.heaven.color.set(sky[0]);
    this.heaven.groundColor.set(sky[1]);
    this.heaven.intensity = sky[2];
    this.fog.color.set(haze[0]);
    this.fog.near = haze[1];
    this.fog.far = haze[2];
    this.dust.lightBy(dust);
    this.forest.material.color.copy(this.forestColor).multiplyScalar(trees);
    if (on) this.forest.material.color.multiply(MOON_BLUE);
    this.sky.setHour(hour);
    this.water.setNight(on, this.fog);
    this.greenery.setNight(on);
    if (on) this.darkness ??= this.sky.bakeLight(this.renderer, "#0a0e14");
    this.animals.night = on;
    this.lampLight.switch(on);
    this.shine.visible = on;
    this.fireflies.points.visible = on;
    // nobody hangs out anything on the wet morning after a storm
    this.laundry.out = !on && rained.value < 0.5;
    this.glowing.value = LAMPS_ON[hour];
    this.buildings.forEach((b, i) => b.setNight(on, SITES[i].awake === true));
    for (const shop of [this.salon, this.cloth, this.shoes]) shop.setNight(on);
    if (!this.scene) return;
    this.scene.environment = (on && this.darkness) || this.environment;
    this.scene.environmentIntensity = around;
    // people and things that came later
    if (on) this.lightBy(this.scene);
  }

  /**
   * The storm breaks, or it is over; call it at night while the picture is black. There is no
   * electricity, no star and no firefly, and the river stands between the houses.
   */
  setTempest(on: boolean): void {
    if (on === this.tempest.on) return;
    if (!on) return this.setHour(this.hour);
    this.tempest.on = this.water.hidden = true;
    this.sky.setStorm(1);
    this.lampLight.switch(false);
    this.shine.visible = this.fireflies.points.visible = this.laundry.out = false;
    this.boats.ferry.visible = false;
    rained.value = 1;
    this.glowing.value = 0;
    for (const building of this.buildings) building.setNight(true, false);
    for (const shop of [this.salon, this.cloth, this.shoes]) shop.setNight(false);
    this.fog.near = SIGHT.near;
    this.fog.far = SIGHT.far;
    this.dust.lightBy("#0a0d12");
    this.water.setNight(true, this.fog);
    this.rage();
  }

  /** Everything that the storm alone has changed. */
  private calm(): void {
    this.tempest.on = this.water.hidden = false;
    this.boats.ferry.visible = true;
    // the morning after it the puddles are still there
    rained.value = MORNING_AFTER;
  }

  /** The light of the stormy night, and for a moment that of the lightning. */
  private rage(): void {
    const { value: flash } = this.tempest.lightning.flash;
    const { sun, strength, sky, haze, around } = STORM_LIGHT;
    this.light.shine(sun, strength + flash * FLASH.sun);
    this.heaven.color.set(sky[0]);
    this.heaven.groundColor.set(sky[1]);
    this.heaven.intensity = sky[2] + flash * FLASH.sky;
    this.fog.color.copy(FLASH.haze).multiplyScalar(flash).add(haze);
    this.forest.material.color.copy(this.fog.color).multiplyScalar(0.8);
    if (this.scene) this.scene.environmentIntensity = around + flash * FLASH.around;
  }

  /** The afternoon goes by while he walks about: 0 = noon, 1 = nearly evening. Only by day. */
  setLate(part: number): void {
    if (this.hour !== "day" || Math.abs(part - this.late) < 0.002) return;
    this.late = part;
    this.daylight();
  }

  /** Dark clouds come up by day: 0 = none, 1 = everywhere, shortly before the storm. */
  setStorm(part: number): void {
    if (this.hour !== "day" || part === this.storm) return;
    this.storm = part;
    if (part > 0) this.laundry.out = false;
    this.daylight();
  }

  /** The light between noon and evening, and less of it below dark clouds. */
  private daylight(): void {
    const { late, storm } = this;
    const [a, b] = [DAYLIGHT, LATE_LIGHT];
    const mix = (from: number, to: number) => from + (to - from) * late;
    const color = (from: string, to: string, cloudy = from) =>
      new THREE.Color(from).lerp(new THREE.Color(to), late).lerp(new THREE.Color(cloudy), storm * 0.8);
    this.light.shine(color(a.sun[0], b.sun[0], "#a9b6c4"), mix(a.sun[1], b.sun[1]) * (1 - 0.86 * storm));
    this.heaven.color.copy(color(a.sky[0], b.sky[0], "#8d9aaa"));
    this.heaven.groundColor.copy(color(a.sky[1], b.sky[1]));
    this.heaven.intensity = mix(a.sky[2], b.sky[2]) * (1 - 0.3 * storm);
    this.fog.color.copy(color(a.haze[0], b.haze[0], "#5d6871"));
    this.fog.near = mix(a.haze[1], b.haze[1]);
    this.fog.far = mix(a.haze[2], b.haze[2]);
    this.dust.lightBy(color(a.dust, b.dust, "#8d959c"));
    this.forest.material.color.copy(this.forestColor).multiplyScalar(mix(a.trees, b.trees) * (1 - 0.55 * storm));
    this.sky.setEvening(late);
    this.sky.setStorm(storm);
    this.water.setNight(false, this.fog);
    this.glowing.value = LAMPS_ON.evening * late;
    if (this.scene) this.scene.environmentIntensity = mix(a.around, b.around) * (1 - 0.45 * storm);
  }

  /** Everything below this object is lit by the lamps of the night. */
  lightBy(root: THREE.Object3D): void {
    this.lampLight.lightAll(root);
  }

  focus(point: THREE.Vector3): void {
    this.hero.copy(point);
    this.light.focus(point);
  }

  passBy(people: readonly THREE.Vector3[]): void {
    this.laundry.passBy(people);
  }

  /** Everything that never moves throws its shadow once, with the next picture. */
  prepare(eye: THREE.Vector3): void {
    this.sight.showAll();
    this.greenery.meadow.update(eye, Infinity);
    this.litter.update(eye, Infinity);
    this.light.refresh();
  }

  addWalls(world: CollisionWorld): void {
    this.salon.addWalls(world);
    this.cloth.addWalls(world);
    this.shoes.addWalls(world);
    this.greenery.addWalls(world);
    this.animals.addWalls(world);
    this.boats.addWalls(world);
    for (const building of this.buildings) building.addWalls(world);
    for (const add of this.walls) add(world);
    const box = (x0: number, x1: number, z0: number, z1: number, top = 3) =>
      world.addBox(
        new THREE.Box3(
          new THREE.Vector3(x0, -9, z0),
          new THREE.Vector3(x1, top, z1),
        ),
      );
    for (const s of [-1, 1])
      world.addPost(GATE_X, ROAD_Z + s * POSTS, 0.25, 5);
    // the end of the hero's world
    const [x0, z0, x1, z1] = LIMIT;
    box(x0 - 3, x0, z0 - 3, z1 + 3, 0.9);
    box(x1, x1 + 3, z0 - 3, z1 + 3, 0.9);
    box(x0 - 3, x1 + 3, z0 - 3, z0, 0.9);
    box(x0 - 3, x1 + 3, z1, z1 + 3, 0.9);
  }

  footing(x: number, z: number, feet: number): number {
    return this.ground(x, z, feet, true);
  }

  ground(x: number, z: number, feet?: number, exact = false): number {
    // these shops only know their own floor: 0 means "not here", not "level ground"
    const shop = Math.max(this.cloth.ground(x, z), this.shoes.ground(x, z));
    // the meeting is one of the last things that the village gets
    const land = this.floors.at(x, z, feet, exact) + (this.meeting?.over(x, z) ?? 0);
    return shop > 0 ? Math.max(land, shop) : land;
  }

  /** Steps and bridges are not under water. */
  depth(x: number, z: number): number {
    const { flood } = this.tempest;
    if (flood.on) return Math.max(0, flood.at(x, z) - this.floors.at(x, z));
    if (this.water.depth(x, z) <= 0) return 0;
    return Math.max(0, WATER - this.floors.at(x, z));
  }

  /** Height of the water at a point, wherever there is any. */
  waterAt(x: number, z: number): number {
    const { flood } = this.tempest;
    return flood.on ? Math.max(WATER, flood.at(x, z)) : WATER;
  }

  /** Height of the water where Shanto is. */
  get surface(): number {
    return this.waterAt(this.hero.x, this.hero.z);
  }

  ripple(x: number, z: number, strength: number): void {
    if (this.tempest.on) this.tempest.flood.ring(x, z, strength);
    this.water.ring(x, z, strength);
  }

  lowest(x: number, z: number, feet?: number): number {
    if (this.tempest.on) return Math.max(this.ground(x, z, feet) + 0.3, this.waterAt(x, z) + 0.3);
    if (this.water.depth(x, z) > 0) return WATER + 0.35;
    const crop = this.paint.at(x, z).field > 0.5;
    return this.ground(x, z, feet) + (crop ? 0.9 : 0.3);
  }

  exposure(eye: THREE.Vector3): number {
    const shops = [this.salon, this.cloth, this.shoes, this.print];
    let most = Math.max(...shops.map((shop) => shop.exposure(eye)));
    for (const building of this.buildings)
      most = Math.max(most, building.exposure(eye));
    return most;
  }

  mood(eye: THREE.Vector3): Mood {
    // rooms are the places where the picture has to be made brighter
    const inside = THREE.MathUtils.clamp((this.exposure(eye) - 1) * 2, 0, 1);
    const { shafts } = LIGHTS[this.hour];
    const lamps = this.tempest.on ? 0 : LIGHTS[this.hour].lamps;
    const strong = THREE.MathUtils.lerp(shafts[1], LATE_LIGHT.shafts[1], this.late) * (this.tempest.on ? 0 : 1 - this.storm);
    this.haze.shafts.set(shafts[0]).multiplyScalar(strong * (1 + inside * 1.5));
    this.haze.lamps.strength = lamps * (1 - inside);
    this.drawMist(inside);
    rim.value = THREE.MathUtils.lerp(RIMS[this.hour], RIMS.evening, this.late) * (1 - 0.6 * this.storm);
    const clear = this.late > 0 ? blendGrades(DAY, EVENING, this.late) : this.tempest.on ? STORM_NIGHT : GRADES[this.hour];
    const outside = this.storm > 0 ? blendGrades(clear, STORM, this.storm) : clear;
    return {
      grade: blendGrades(outside, INDOORS, inside * (this.night ? 0.6 : 1)),
      air: this.haze,
      shining: rained.value > 0.02 || inside > 0.02,
    };
  }

  /** The mist of this hour. inside = part of the eye that is in a room, from where one sees little of it. */
  private drawMist(inside: number): void {
    const { late, storm, night } = this;
    const { mist } = this.haze;
    const [a, b] = [MISTS[this.hour], MISTS.evening];
    const damp = night ? 0 : MISTS.damp * rained.value;
    mist.colour.set(a.colour).lerp(this.golden.set(b.colour), late);
    mist.colour.multiplyScalar(THREE.MathUtils.lerp(a.bright, b.bright, late) * (1 - 0.5 * storm));
    mist.high = THREE.MathUtils.lerp(a.high, b.high, late);
    const thick = THREE.MathUtils.lerp(a.thick, b.thick, late) * (1 - 0.7 * storm) + damp;
    mist.thick = this.tempest.on ? 0 : thick * (1 - 0.8 * inside);
  }

  dusty(x: number, z: number): boolean {
    if (Math.abs(z - ROAD_Z) < ASPHALT || this.floors.built(x, z)) return false;
    if (x > SHOES_X - 4.4 && x < 14 && z < 3 && z > -6) return false; // the shops
    return Math.abs(z - ROAD_Z) < 7 || this.paint.at(x, z).earth > 0.4;
  }

  /** How well a bicycle rolls here: 1 on a road, less in grass and in the fields. */
  rolls(x: number, z: number): number {
    if (Math.abs(z - ROAD_Z) < 6 || this.floors.built(x, z)) return 1;
    const { earth, field } = this.paint.at(x, z);
    return field > 0.5 ? 0.5 : 0.7 + Math.min(1, earth * 1.6) * 0.25;
  }

  /** Where the traffic runs. */
  onRoad(z: number): boolean {
    return Math.abs(z - ROAD_Z) < ASPHALT - 0.4;
  }

  /** In a house, in a shop or on their steps: no place for a bicycle. */
  indoors(x: number, z: number): boolean {
    const within = ([x0, z0, x1, z1]: Rect) => x > x0 && x < x1 && z > z0 && z < z1;
    if (SHOP_FLOORS.some(within)) return true;
    return this.floors.built(x, z) && !CROSSINGS.some(within);
  }

  update(dt: number, camera: THREE.Camera): void {
    this.time += dt;
    blow(this.tempest.windTime(dt));
    this.sky.update(this.time);
    this.tempest.update(dt, camera.position);
    soak(dt, this.tempest.wets);
    if (this.tempest.on) this.rage();
    this.sky.mesh.position.copy(camera.position);
    this.salon.update(dt, camera);
    this.cloth.update(dt, camera);
    this.shoes.update(dt, camera);
    this.print.update(dt);
    for (const building of this.buildings) building.update(dt, camera);
    this.air.update();
    this.water.update(dt);
    this.boats.update(dt);
    this.animals.update(dt, this.hero, camera.position);
    this.dust.update(dt);
    const { x, y, z } = camera.position;
    // from high above it does not touch any leaf
    const low = y - this.ground(x, z) < 3.6;
    touchLeaves(1, low ? this.eye.set(x, y + 0.3, z) : null, 0.4, dt);
    this.sight.update(dt, camera.position);
    this.greenery.meadow.update(camera.position);
    this.litter.update(camera.position);
    // wet petals stick to the tree, and at night the air is still
    this.petals.amount = this.tempest.on ? 0.12 : (this.night ? 0.3 : 1) * (1 - 0.8 * rained.value);
    this.petals.update(dt, this.hero);
    this.laundry.update(dt, camera.position);
    this.meeting.update(dt);
  }

  dispose(): void {
    this.salon.dispose();
    this.cloth.dispose();
    this.shoes.dispose();
    this.print.dispose();
    this.dust.dispose();
    this.water.dispose();
    this.litter.dispose();
    this.petals.dispose();
    this.laundry.dispose();
    this.paint.dispose();
    this.kit.dispose();
    this.light.dispose();
    this.root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.geometry.dispose();
      for (const m of [mesh.material].flat()) m.dispose();
      mesh.customDepthMaterial?.dispose();
    });
    this.textures.forEach((t) => t.dispose());
    this.environment.dispose();
    this.darkness?.dispose();
    this.lampLight.dispose();
    this.tempest.dispose();
    this.halos.dispose();
  }

  /** Says for every point of the village what may lie there. */
  private createLitter(): Litter {
    const canopy = this.greenery.canopy();
    return new Litter((x, z) => {
      const road = Math.abs(z - ROAD_Z);
      const { earth, field, roof } = this.paint.at(x, z);
      if (road < ASPHALT || roof > 0.01 || field > 0.2 || insideBanks(x, z) > -0.6) return null;
      if (this.floors.built(x, z)) return null;
      const bare = Math.max(earth, THREE.MathUtils.smoothstep(10, 7.4, road));
      return { height: landHeight(x, z), earth: bare, grass: 1 - Math.min(1, bare * 3), leaves: canopy(x, z) };
    });
  }

  private createSurfaces(maps: Maps): Record<Look, THREE.Material> {
    const sheet = { value: this.paint.ground };
    const crops = { value: this.paint.crops };
    const inShade = <T extends THREE.MeshStandardMaterial>(m: T): T => {
      m.onBeforeCompile = (s) => {
        getsWet(s);
        s.uniforms.uSheet = sheet;
        s.uniforms.uCrops = crops;
        s.fragmentShader = s.fragmentShader
          .replace("#include <common>", `#include <common>\n${LandPaint.GLSL}`)
          .replace(
            "#include <lights_fragment_maps>",
            /* glsl */ `
          #include <lights_fragment_maps>
          {
            // less sky is seen from deep under a roof
            vec3 p = (vec4(-vViewPosition, 0.0) * viewMatrix).xyz + cameraPosition;
            vec3 up = inverseTransformDirection(geometryNormal, viewMatrix);
            float roof = step(2.2, p.y) * step(0.45, up.y);
            float open = mix(1.0, 1.0 - texture2D(uSheet, sheetAt(p.xz)).b * 0.9, (1.0 - roof) * step(-0.2, p.y));
            irradiance *= open;
            iblIrradiance *= open;
            radiance *= open;
          }`,
          );
      };
      return m;
    };
    const picture = (
      name: "tin" | "wood" | "concrete" | "jute",
      metal = 0,
    ) => {
      const material = new THREE.MeshStandardMaterial({
        map: maps[`bazaar/${name}`],
        normalMap: maps[`bazaar/${name}_n`],
        vertexColors: true,
        side: THREE.DoubleSide,
      });
      wear(material, maps[`bazaar/${name}_m`], metal);
      return inShade(material);
    };
    const plain = (roughness: number, metalness = 0) =>
      inShade(
        new THREE.MeshStandardMaterial({
          vertexColors: true,
          roughness,
          metalness,
          side: THREE.DoubleSide,
        }),
      );
    // bulbs and tubes: white glass by day
    const glow = plain(0.2);
    const { onBeforeCompile } = glow;
    glow.onBeforeCompile = (s, renderer) => {
      onBeforeCompile.call(glow, s, renderer);
      s.uniforms.uGlowing = this.glowing;
      s.fragmentShader = s.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform float uGlowing;")
        .replace(
          "#include <emissivemap_fragment>",
          "totalEmissiveRadiance += vColor.rgb * uGlowing * 4.5;",
        );
    };
    glow.customProgramCacheKey = () => "glow";
    return {
      tin: picture("tin", 0.8),
      wood: picture("wood"),
      concrete: picture("concrete"),
      jute: picture("jute"),
      paint: plain(0.85),
      shiny: plain(0.32),
      metal: plain(0.36, 0.75),
      sign: inShade(
        new THREE.MeshStandardMaterial({
          map: maps["bazaar/signs"],
          roughness: 0.55,
        }),
      ),
      glow,
    };
  }
}
