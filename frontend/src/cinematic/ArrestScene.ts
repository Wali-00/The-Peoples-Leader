import * as THREE from "three";
import type { CharacterId, ClipName } from "../engine/AssetLoader";
import { BazaarWorld, bazaarGround } from "../world/BazaarWorld";
import { GLASS } from "../world/bazaar/goods";
import { PoliceTruck, Rickshaw } from "../world/bazaar/vehicles";
import { seededRandom, smoothstep } from "../world/layout";
import { Actor, type Expression, performanceClock } from "./Actor";
import { type Shot, aimCamera } from "./camera";
import { ARREST_LENGTH, ARREST_LINES } from "./script";
import voiceShapes from "./voiceShapes.json";

type Point = [x: number, z: number];
type Stop = [time: number, x: number, z: number];

/** Metres per second at which the walk animation does not slide. */
const WALK_PACE = 1.65;

/** Times of the big moments, in seconds. */
const T = {
  sirenHeard: 16.0,
  truckStops: 20.3,
  tailgate: 20.9,
  jump1: 21.5,
  jump2: 21.95,
  doors: 23.0,
  standUp: 26.1,
  grab: 29.0,
  behind: 30.1,
  cuff1: 32.35,
  cuff2: 33.1,
  lead: 42.9,
  climb: 48.0,
  seated: 49.7,
  driveOff: 52.6,
};

/** Where the truck stands beside the tea stall. */
const PARKED = new THREE.Vector3(2.25, 0, -0.35);
/** Where Shanto is arrested. */
const SPOT: Point = [5.05, 1.35];

/** Seconds a walker needs to get going, and to stop. */
const EASE = 0.3;

/** Time along a way of the given length that starts and ends softly. */
function eased(time: number, length: number): number {
  if (time < EASE) return (time * time) / (2 * EASE);
  if (time < length) return time - EASE / 2;
  const rest = Math.max(0, length + EASE - time);
  return length - (rest * rest) / (2 * EASE);
}

/** One person in the film. */
interface Role {
  model: CharacterId;
  height: number;
  at: Point;
  /** Turn in radians: 0 looks along +Z. */
  turn: number;
  clip: ClipName;
  /** Starts the animation at another moment, so nobody moves in step. */
  offset?: number;
  /** Height of what they stand or sit on. */
  up?: number;
  walks?: Stop[][];
  expression?: Expression;
}

const LEFT = -Math.PI / 2;
const RIGHT = Math.PI / 2;

/** A walk at an even pace: the times follow from the way. */
function walk(start: number, pace: number, points: Point[]): Stop[] {
  let time = start;
  return points.map(([x, z], i): Stop => {
    if (i > 0)
      time += Math.hypot(x - points[i - 1][0], z - points[i - 1][1]) / pace;
    return [time, x, z];
  });
}

const MAIN: Record<string, Role> = {
  shanto: {
    model: "shanto",
    height: 1.77,
    at: [6.72, 0.02],
    turn: LEFT - 0.3,
    clip: "sit",
    walks: [
      [
        [T.standUp, 6.72, 0.02],
        [T.standUp + 0.75, 6.3, 0.05],
      ],
      walk(T.standUp + 1.1, 1.25, [[6.3, 0.05], [5.6, 0.75], SPOT]),
      walk(T.lead, 1.45, [
        SPOT,
        [4.45, 0.2],
        [4.05, -1.6],
        [3.55, -3.3],
        [2.75, -3.95],
        [2.3, -3.75],
      ]),
    ],
  },
  mitu: {
    model: "mitu",
    height: 1.63,
    at: [6.72, -0.86],
    turn: LEFT + 0.3,
    clip: "sit",
    offset: 2.7,
    walks: [
      [
        [T.standUp + 0.25, 6.72, -0.86],
        [T.standUp + 1.0, 6.3, -0.84],
      ],
      walk(36.75, 1.2, [
        [6.3, -0.84],
        [5.75, -0.35],
        [5.5, 0.1],
      ]),
      walk(52.9, 1.3, [
        [5.5, 0.1],
        [4.3, 0.6],
        [3.4, 1.3],
      ]),
    ],
  },
  police1: {
    model: "police1",
    height: 1.78,
    at: [2.6, 0.2],
    turn: 0.3,
    clip: "sit",
    walks: [
      [
        [T.doors + 0.55, 2.62, 0.05],
        [T.doors + 1.65, 3.5, -0.5],
      ],
      walk(T.doors + 1.7, 1.4, [
        [3.5, -0.5],
        [4.25, -0.35],
        [3.85, 0.35],
      ]),
      walk(41.6, 1.3, [
        [3.85, 0.35],
        [3.7, 2.3],
        [3.75, 3.1],
      ]),
    ],
  },
  police2: {
    model: "police2",
    height: 1.74,
    at: [1.9, 0.2],
    turn: -0.3,
    clip: "sit",
    walks: [
      [
        [T.doors + 0.4, 1.88, 0.05],
        [T.doors + 1.6, 1.0, -0.5],
      ],
      walk(T.doors + 1.65, 1.6, [
        [1.0, -0.5],
        [0.25, -0.2],
        [0.45, 2.6],
        [1.9, 3.35],
        [3.4, 3.4],
        [4.55, 3.15],
      ]),
      walk(43.4, 1.5, [
        [4.55, 3.15],
        [3.9, 4.1],
        [1.9, 4.0],
        [0.75, 2.6],
        [0.85, 0.6],
      ]),
    ],
  },
  police3: {
    model: "police3",
    height: 1.76,
    at: [2.0, -2.35],
    turn: Math.PI,
    clip: "idle",
    up: PoliceTruck.BED,
  },
  police4: {
    model: "police4",
    height: 1.8,
    at: [2.55, -2.2],
    turn: Math.PI,
    clip: "idle",
    up: PoliceTruck.BED,
  },
};

const x = (name: string) => `extras/${name}` as CharacterId;

/** The people of the bazaar at their work. */
const PEOPLE: Role[] = [
  // the tea seller behind his counter
  {
    model: x("dokandar"),
    height: 1.68,
    at: [8.42, 1.75],
    turn: LEFT,
    clip: "typing",
    up: 0.33,
  },
  // tea drinkers inside
  {
    model: x("matbor"),
    height: 1.7,
    at: [9.05, -1.55],
    turn: RIGHT,
    clip: "sit",
  },
  {
    model: x("master_moshai"),
    height: 1.7,
    at: [10.35, -1.15],
    turn: LEFT,
    clip: "sit",
    offset: 3,
  },
  // fruit shop
  {
    model: x("rakib"),
    height: 1.72,
    at: [8.75, 8.3],
    turn: LEFT,
    clip: "talking",
  },
  {
    model: x("apa1"),
    height: 1.56,
    at: [5.75, 8.9],
    turn: RIGHT,
    clip: "talking",
    offset: 1.4,
    walks: [
      walk(22.8, 1.4, [
        [5.75, 8.9],
        [4.95, 6.2],
        [4.75, 4.6],
      ]),
    ],
    expression: { browSad: 0.7 },
  },
  // grocery beside the tea stall
  {
    model: x("sohel"),
    height: 1.74,
    at: [7.9, -3.4],
    turn: LEFT,
    clip: "idle",
  },
  {
    model: x("henna_dada"),
    height: 1.66,
    at: [5.6, -5.7],
    turn: RIGHT,
    clip: "talking",
    offset: 2,
    walks: [
      walk(23.4, 1.2, [
        [5.6, -5.7],
        [5.75, -2.9],
      ]),
    ],
  },
  // vegetables on the other side of the road
  {
    model: x("majhi"),
    height: 1.66,
    at: [-8.75, 3.2],
    turn: RIGHT,
    clip: "talking",
    offset: 0.8,
  },
  {
    model: x("imam_chacha"),
    height: 1.7,
    at: [-5.35, 2.5],
    turn: LEFT,
    clip: "talking",
    offset: 3.1,
    walks: [
      walk(21.4, 1.35, [
        [-5.35, 2.5],
        [-1.2, 3.8],
        [0.35, 4.9],
      ]),
    ],
  },
  {
    model: x("apa2"),
    height: 1.54,
    at: [-5.45, 4.4],
    turn: LEFT,
    clip: "pickup",
    offset: 1,
    walks: [
      walk(22.4, 1.3, [
        [-5.45, 4.4],
        [-1.0, 5.6],
        [0.6, 6.0],
      ]),
    ],
    expression: { browSad: 0.8 },
  },
  // pots
  {
    model: x("neta"),
    height: 1.72,
    at: [-5.6, -3.1],
    turn: LEFT,
    clip: "idle",
    offset: 2,
  },
  {
    model: x("rickshawala"),
    height: 1.65,
    at: [-8.3, -3.6],
    turn: RIGHT,
    clip: "talking",
    offset: 4,
  },
  // walking along the road
  {
    model: x("sohel"),
    height: 1.7,
    at: [-4.3, -17],
    turn: 0,
    clip: "walk",
    walks: [
      walk(0, 1.3, [
        [-4.3, -17],
        [-4.2, 8],
        [-4.4, 40],
        [-4.4, 70],
      ]),
    ],
  },
  {
    model: x("rakib"),
    height: 1.75,
    at: [-4.9, -17.5],
    turn: 0,
    clip: "walk",
    offset: 0.4,
    walks: [
      walk(0, 1.3, [
        [-4.9, -17.5],
        [-4.8, 7.5],
        [-5.0, 39.5],
        [-5, 70],
      ]),
    ],
  },
  {
    model: x("master_moshai"),
    height: 1.69,
    at: [4.5, 26],
    turn: Math.PI,
    clip: "walk",
    walks: [
      walk(0, 1.2, [
        [4.5, 26],
        [4.3, 5.2],
      ]),
    ],
  },
  {
    model: x("matbor"),
    height: 1.72,
    at: [4.1, -24],
    turn: 0,
    clip: "walk",
    offset: 0.7,
    walks: [
      walk(0, 1.15, [
        [4.4, -34],
        [4.6, -9.6],
      ]),
    ],
  },
  {
    model: x("neta"),
    height: 1.7,
    at: [4.4, 22],
    turn: Math.PI,
    clip: "walk",
    walks: [
      walk(12, 1.35, [
        [4.6, 26],
        [4.4, 9],
        [4.05, 5.6],
      ]),
    ],
  },
  {
    model: x("majhi"),
    height: 1.68,
    at: [-4.2, 21],
    turn: Math.PI,
    clip: "walk",
    walks: [
      walk(4, 1.35, [
        [-4.3, 24],
        [-4.2, 8.5],
        [-0.2, 6.3],
        [0.0, 3.9],
      ]),
    ],
  },
  {
    model: x("rickshawala"),
    height: 1.67,
    at: [5.3, 12],
    turn: RIGHT,
    clip: "idle",
    walks: [
      walk(22.2, 1.45, [
        [5.3, 12],
        [5.2, 6.2],
        [5.55, 4.2],
      ]),
    ],
  },
  {
    model: x("dokandar"),
    height: 1.7,
    at: [-5.6, -9.5],
    turn: LEFT,
    clip: "talking",
    walks: [
      walk(23.2, 1.4, [
        [-5.6, -9.5],
        [0.2, -8.2],
        [1.0, -6.7],
      ]),
    ],
  },
  {
    model: x("henna_dada"),
    height: 1.68,
    at: [-5.4, -12.4],
    turn: LEFT,
    clip: "idle",
    walks: [
      walk(23.8, 1.3, [
        [-5.4, -12.4],
        [-0.6, -8.4],
        [-0.2, -6.0],
      ]),
    ],
  },
  // further away
  {
    model: x("apa1"),
    height: 1.58,
    at: [-5.6, 13],
    turn: LEFT,
    clip: "talking",
    offset: 2,
  },
  {
    model: x("imam_chacha"),
    height: 1.7,
    at: [5.6, -14.6],
    turn: RIGHT,
    clip: "talking",
  },
  {
    model: x("sohel"),
    height: 1.73,
    at: [5.5, 17.5],
    turn: RIGHT,
    clip: "idle",
  },
  {
    model: x("apa2"),
    height: 1.55,
    at: [-5.6, -20],
    turn: LEFT,
    clip: "talking",
    offset: 1,
  },
  {
    model: x("majhi"),
    height: 1.69,
    at: [5.6, -20.5],
    turn: RIGHT,
    clip: "idle",
  },
  {
    model: x("rakib"),
    height: 1.71,
    at: [5.7, -27],
    turn: RIGHT,
    clip: "talking",
    offset: 3,
  },
  {
    model: x("neta"),
    height: 1.73,
    at: [-5.5, 20.5],
    turn: LEFT,
    clip: "talking",
    offset: 3,
  },
];

/** Those who come to see what happens: index in PEOPLE. */
const CLIPS: ClipName[] = ["idle", "walk", "talking"];

const SHOTS: Shot[] = [
  // Down from the night sky into the bazaar
  {
    start: 0,
    from: [-2.6, 13.5, -35],
    to: [-0.6, 3.4, -13.5],
    look: [0.8, 0, 2],
    lookTo: [3.4, 1.2, 0],
    fov: 42,
    fovTo: 40,
    shake: 0.12,
  },
  // Vegetables across the road
  {
    start: 6.6,
    from: [-3.2, 1.75, 0.4],
    to: [-3.5, 1.7, 1.0],
    look: [-6.9, 1.05, 3.6],
    fov: 38,
    shake: 0.4,
    steady: true,
  },
  // A rickshaw rolls by
  {
    start: 9.2,
    from: [3.9, 1.15, 11.6],
    to: [3.7, 1.2, 10.6],
    look: [0.4, 0.95, 5.5],
    lookTo: [1.4, 0.95, 12],
    fov: 40,
    shake: 0.3,
    steady: true,
  },
  // Tea with Mitu
  {
    start: 11.8,
    from: [3.7, 1.35, -1.3],
    to: [4.0, 1.3, -1.05],
    look: [6.75, 1.24, -0.38],
    fov: 19.5,
    fovTo: 21,
    shake: 0.4,
    steady: true,
  },
  {
    start: 14.6,
    from: [4.85, 1.22, -0.3],
    to: [4.95, 1.21, -0.32],
    look: [6.7, 1.22, -0.42],
    fov: 30,
    shake: 0.4,
    steady: true,
  },
  // Blue and red lights on the road
  {
    start: 16.8,
    from: [0.2, 0.62, 4.4],
    to: [0.2, 0.66, 4.0],
    look: [1.9, 1.15, -14],
    lookTo: [2.1, 1.1, -6],
    fov: 34,
    shake: 0.7,
    steady: true,
  },
  // It stops at the stall
  {
    start: 19.0,
    from: [8.15, 1.62, 0.95],
    to: [8.0, 1.6, 0.85],
    look: [3.2, 1.15, -1.5],
    lookTo: [3.0, 1.15, -0.9],
    fov: 50,
    shake: 0.5,
    steady: true,
  },
  // Two jump down from the back
  {
    start: 20.8,
    from: [4.9, 0.85, -6.7],
    to: [4.6, 0.9, -6.3],
    look: [2.5, 1.1, -2.9],
    fov: 42,
    shake: 0.7,
    steady: true,
  },
  // Two get out in front
  {
    start: 23.0,
    from: [4.9, 1.5, 5.0],
    to: [4.95, 1.5, 4.5],
    look: [2.4, 1.05, 0.7],
    lookTo: [2.7, 1.1, 0.8],
    fov: 44,
    shake: 0.6,
    steady: true,
  },
  // They come up to the stall
  {
    start: 25.7,
    from: [3.35, 1.85, 4.7],
    to: [3.5, 1.8, 4.2],
    look: [5.6, 1.05, -0.1],
    lookTo: [5.2, 1.1, 0.7],
    fov: 44,
    shake: 0.6,
    steady: true,
  },
  // Hands behind his back
  {
    start: 29.0,
    from: [3.3, 1.52, 2.5],
    to: [3.42, 1.5, 2.35],
    look: [5.05, 1.24, 1.15],
    fov: 42,
    shake: 0.5,
    steady: true,
  },
  {
    start: 31.7,
    from: [6.35, 1.18, 1.75],
    to: [6.2, 1.16, 1.7],
    look: [5.2, 0.98, 1.35],
    fov: 32,
    shake: 0.5,
    steady: true,
  },
  // Why me?
  {
    start: 34.2,
    from: [3.75, 1.6, 1.9],
    to: [3.85, 1.6, 1.85],
    look: [5.05, 1.53, 1.33],
    fov: 32,
    shake: 0.5,
    steady: true,
  },
  // Mitu
  {
    start: 36.75,
    from: [3.95, 1.55, 0.85],
    to: [4.02, 1.54, 0.8],
    look: [5.5, 1.36, 0.2],
    fov: 37,
    shake: 0.5,
    steady: true,
  },
  // The crowd
  {
    start: 40.9,
    from: [6.35, 1.75, 0.4],
    to: [6.3, 1.75, 0.2],
    look: [3.9, 1.25, 5.2],
    lookTo: [3.4, 1.25, 4.8],
    fov: 46,
    shake: 0.6,
    steady: true,
  },
  // Led away
  {
    start: 42.9,
    from: [3.9, 1.65, -7.7],
    to: [3.5, 1.6, -7.9],
    look: [4.5, 1.1, 0.2],
    lookTo: [2.9, 1.15, -3.2],
    fov: 38,
    shake: 0.5,
    steady: true,
  },
  // Up into the truck
  {
    start: 48.0,
    from: [2.42, 1.62, -1.32],
    to: [2.42, 1.68, -1.3],
    look: [2.28, 1.3, -3.6],
    lookTo: [2.26, 1.5, -3.0],
    fov: 60,
    shake: 0.5,
    steady: true,
  },
  // One last look at Mitu
  {
    start: 49.7,
    from: [4.4, 2.05, -1.5],
    to: [4.3, 2.02, -1.55],
    look: [1.8, 1.62, -1.95],
    fov: 38,
    shake: 0.5,
    steady: true,
  },
  // The truck drives off
  {
    start: 53.4,
    from: [4.9, 1.75, -2.6],
    to: [4.7, 1.72, -2.2],
    look: [2.7, 1.15, 8],
    lookTo: [2.7, 1.2, 12],
    fov: 42,
    shake: 0.5,
    steady: true,
  },
];

/** Someone on the stage, with the plan for the film. */
interface Player {
  actor: Actor;
  role: Role;
  walk: number;
  /** When the present walk really began. */
  began: number;
  /** Used while closing in on somebody. */
  velocity: THREE.Vector3;
  shadow: THREE.Mesh;
  skins: THREE.Mesh[];
}

/**
 * The second film: at night the police come to the bazaar and take Shanto away
 * from the tea stall. Made and drawn like the opening film.
 */
export class ArrestScene {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.05, 420);
  /** Times when a foot comes down: for the sound of the steps. */
  readonly steps: { time: number; who: string; near: number }[] = [];
  time = 0;
  private clock = 0;
  /** 0 = normal picture, 1 = black. */
  black = 0;
  private readonly world: BazaarWorld;
  private readonly truck: PoliceTruck;
  private readonly cast: Record<string, Player> = {};
  private readonly people: Player[] = [];
  private readonly rickshaws: {
    cart: Rickshaw;
    driver: Player;
    way: Stop[];
    riders: Player[];
  }[] = [];
  private readonly glasses: THREE.Mesh[] = [];
  private readonly cuffs: THREE.Mesh[] = [];
  private readonly chain: THREE.Mesh;
  private readonly halos: THREE.Points[] = [];
  private truckDistance = 0;

  static readonly LENGTH = ARREST_LENGTH;

  static async create(renderer: THREE.WebGLRenderer): Promise<ArrestScene> {
    const world = await BazaarWorld.create(renderer);
    const truck = await PoliceTruck.load(world.materials);
    const film = new ArrestScene(world, truck);
    await film.ready;
    return film;
  }

  private readonly ready: Promise<unknown>;

  private constructor(world: BazaarWorld, truck: PoliceTruck) {
    this.world = world;
    this.truck = truck;
    world.addTo(this.scene);
    world.lampLight.lightAll(truck.root);
    this.scene.add(truck.root);
    for (const g of truck.glows) {
      const point = new THREE.Points(
        new THREE.BufferGeometry().setAttribute(
          "position",
          new THREE.Float32BufferAttribute(g.at.toArray(), 3),
        ),
        world.haloMaterial(g.size * 1.6, 1),
      );
      point.frustumCulled = false;
      truck.root.add(point);
      this.halos.push(point);
    }

    const loading: Promise<unknown>[] = [];
    const enter = (role: Role): Player => {
      const actor = new Actor({ model: role.model, height: role.height });
      actor.ground = role.up ? () => 0 : bazaarGround;
      actor.root.position.set(role.at[0], role.up ?? 0, role.at[1]);
      actor.root.rotation.y = role.turn;
      actor.expression = role.expression ?? {};
      const shadow = this.footShadow();
      const player: Player = {
        actor,
        role,
        walk: 0,
        began: 0,
        velocity: new THREE.Vector3(),
        shadow,
        skins: [],
      };
      const clips = [
        ...new Set<ClipName>([role.clip, "sit", "sneak", "climb", ...CLIPS]),
      ];
      loading.push(
        actor.load(clips).then(() => {
          actor.play(role.clip, 0);
          actor.setAnimationTime(role.offset ?? 0);
          actor.root.traverse((o) => {
            if ((o as THREE.Mesh).isMesh && o.castShadow)
              player.skins.push(o as THREE.Mesh);
          });
          world.lampLight.lightAll(actor.root);
        }),
      );
      this.scene.add(actor.root);
      return player;
    };
    for (const [name, role] of Object.entries(MAIN))
      this.cast[name] = enter(role);
    for (const role of PEOPLE) this.people.push(enter(role));

    const ride = (
      seed: number,
      way: Stop[],
      driver: string,
      riders: string[],
    ) => {
      const cart = new Rickshaw(world.materials, seed);
      this.scene.add(cart.root);
      const sit = (model: string, height: number): Player =>
        enter({
          model: x(model),
          height,
          at: [0, 0],
          turn: 0,
          clip: "sit",
          up: 0.4,
        });
      this.rickshaws.push({
        cart,
        way,
        driver: sit(driver, 1.66),
        riders: riders.map((r) => sit(r, 1.6)),
      });
    };
    ride(
      3,
      [
        [0, -1.7, 36],
        [30, -1.7, -72],
      ],
      "rickshawala",
      ["master_moshai"],
    );
    ride(
      8,
      [
        [0, 1.8, -21],
        [9.2, 1.5, 4.2],
        [30, 1.6, 62],
      ],
      "majhi",
      ["apa1"],
    );
    ride(
      5,
      [
        [0, 4.55, -10.6],
        [90, 4.55, -10.6],
      ],
      "rakib",
      [],
    );

    const metal = world.materials.metal;
    const white = (g: THREE.BufferGeometry, color: string) => {
      const c = new THREE.Color(color);
      const n = g.attributes.position.count;
      g.setAttribute(
        "color",
        new THREE.Float32BufferAttribute(
          Array.from({ length: n }, () => c.toArray()).flat(),
          3,
        ),
      );
      return g;
    };
    for (let i = 0; i < 2; i++) {
      const glass = new THREE.Mesh(
        white(GLASS.clone(), "#a4561f"),
        world.materials.shiny,
      );
      const cuff = new THREE.Mesh(
        white(new THREE.TorusGeometry(0.035, 0.0048, 10, 28), "#aeb3b8"),
        metal,
      );
      this.glasses.push(glass);
      this.cuffs.push(cuff);
      this.scene.add(glass, cuff);
    }
    this.chain = new THREE.Mesh(
      white(new THREE.CapsuleGeometry(0.0045, 1, 3, 8), "#9ea3a8"),
      metal,
    );
    this.scene.add(this.chain);
    this.ready = Promise.all(loading);
  }

  get lights(): THREE.SpotLight[] {
    return [this.world.streetLamp, this.world.stallLamp];
  }

  private static shadowPicture: THREE.Texture | null = null;

  /** The soft dark spot under every person. */
  private footShadow(): THREE.Mesh {
    if (!ArrestScene.shadowPicture) {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 64;
      const ink = canvas.getContext("2d")!;
      const g = ink.createRadialGradient(32, 32, 2, 32, 32, 32);
      g.addColorStop(0, "rgba(0,0,0,0.8)");
      g.addColorStop(0.45, "rgba(0,0,0,0.4)");
      g.addColorStop(1, "rgba(0,0,0,0)");
      ink.fillStyle = g;
      ink.fillRect(0, 0, 64, 64);
      ArrestScene.shadowPicture = new THREE.CanvasTexture(canvas);
    }
    const shape = new THREE.PlaneGeometry(0.85, 0.85);
    shape.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(
      shape,
      new THREE.MeshBasicMaterial({
        map: ArrestScene.shadowPicture,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      }),
    );
    this.scene.add(mesh);
    return mesh;
  }

  /** Moves the film forward. Always use the same dt for the same result. */
  step(dt: number, _pictureHeight: number): void {
    this.clock += dt;
    // without the tiny errors of adding, so cuts and actions fall on the same frame
    this.time = Math.round(this.clock * 1e6) / 1e6;
    performanceClock.time = this.time;
    this.drive();
    this.direct(dt);
    const everyone = [
      ...Object.entries(this.cast),
      ...this.people.map((p, i): [string, Player] => [`person${i}`, p]),
    ];
    for (const [name, p] of everyone) {
      this.follow(p, dt);
      p.actor.act(dt, this.voiceOf(name));
      p.actor.footsteps((fx, fz) => {
        if (p.actor.animation !== "walk") return;
        const near = this.camera.position.distanceTo(p.actor.root.position);
        if (near < 14 && Math.abs(fx) < 50 && Math.abs(fz) < 60)
          this.steps.push({ time: this.time, who: name, near });
      });
    }
    this.ride(dt);
    this.hands();
    this.moveCamera();
    this.show();
  }

  private voiceOf(name: string): { open: number; shape: number } | null {
    for (const l of ARREST_LINES) {
      if (l.who !== name) continue;
      const i = Math.floor((this.time - l.start) * 30);
      const data = voiceShapes[l.voice];
      if (i >= 0 && i < data.open.length)
        return { open: data.open[i] / 100, shape: data.shape[i] / 100 };
    }
    return null;
  }

  // ---------------------------------------------------------------- the truck

  /** Distance still to go (before the stop) or already gone (after it). */
  private drive(): void {
    const t = this.time;
    const speed = 12.5;
    const brake = 4.6;
    const slowing = speed / brake;
    const left = T.truckStops - t;
    let z = PARKED.z;
    if (left > slowing)
      z -= (speed * speed) / (2 * brake) + speed * (left - slowing);
    else if (left > 0) z -= (brake * left * left) / 2;
    const gone = t - T.driveOff;
    if (gone > 0) {
      const pull = 1.9;
      const top = 3.6;
      z +=
        gone < top
          ? (pull * gone * gone) / 2
          : (pull * top * top) / 2 + pull * top * (gone - top);
    }
    const root = this.truck.root;
    this.truckDistance += z - root.position.z;
    root.position.set(PARKED.x, 0, z);
    root.visible = z > -95;
    // the body dips when it brakes and squats when it pulls away
    const push =
      left > 0 && left < slowing
        ? smoothstep(slowing, slowing - 0.4, left)
        : left <= 0
          ? Math.exp(left * 5) * Math.cos(left * 9)
          : 0;
    root.rotation.x =
      0.011 * push -
      0.008 * smoothstep(0, 0.6, gone) * (1 - smoothstep(3, 4, gone));
    this.truck.update(t, this.truckDistance);
    this.truck.openTailgate(
      THREE.MathUtils.clamp(
        smoothstep(T.tailgate, T.tailgate + 0.38, t) ** 2 -
          smoothstep(50.6, 51.2, t),
        0,
        1,
      ),
    );
    const open = smoothstep(T.doors + 0.05, T.doors + 0.65, t);
    this.truck.openDoor(
      "Left",
      open * (1 - smoothstep(T.doors + 1.75, T.doors + 2.3, t)),
    );
    this.truck.openDoor(
      "Right",
      open * (1 - smoothstep(T.doors + 1.6, T.doors + 2.1, t)),
    );
    this.truck.glows.forEach((g, i) => {
      const m = this.halos[i].material as THREE.PointsMaterial;
      m.color.copy(g.color).multiplyScalar(g.power);
    });
    // lamps that point away from the camera do not glow
    const local = root.worldToLocal(this.camera.position.clone());
    for (const i of [2, 4]) this.halos[i].visible = local.z > 2.3;
    for (const i of [3, 5]) this.halos[i].visible = local.z < -2.5;
  }

  /** Puts somebody at a place in the truck. */
  private aboard(
    p: Player,
    right: number,
    up: number,
    front: number,
    turn: number,
  ): void {
    const root = this.truck.root;
    p.actor.ground = () => 0;
    p.actor.root.position.set(
      root.position.x + right,
      up,
      root.position.z + front,
    );
    p.actor.root.rotation.y = turn;
  }

  // ---------------------------------------------------------------- the people

  /** Moves somebody along the planned walks. */
  private follow(p: Player, dt: number): void {
    const { actor, role } = p;
    if (!role.walks) return;
    const t = this.time;
    while (p.walk < role.walks.length) {
      const way = role.walks[p.walk];
      const start = way[0][0];
      if (t < start) return;
      if (p.began < start) p.began = t;
      const gone = t - p.began;
      const [end, lastX, lastZ] = way[way.length - 1];
      const at = actor.root.position;
      if (
        gone >= end - start + EASE &&
        Math.hypot(at.x - lastX, at.z - lastZ) < 0.004
      ) {
        p.walk++;
        continue;
      }
      if (Math.hypot(at.x - way[0][1], at.z - way[0][2]) > 1 && t < start + dt)
        at.set(way[0][1], at.y, way[0][2]);
      // nobody starts or stops at once
      const clock = start + eased(gone, end - start);
      let i = 0;
      while (i < way.length - 2 && clock >= way[i + 1][0]) i++;
      const [t0, x0, z0] = way[i];
      const [t1, x1, z1] = way[i + 1];
      const k = (clock - t0) / (t1 - t0);
      const beforeX = at.x;
      const beforeZ = at.z;
      // round off the corners
      at.x = THREE.MathUtils.damp(at.x, x0 + (x1 - x0) * k, 14, dt);
      at.z = THREE.MathUtils.damp(at.z, z0 + (z1 - z0) * k, 14, dt);
      const pace = Math.hypot(x1 - x0, z1 - z0) / (t1 - t0);
      if (pace > 1) {
        this.stride(p, Math.hypot(at.x - beforeX, at.z - beforeZ) / dt);
        if (gone < end - start)
          this.turn(actor, Math.atan2(x1 - x0, z1 - z0), 7, dt);
      }
      return;
    }
  }

  /** Legs that fit the speed: walking, or standing. */
  private stride(p: Player, speed: number): void {
    const walking = p.actor.animation === "walk";
    if (speed > (walking ? 0.3 : 0.12)) {
      p.actor.play("walk", 0.25);
      p.actor.setAnimationSpeed(
        THREE.MathUtils.clamp(speed / WALK_PACE, 0.4, 1.3),
      );
    } else if (walking) p.actor.play("idle", 0.35);
  }

  /** Walks to a place that may move, slower as it comes near. */
  private approach(
    p: Player,
    to: THREE.Vector3,
    top: number,
    dt: number,
  ): void {
    const at = p.actor.root.position;
    const want = to.clone().sub(at).setY(0).multiplyScalar(4);
    want.clampLength(0, top);
    p.velocity.lerp(want, 1 - Math.exp(-8 * dt));
    at.addScaledVector(p.velocity, dt);
    this.stride(p, p.velocity.length());
  }

  private turn(actor: Actor, angle: number, rate: number, dt: number): void {
    const now = actor.root.rotation.y;
    const diff = Math.atan2(Math.sin(angle - now), Math.cos(angle - now));
    const fastest = 4.5 * dt;
    const step = diff * (1 - Math.exp(-rate * dt));
    actor.root.rotation.y += THREE.MathUtils.clamp(step, -fastest, fastest);
  }

  private face(
    p: Player,
    point: THREE.Vector3,
    rate: number,
    dt: number,
  ): void {
    const at = p.actor.root.position;
    if (p.actor.animation === "walk") return;
    this.turn(p.actor, Math.atan2(point.x - at.x, point.z - at.z), rate, dt);
  }

  private look(p: Player, point: THREE.Vector3 | null, dt: number): void {
    p.actor.watching = point ? "someone" : null;
    if (!point) return;
    // The head turns over the front, never through the back: move the angle,
    // not the point.
    const { root, lookPoint } = p.actor;
    const angle = (to: THREE.Vector3) => {
      const turn =
        Math.atan2(to.x - root.position.x, to.z - root.position.z) -
        root.rotation.y;
      return THREE.MathUtils.clamp(
        Math.atan2(Math.sin(turn), Math.cos(turn)),
        -1.3,
        1.3,
      );
    };
    const away = (to: THREE.Vector3) =>
      Math.max(0.3, Math.hypot(to.x - root.position.x, to.z - root.position.z));
    const k = 1 - Math.exp(-6 * dt);
    const now = angle(lookPoint);
    const fastest = 3.4 * dt;
    const step = (angle(point) - now) * k;
    const turn =
      root.rotation.y + now + THREE.MathUtils.clamp(step, -fastest, fastest);
    const far = THREE.MathUtils.lerp(away(lookPoint), away(point), k);
    lookPoint.set(
      root.position.x + Math.sin(turn) * far,
      THREE.MathUtils.lerp(lookPoint.y, point.y, k),
      root.position.z + Math.cos(turn) * far,
    );
  }

  private eyes(name: string): THREE.Vector3 {
    const e = this.cast[name].actor.pose.worldPosition("Head");
    e.y += 0.06;
    return e;
  }

  /** Who does what, and when. */
  private direct(dt: number): void {
    const t = this.time;
    const { shanto, mitu, police1, police2, police3, police4 } = this.cast;
    const between = (a: number, b: number) => t >= a && t < b;
    const flash = this.truck.root.position.clone().setY(1.6);
    const s = shanto.actor;
    const m = mitu.actor;

    // Shanto
    if (t < T.sirenHeard) {
      this.look(
        shanto,
        t % 7 < 4.6 ? this.eyes("mitu") : new THREE.Vector3(2, 1.2, 1),
        dt,
      );
      s.expression = { wide: 0.32 };
    } else if (t < T.standUp - 0.6) {
      this.look(shanto, t < T.doors ? flash : this.eyes("police1"), dt);
      s.expression = { browDown: 0.35, jawOpen: 0.06 };
    } else if (t < T.climb) {
      this.look(
        shanto,
        between(41, T.lead) || between(37, 41)
          ? this.eyes("mitu")
          : t < T.lead
            ? this.eyes("police1")
            : null,
        dt,
      );
      s.expression = { browSad: 0.75, browDown: 0.35, frown: 0.35 };
    } else if (t < 53.5) {
      this.look(shanto, t > 50.7 ? this.eyes("mitu") : null, dt);
      s.expression = { browSad: 0.9, frown: 0.4 };
    }
    if (between(T.standUp, T.standUp + 0.75)) s.play("idle", 0.7);
    if (between(T.standUp + 1.0, T.lead))
      this.face(shanto, new THREE.Vector3(3.9, 0, 1.25), 5, dt);

    // Mitu
    this.look(
      mitu,
      t < T.sirenHeard + 0.3
        ? t % 9 < 6.5
          ? this.eyes("shanto")
          : new THREE.Vector3(3, 1.0, -2)
        : t < T.standUp
          ? flash
          : between(29.5, 34.6) || t > 40.9
            ? this.eyes("shanto")
            : between(34.6, 36.8)
              ? this.eyes("shanto")
              : this.eyes("police1"),
      dt,
    );
    m.expression =
      t < T.sirenHeard
        ? { wide: 0.45 }
        : t < 36.8
          ? { browSad: 0.9, jawOpen: 0.08 }
          : { browSad: 1, browDown: 0.45, frown: 0.3 };
    if (between(T.standUp + 0.25, T.standUp + 1.0)) m.play("idle", 0.7);
    if (between(T.standUp + 1.4, 36.7))
      this.face(
        mitu,
        new THREE.Vector3(
          ...(SPOT.flatMap((v, i) => (i ? [0, v] : [v])) as [
            number,
            number,
            number,
          ]),
        ),
        4,
        dt,
      );
    if (between(37.55, 40.8)) {
      m.play("talking", 0.35);
      this.face(mitu, new THREE.Vector3(3.9, 0, 0.9), 5, dt);
    } else if (between(40.8, 52.8)) {
      m.play("idle", 0.5);
      this.face(mitu, s.root.position, 3, dt);
    } else if (t > 55.5) this.face(mitu, flash, 4, dt);

    // The two in front
    const seat = T.doors + 0.5;
    const outside = (p: Player, side: number, from: number) => {
      const a = p.actor;
      a.root.visible = t > T.doors - 0.1;
      if (t < from) this.aboard(p, side * 0.36, 0.3, 0.42, 0);
      else {
        const k = smoothstep(from, from + 0.8, t);
        const out = from + 1.1;
        a.root.position.y = 0.3 * (1 - k);
        if (t < from + 0.25) a.play("idle", 0.4);
        else if (t < out) {
          a.play("walk", 0.4);
          a.setAnimationSpeed(0.6);
        }
        if (k >= 1) a.ground = bazaarGround;
        if (t < from + 0.8) this.turn(a, side * 0.9, 4, dt);
      }
    };
    if (t < 27) {
      outside(police1, 1, seat + 0.05);
      outside(police2, -1, seat - 0.1);
    }
    for (const p of [police1, police2]) {
      p.actor.expression = { browDown: 0.7, frown: 0.25 };
      if (t > T.doors + 1.4)
        this.look(
          p,
          between(37.2, 41.2)
            ? this.eyes("mitu")
            : t < T.lead
              ? this.eyes("shanto")
              : null,
          dt,
        );
    }
    if (between(26.6, 41.5)) this.face(police1, s.root.position, 5, dt);
    if (between(27.4, 28.6)) police1.actor.play("talking", 0.35);
    if (between(28.6, 41.5)) police1.actor.play("idle", 0.5);
    if (between(28, 43.3)) this.face(police2, s.root.position, 5, dt);
    if (t > 44 && t < 50)
      this.face(police1, new THREE.Vector3(2.4, 0, -3), 3, dt);
    if (t > 47.6) {
      // both are back in their seats when the truck leaves
      const back = 50.6;
      if (t > back) police1.actor.root.visible = false;
      if (t > back) police2.actor.root.visible = false;
    }

    this.escort(police3, 1, T.jump1, dt);
    this.escort(police4, -1, T.jump2, dt);
    if (t >= T.climb) this.board(dt);

    this.crowd(dt);
  }

  /** The two at the back: jump down, take his arms, lead him to the truck. side 1 = his right. */
  private escort(p: Player, side: 1 | -1, jump: number, dt: number): void {
    const t = this.time;
    const a = p.actor;
    a.expression = { browDown: 0.6, frown: 0.2 };
    const shanto = this.cast.shanto.actor.root;
    if (t < jump) {
      // riding: they stand behind the cabin, then step to the open tailgate
      const k = smoothstep(T.tailgate - 0.5, T.tailgate + 0.35, t);
      this.aboard(
        p,
        -side * 0.34,
        PoliceTruck.BED,
        THREE.MathUtils.lerp(-1.0, -2.2, k),
        side > 0
          ? THREE.MathUtils.lerp(0, Math.PI, k)
          : THREE.MathUtils.lerp(0, -Math.PI, k),
      );
      a.play(k > 0.02 && k < 0.95 ? "walk" : "idle", 0.2);
      return;
    }
    const fall = 0.46;
    const landed = jump + fall;
    const x0 = PARKED.x - side * 0.34;
    const z0 = PARKED.z - 2.2;
    if (t < landed + 0.3) {
      const k = Math.min(1, (t - jump) / fall);
      a.play("sneak", 0.16);
      a.setAnimationTime(0.4);
      a.setAnimationSpeed(0);
      a.root.position.set(
        x0,
        PoliceTruck.BED * (1 - k * k) + Math.sin(k * Math.PI) * 0.1,
        z0 - 1.1 * k,
      );
      if (k >= 1) a.root.position.y = 0;
      return;
    }
    a.ground = bazaarGround;
    // where he belongs beside Shanto
    const yaw = shanto.rotation.y;
    const right = new THREE.Vector3(-Math.cos(yaw), 0, Math.sin(yaw));
    const front = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
    const post = shanto.position
      .clone()
      .addScaledVector(right, side * 0.5)
      .addScaledVector(front, -0.3);
    if (!p.role.walks) {
      const way: Point[] =
        side > 0
          ? [
              [x0, z0 - 1.1],
              [2.6, -4.5],
              [3.7, -4.1],
              [4.9, -1.5],
              [5.2, -0.3],
            ]
          : [
              [x0, z0 - 1.1],
              [3.3, -3.75],
              [3.65, -2.9],
              [4.75, -1.3],
              [4.85, 0.5],
              [4.62, 1.6],
              [4.72, 2.15],
              [5.0, 2.3],
              [5.35, 1.87],
            ];
      p.role.walks = [walk(landed + 0.3, side > 0 ? 1.35 : 1.62, way)];
      p.walk = 0;
      a.play("walk", 0.4);
      a.setAnimationSpeed(0.6);
    }
    if (p.walk < 1) return;
    if (t < T.lead) {
      // Shanto steps forward first, then they close in on him
      if (t > T.grab - 0.75) this.approach(p, post, 1.3, dt);
      if (t > T.grab - 0.2) this.turn(a, yaw + side * 0.35, 5, dt);
      else this.face(p, shanto.position, 5, dt);
      this.look(
        p,
        t > T.behind && t < 34
          ? this.cast.shanto.actor.pose.worldPosition("LeftHand")
          : this.eyes("shanto"),
        dt,
      );
    } else if (t < T.climb) {
      const at = a.root.position;
      const before = at.clone();
      at.x = THREE.MathUtils.damp(at.x, post.x, 9, dt);
      at.z = THREE.MathUtils.damp(at.z, post.z, 9, dt);
      const pace = Math.max(0.5, before.distanceTo(at) / dt);
      const walking = this.cast.shanto.actor.animation === "walk";
      a.play(walking ? "walk" : "idle", 0.3);
      if (walking) a.setAnimationSpeed(Math.min(1.3, pace / WALK_PACE));
      this.turn(a, yaw, 6, dt);
      this.look(p, null, dt);
    }
  }

  /** Shanto is put into the back; the two officers sit down with him. */
  private board(dt: number): void {
    const t = this.time;
    const { shanto, police3, police4 } = this.cast;
    const up = PoliceTruck.BED;
    const s = shanto.actor;
    if (t < T.seated) {
      s.ground = () => 0;
      // one step up, then bent forward under the bars
      const rise = smoothstep(T.climb + 0.3, T.climb + 1.0, t);
      const go = smoothstep(T.climb + 0.35, T.climb + 2.5, t);
      s.root.position.set(
        THREE.MathUtils.lerp(2.3, PARKED.x, go),
        up * rise,
        THREE.MathUtils.lerp(-3.75, PARKED.z - 2.1, go),
      );
      this.turn(s, 0, 8, dt);
      if (rise < 0.02) s.play("idle", 0.25);
      else if (rise < 0.6) s.play("climb", 0.2);
      else s.play("sneak", 0.3);
      for (const [p, side] of [
        [police3, 1],
        [police4, -1],
      ] as const) {
        const a = p.actor;
        a.root.position.set(2.3 - side * 0.62, 0, -3.8);
        this.turn(a, side * 0.35, 6, dt);
        a.play("idle", 0.3);
        this.look(p, this.eyes("shanto"), dt);
      }
      return;
    }
    const seat = PoliceTruck.BENCH - 0.47;
    const calm = (p: Player, right: number, front: number, turn: number) => {
      this.aboard(p, right, seat, front, turn);
      p.actor.play("sit", 0);
      p.actor.setAnimationSpeed(0.6);
    };
    calm(shanto, -0.55, -1.35, RIGHT);
    calm(police3, -0.55, -1.95, RIGHT);
    calm(police4, 0.55, -2.15, LEFT);
    this.look(
      police3,
      new THREE.Vector3(6, 1.5, police3.actor.root.position.z - 1),
      dt,
    );
    this.look(police4, this.eyes("shanto"), dt);
  }

  /** The bazaar notices, comes closer and watches. */
  private crowd(dt: number): void {
    const t = this.time;
    const centre = this.cast.shanto.actor.root.position;
    this.people.forEach((p, i) => {
      const at = p.actor.root.position;
      const far = Math.hypot(at.x - PARKED.x, at.z - PARKED.z);
      const notice = T.sirenHeard + 1.2 + ((i * 0.37) % 1.3) + far * 0.03;
      if (t < notice || far > 24) return;
      const target =
        t < T.standUp || t > T.driveOff ? this.truck.root.position : centre;
      const eye = target.clone().setY(1.5);
      this.look(p, eye, dt);
      if (p.role.clip !== "sit" && !p.role.up) {
        const chatting = p.actor.animation === "talking";
        if (chatting && t < T.lead && far > (t > 30 ? 8 : 6))
          p.actor.play("idle", 0.5);
        if (p.actor.animation === "pickup") p.actor.play("idle", 0.6);
        this.face(p, target, 2.6, dt);
        // some whisper to each other
        const whisper = Math.floor((t + i * 1.7) / 3.4) % 3 === i % 3;
        if (t > 30 && far < 8 && p.actor.animation !== "walk")
          p.actor.play(whisper ? "talking" : "idle", 0.6);
      }
      if (t > 22 && far < 9 && !p.role.expression)
        p.actor.expression = { browSad: 0.5, browDown: 0.2 };
    });
  }

  // ---------------------------------------------------------------- the rickshaws

  private ride(dt: number): void {
    for (const { cart, way, driver, riders } of this.rickshaws) {
      let i = 0;
      while (i < way.length - 2 && this.time >= way[i + 1][0]) i++;
      const [t0, x0, z0] = way[i];
      const [t1, x1, z1] = way[i + 1];
      const k = Math.min(1, (this.time - t0) / (t1 - t0));
      const root = cart.root;
      root.position.set(x0 + (x1 - x0) * k, 0, z0 + (z1 - z0) * k);
      const moving = Math.hypot(x1 - x0, z1 - z0) > 0.1;
      root.rotation.y = moving ? Math.atan2(x1 - x0, z1 - z0) : Math.PI * 0.93;
      cart.roll(
        moving
          ? root.position.distanceTo(new THREE.Vector3(way[0][1], 0, way[0][2]))
          : 0.4,
      );
      root.updateMatrixWorld(true);
      const place = (p: Player, local: THREE.Vector3) => {
        const w = root.localToWorld(local);
        p.actor.root.position.copy(w);
        p.actor.root.rotation.y = root.rotation.y;
        p.actor.act(dt, null);
        p.shadow.visible = false;
      };
      place(
        driver,
        new THREE.Vector3(0, Rickshaw.SADDLE.y - 0.5, Rickshaw.SADDLE.z - 0.02),
      );
      const pose = driver.actor.pose;
      const out = new THREE.Vector3();
      const forward = new THREE.Vector3(0, 0.35, 1).applyQuaternion(
        root.quaternion,
      );
      for (const side of ["Left", "Right"] as const) {
        const s = side === "Left" ? 1 : -1;
        const pedal = root.localToWorld(cart.pedal(side, out).clone());
        pedal.y += 0.1;
        pedal.addScaledVector(forward, -0.1);
        pose.step(side, pedal, forward, 1);
        const grip = root.localToWorld(
          Rickshaw.GRIPS.clone().multiply(new THREE.Vector3(s, 1, 1)),
        );
        grip.y += 0.05;
        grip.addScaledVector(forward, -0.07);
        pose.reach(
          side,
          grip,
          new THREE.Vector3(s * 0.8, -0.6, -0.2).applyQuaternion(
            root.quaternion,
          ),
          1,
        );
        pose.curlFingers(side, 0.6);
      }
      riders.forEach((r, n) =>
        place(
          r,
          new THREE.Vector3(riders.length > 1 ? n * 0.4 - 0.2 : 0, 0.55, -0.42),
        ),
      );
    }
  }

  // ---------------------------------------------------------------- hands, tea and handcuffs

  private hands(): void {
    const t = this.time;
    const { shanto, mitu, police3, police4 } = this.cast;
    this.drink(
      shanto.actor,
      this.glasses[0],
      [
        [12.9, 14.0],
        [15.0, 15.9],
      ],
      T.standUp - 0.5,
    );
    this.drink(mitu.actor, this.glasses[1], [[13.6, 14.5]], T.standUp - 0.3);

    // hands behind the back
    const s = shanto.actor;
    const w = smoothstep(T.grab + 0.35, T.behind + 0.7, t);
    if (w > 0) {
      const hips = s.pose.worldPosition("Hips");
      const back = hips.clone().sub(s.root.position);
      const depth = back.dot(s.direction(0, 0, 1));
      const y = hips.y - 0.0;
      for (const side of ["Left", "Right"] as const) {
        const k = side === "Right" ? 1 : -1;
        const target = s.near(k * 0.062, y, depth - 0.215);
        // on the way back the hands go around the body
        target.addScaledVector(
          s.direction(k, 0, 0),
          Math.sin(w * Math.PI) * 0.26,
        );
        s.pose.reach(side, target, s.direction(k * 0.75, 0, -0.8), w);
        s.pose.aimHand(
          side,
          {
            fingers: s.direction(-k * 0.25, -1, -0.12),
            palm: s.direction(0, 0.1, -1),
          },
          w,
        );
        s.pose.curlFingers(side, 0.38, w);
      }
    }
    const locked = [t >= T.cuff1, t >= T.cuff2];
    const ends: THREE.Vector3[] = [];
    (["Right", "Left"] as const).forEach((side, i) => {
      const cuff = this.cuffs[i];
      const wrist = s.pose.worldPosition(`${side}Hand`);
      const along = wrist
        .clone()
        .sub(s.pose.worldPosition(`${side}ForeArm`))
        .normalize();
      cuff.position.copy(wrist).addScaledVector(along, -0.028);
      cuff.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), along);
      cuff.scale.set(1, 1, 1.5);
      cuff.visible = locked[i];
      ends.push(
        cuff.position.clone().addScaledVector(s.direction(0, 0, -1), 0.036),
      );
    });
    this.chain.visible = locked[1];
    const span = ends[1].clone().sub(ends[0]);
    this.chain.position.copy(ends[0]).addScaledVector(span, 0.5);
    this.chain.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      span.clone().normalize(),
    );
    this.chain.scale.set(1, Math.max(0.01, span.length()), 1);

    // the officers hold his arms, and close the cuffs
    this.hold(police3.actor, 1);
    this.hold(police4.actor, -1);
  }

  private hold(a: Actor, side: 1 | -1): void {
    const t = this.time;
    if (t < T.grab || t > T.climb + 1.3) return;
    const s = this.cast.shanto.actor;
    const name = side > 0 ? "Right" : "Left";
    const free = 1 - smoothstep(T.climb + 0.7, T.climb + 1.3, t);
    const start = smoothstep(T.grab, T.grab + 0.5, t) * free;
    const elbow = s.pose.worldPosition(`${name}ForeArm`);
    const shoulder = s.pose.worldPosition(`${name}Arm`);
    const grip = elbow.clone().lerp(shoulder, 0.32);
    // the hand next to Shanto takes the upper arm
    const near = side > 0 ? "Left" : "Right";
    const n = side > 0 ? -1 : 1;
    grip.addScaledVector(s.direction(side, 0, -0.35), 0.075);
    a.pose.reach(near, grip, a.direction(n * 0.5, -1, -0.2), start);
    a.pose.aimHand(
      near,
      {
        fingers: s.direction(-side * 0.35, 0.25, 0.9),
        palm: s.direction(-side, 0, 0.3),
      },
      start,
    );
    a.pose.curlFingers(near, 0.5, start);
    // the other hand works on the wrist until the cuffs are shut
    const other = side > 0 ? "Right" : "Left";
    const work =
      smoothstep(T.behind + 0.2, T.behind + 0.9, t) *
      (1 - smoothstep(34, 34.7, t));
    if (work <= 0) return;
    const wrist = s.pose.worldPosition(`${name}Hand`);
    wrist.addScaledVector(s.direction(side * 0.8, 0.2, -0.8), 0.1);
    a.pose.reach(other, wrist, a.direction(-n, -0.8, -0.2), work);
    a.pose.aimHand(
      other,
      {
        fingers: s.direction(-side * 0.8, -0.35, 0.5),
        palm: s.direction(-side * 0.5, 0, 0.9),
      },
      work,
    );
    a.pose.curlFingers(other, 0.55, work);
  }

  /** Holds a glass of tea and lifts it for each sip; then puts it on the bench. */
  private drink(
    a: Actor,
    glass: THREE.Mesh,
    sips: [number, number][],
    down: number,
  ): void {
    const t = this.time;
    const w = 1 - smoothstep(down, down + 0.5, t);
    const place = smoothstep(down - 0.55, down, t);
    let lift = 0;
    for (const [from, to] of sips)
      lift = Math.max(
        lift,
        smoothstep(from, from + 0.5, t) * (1 - smoothstep(to - 0.45, to, t)),
      );
    if (w > 0) {
      const mouth = a.pose.worldPosition("Head");
      const head = mouth.clone().sub(a.root.position);
      const low = a.near(0.13, 0.83 + Math.sin(t * 1.1) * 0.006, 0.34);
      const high = a.near(
        0.075,
        mouth.y - 0.045,
        head.dot(a.direction(0, 0, 1)) + 0.2,
      );
      const bench = a.near(0.3, 0.6, 0.03);
      const hand = low.lerp(high, lift).lerp(bench, place);
      a.pose.reach("Right", hand, a.direction(0.75, -0.8, -0.1), w);
      const fingers = a.direction(-0.72, 0.12, 0.7 - lift * 0.35);
      const palm = a.direction(-0.7, 0.0, -0.72);
      a.pose.aimHand("Right", { fingers, palm }, w);
      a.pose.curlFingers("Right", 0.52, w);
    }
    if (t < down) {
      const { fingers, palm } = a.pose.handAxes("Right");
      glass.position
        .copy(a.pose.worldPosition("RightHand"))
        .addScaledVector(fingers, 0.088)
        .addScaledVector(palm, 0.045);
      // a man's fist would hide the small cup: it sits higher and is a bit bigger
      const man = glass === this.glasses[0];
      glass.scale.setScalar(man ? 1.18 : 1);
      glass.position.y -= man ? 0.026 : 0.045;
      const tilt = a.direction(1, 0, 0);
      glass.quaternion.setFromAxisAngle(tilt, lift * 0.55);
      if (place > 0.98) glass.position.y = 0.462;
    }
  }

  // ---------------------------------------------------------------- the picture

  private moveCamera(): void {
    aimCamera(this.camera, SHOTS, this.time, ARREST_LENGTH);
    this.camera.updateMatrixWorld();
    this.world.update(this.camera);
    this.black = Math.max(
      1 - smoothstep(0, 1.4, this.time),
      smoothstep(ARREST_LENGTH - 1.9, ARREST_LENGTH - 0.25, this.time),
    );
  }

  private readonly view = new THREE.Frustum();
  private readonly ball = new THREE.Sphere(new THREE.Vector3(), 1.35);

  /** Skips people out of sight, and lets only those near the stall throw shadows. */
  private show(): void {
    this.view.setFromProjectionMatrix(
      new THREE.Matrix4().multiplyMatrices(
        this.camera.projectionMatrix,
        this.camera.matrixWorldInverse,
      ),
    );
    const t = this.time;
    const all = [
      ...Object.values(this.cast),
      ...this.people,
      ...this.rickshaws.flatMap((r) => [r.driver, ...r.riders]),
    ];
    for (const p of all) {
      const root = p.actor.root;
      const at = root.position;
      const front = p === this.cast.police1 || p === this.cast.police2;
      const hidden = front && (t < T.doors - 0.1 || t > 50.6);
      this.ball.center.set(at.x, at.y + 0.9, at.z);
      const seen = this.view.intersectsSphere(this.ball);
      const stage = Math.hypot(at.x - 4.6, at.z + 0.2) < 6.5;
      root.visible =
        !hidden &&
        (seen || (stage && at.distanceTo(this.camera.position) < 12));
      for (const m of p.skins) m.castShadow = stage;
      const shadow = p.shadow;
      if (p.role.up === undefined || at.y < 0.02) {
        shadow.visible = root.visible && at.y < 0.05;
        const hips = p.actor.pose.worldPosition("Hips");
        shadow.position.set(
          (hips.x + at.x) / 2,
          bazaarGround(at.x, at.z) + 0.012,
          (hips.z + at.z) / 2,
        );
      } else shadow.visible = false;
    }
    for (const r of this.rickshaws) {
      this.ball.center.copy(r.cart.root.position).setY(0.9);
      this.ball.radius = 2;
      r.cart.root.visible = this.view.intersectsSphere(this.ball);
      this.ball.radius = 1.35;
    }
  }

  /** The same film every time, whoever draws which part. */
  static readonly random = seededRandom;

  dispose(): void {
    this.world.dispose();
  }
}
