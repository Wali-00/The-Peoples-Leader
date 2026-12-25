import * as THREE from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import type { Obstacle } from "../../engine/Collision";
import type { Side } from "../../entities/pose";
import { Kit, type Look } from "../bazaar/Kit";
import { bicycleWheel } from "../bazaar/vehicles";

type Vec = [x: number, y: number, z: number];

const WHEEL = 0.345;
/** Metres from the hind axle to the front axle. */
export const WHEELBASE = 1.14;

/** The points of the frame: x to the left, y up, z ahead; the hind wheel stands at z = 0. */
const HIND: Vec = [0, WHEEL, 0];
const FRONT: Vec = [0, WHEEL, WHEELBASE];
const CRANK: Vec = [0, 0.3, 0.46];
const SEAT_TOP: Vec = [0, 0.72, 0.315];
const HEAD_TOP: Vec = [0, 0.85, 0.86];
const HEAD_LOW: Vec = [0, 0.66, 0.925];
const ARM = 0.17;
/** Metres for one turn of the pedals. */
const GEAR = 4.4;

/** Shanto's old roadster, with a cushion for somebody else over the hind wheel. */
export class Bicycle implements Obstacle {
  readonly root = new THREE.Group();
  /** Upper side of the saddle and of the cushion behind it. */
  static readonly SADDLE = new THREE.Vector3(0, 0.83, 0.25);
  static readonly CUSHION = new THREE.Vector3(0, 0.82, -0.1);
  readonly place = this.root;
  /** Nobody looks for a way round its thin tubes: the camera sees past them. */
  readonly boxes: THREE.Box3[] = [];
  /** Turn of the pedals in radians. */
  crank = 0;
  /** Somebody rides it, so it is no obstacle for him. */
  ridden = false;
  /** Leans and rises with the wheels on the ground. */
  private readonly body = new THREE.Group();
  /** Handlebar, fork and front wheel turn round the head tube. */
  private readonly front = new THREE.Group();
  private readonly wheels: THREE.Object3D[];
  private readonly pedals: THREE.Object3D;
  private readonly stand: THREE.Object3D;
  private rolled = 0;

  constructor(materials: Record<Look, THREE.Material>) {
    const { root, body, front } = this;
    root.rotation.order = "YXZ";
    root.add(body);
    body.add(frame().build(materials), cushion().build(materials));
    const spin = (part: Kit, at: Vec) => {
      const group = part.build(materials);
      group.position.set(...at);
      body.add(group);
      return group;
    };
    const wheel = () => {
      const kit = new Kit();
      bicycleWheel(kit, WHEEL);
      return kit;
    };
    this.wheels = [spin(wheel(), HIND), spin(wheel(), FRONT)];
    this.pedals = spin(pedals(), CRANK);
    this.stand = spin(stand(), HIND);
    // the head tube leans back; what turns with the handlebar hangs on it
    const lean = Math.atan2(HEAD_LOW[2] - HEAD_TOP[2], HEAD_TOP[1] - HEAD_LOW[1]);
    const axis = new THREE.Group();
    axis.position.set(...HEAD_LOW);
    axis.rotation.x = -lean;
    axis.add(front);
    body.add(axis);
    root.updateMatrixWorld(true);
    front.attach(spin(handlebar(), [0, 0, 0]));
    front.attach(this.wheels[1]);
    root.traverse((o) => {
      o.castShadow = o.receiveShadow = true;
    });
    this.park(1);
  }

  /** How far the handlebar is turned to the left, in radians. */
  steer(angle: number): void {
    this.front.rotation.y = angle;
  }

  /** The wheels roll; metres are negative backwards. */
  roll(metres: number): void {
    this.rolled += metres / WHEEL;
    for (const wheel of this.wheels) wheel.rotation.x = this.rolled % (Math.PI * 2);
  }

  /** He pedals for so many metres. */
  pedal(metres: number): void {
    this.turnCrank(this.crank + (metres / GEAR) * Math.PI * 2);
  }

  turnCrank(angle: number): void {
    this.crank = angle % (Math.PI * 2);
    this.pedals.rotation.x = this.crank;
  }

  /** 1 = on its stand, the hind wheel just above the ground; 0 = the stand is folded up. */
  park(share: number): void {
    this.stand.rotation.x = (1 - share) * 1.45;
    this.body.position.y = share * 0.025;
    this.body.rotation.x = share * 0.02;
  }

  /** Where the middle of a pedal is, in the world. */
  pedalAt(side: Side, out = new THREE.Vector3()): THREE.Vector3 {
    const s = side === "Left" ? 1 : -1;
    return this.pedals.localToWorld(out.set(s * 0.125, 0, s * ARM));
  }

  /** Where the hand holds the handlebar, in the world. */
  gripAt(side: Side, out = new THREE.Vector3()): THREE.Vector3 {
    const s = side === "Left" ? 1 : -1;
    return this.front.localToWorld(
      out.set(s * GRIP[0], GRIP[1], GRIP[2]).applyMatrix4(this.toFront),
    );
  }

  /** From the coordinates of the bicycle to those of the handlebar. */
  private readonly toFront = (() => {
    const lean = Math.atan2(HEAD_LOW[2] - HEAD_TOP[2], HEAD_TOP[1] - HEAD_LOW[1]);
    return new THREE.Matrix4().makeRotationX(-lean).setPosition(...HEAD_LOW).invert();
  })();

  /** Somebody who walks goes round it. */
  pushOut(position: THREE.Vector3, radius: number): void {
    if (this.ridden || Math.abs(position.y - this.root.position.y) > 1.2) return;
    const { x, z } = this.root.position;
    const { y: turn } = this.root.rotation;
    const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
    const dx = position.x - x;
    const dz = position.z - z;
    const along = THREE.MathUtils.clamp(dx * sin + dz * cos, -0.25, WHEELBASE + 0.25);
    // the handlebar is wide, the rest is not
    const wide = along > 0.55 && along < 0.95 ? 0.24 : 0.09;
    const ax = dx - along * sin;
    const az = dz - along * cos;
    const far = Math.hypot(ax, az);
    const push = wide + radius - far;
    if (push <= 0) return;
    // right on the frame: out to the left
    const [ux, uz] = far > 1e-4 ? [ax / far, az / far] : [cos, -sin];
    position.x += ux * push;
    position.z += uz * push;
  }
}

/** The left grip; the right one is on the other side. */
const GRIP: Vec = [0.27, 1.0, 0.68];

const GREEN = "#0f3b2d";
const GOLD = "#c79a3a";
const CHROME = "#c6cacf";
const BLACK = "#17181a";

function frame(): Kit {
  const kit = new Kit();
  const tube = (from: Vec, to: Vec, radius: number, color = GREEN) =>
    kit.bar("shiny", from, to, radius, color, 10);
  tube(CRANK, SEAT_TOP, 0.0165);
  tube([0, 0.71, 0.32], [0, 0.82, 0.885], 0.0155);
  tube(CRANK, [0, 0.7, 0.915], 0.0175);
  tube([0, 0.64, 0.932], [0, 0.862, 0.856], 0.021);
  // gold rings where the tubes meet, as on the old ones
  for (const [a, b] of [
    [[0, 0.65, 0.929], [0, 0.668, 0.923]],
    [[0, 0.845, 0.862], [0, 0.862, 0.856]],
    [[0, 0.7, 0.3215], [0, 0.72, 0.315]],
  ] as [Vec, Vec][])
    kit.bar("metal", a, b, 0.0235, GOLD, 12);
  for (const s of [-1, 1]) {
    tube([s * 0.035, 0.3, 0.42], [s * 0.062, WHEEL, 0], 0.0095);
    tube([s * 0.02, 0.7, 0.32], [s * 0.062, WHEEL, 0], 0.0085);
  }
  // the shell of the pedals, the seat post and the saddle with its springs
  kit.bar("shiny", [-0.045, 0.3, 0.46], [0.045, 0.3, 0.46], 0.024, GREEN, 14);
  kit.bar("metal", SEAT_TOP, [0, 0.79, 0.291], 0.012, CHROME);
  const leather = "#3a2115";
  kit.add("shiny", new THREE.SphereGeometry(1, 20, 12), {
    at: [0, 0.808, 0.2],
    size: [0.098, 0.028, 0.09],
    color: leather,
  });
  kit.add("shiny", new THREE.CapsuleGeometry(0.028, 0.17, 6, 14), {
    at: [0, 0.809, 0.3],
    turn: [Math.PI / 2, 0, 0],
    size: [1.1, 1, 0.72],
    color: leather,
  });
  for (const s of [-1, 1])
    for (const y of [0.755, 0.768, 0.781])
      kit.add("metal", new THREE.TorusGeometry(0.017, 0.0035, 6, 14), {
        at: [s * 0.055, y, 0.17],
        turn: [Math.PI / 2, 0, 0],
        color: CHROME,
      });
  // the cover of the chain, on the right
  const cover = new THREE.Shape();
  cover.moveTo(0.02, WHEEL + 0.042);
  cover.lineTo(0.47, 0.3 + 0.112);
  cover.absarc(0.46, 0.3, 0.112, Math.PI / 2, -Math.PI / 2, true);
  cover.lineTo(0.02, WHEEL - 0.045);
  cover.absarc(0, WHEEL, 0.046, -Math.PI / 2, Math.PI / 2, true);
  const case3d = new THREE.ExtrudeGeometry(cover, {
    depth: 0.018,
    bevelEnabled: true,
    bevelSize: 0.005,
    bevelThickness: 0.005,
    bevelSegments: 2,
    curveSegments: 18,
  });
  kit.add("shiny", mergeVertices(case3d), { at: [-0.052, 0, 0], turn: [0, -Math.PI / 2, 0], color: GREEN });
  // mudguard of the hind wheel, with a red light at its end
  kit.add("shiny", guard(-0.55, 2.5), { at: HIND, color: GREEN });
  kit.add("shiny", new THREE.SphereGeometry(0.024, 12, 8), {
    at: [0, 0.47, -0.375],
    size: [1, 1, 0.5],
    color: "#c01a14",
  });
  for (const s of [-1, 1])
    kit.bar("metal", [s * 0.05, WHEEL, 0], [s * 0.026, 0.47, -0.355], 0.003, CHROME, 5);
  return kit;
}

/** A bent strip over a wheel. from, long = angles; 0 is at the top, positive to the back. */
function guard(from: number, long: number): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(WHEEL + 0.035, WHEEL + 0.035, 0.052, 28, 3, true, 0, long);
  // the strip is round across, too
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = 1 - Math.abs(p.getY(i) / 0.026) ** 2 * 0.045;
    p.setXYZ(i, p.getX(i) * k, p.getY(i), p.getZ(i) * k);
  }
  g.rotateZ(Math.PI / 2);
  // the cylinder begins at its +Z side, which now looks ahead
  g.rotateX(-Math.PI / 2 - from);
  g.computeVertexNormals();
  return g;
}

/** The rack over the hind wheel, a red cushion on it, and rests for the feet. */
function cushion(): Kit {
  const kit = new Kit();
  const rod = (points: Vec[], radius = 0.0065) =>
    kit.tube("metal", points, radius, CHROME, 7, points.length * 6);
  const y = 0.755;
  for (const s of [-1, 1]) {
    rod([[s * 0.03, y - 0.03, 0.3], [s * 0.07, y, 0.16], [s * 0.075, y, -0.3], [s * 0.05, y, -0.345], [0, y, -0.355]]);
    kit.bar("metal", [s * 0.072, y, -0.26], [s * 0.066, WHEEL, 0], 0.0055, CHROME);
    kit.bar("metal", [s * 0.072, y, -0.02], [s * 0.066, WHEEL, 0], 0.0055, CHROME);
    // foot rests at the hind axle
    kit.bar("metal", [s * 0.06, WHEEL, 0], [s * 0.19, WHEEL, 0], 0.011, "#8c9095", 10);
    kit.bar("paint", [s * 0.1, WHEEL, 0], [s * 0.185, WHEEL, 0], 0.017, BLACK, 10);
  }
  for (const z of [0.08, -0.08, -0.24]) kit.bar("metal", [-0.073, y, z], [0.073, y, z], 0.005, CHROME);
  kit.box("wood", [0.17, 0.016, 0.38], [0, y + 0.013, -0.1], "#7a5636");
  const soft = new THREE.CapsuleGeometry(0.05, 0.3, 8, 20);
  kit.add("shiny", soft, {
    at: [0, y + 0.038, -0.1],
    turn: [Math.PI / 2, 0, 0],
    size: [1.95, 1, 0.56],
    color: "#a3202a",
  });
  for (const s of [-1, 1])
    kit.bar("paint", [s * 0.094, y + 0.036, -0.24], [s * 0.094, y + 0.036, 0.04], 0.0045, "#e2c98f", 6);
  // the bow at its end, to hold on to
  rod([[-0.07, y, -0.3], [-0.085, y + 0.13, -0.335], [0, y + 0.17, -0.345], [0.085, y + 0.13, -0.335], [0.07, y, -0.3]]);
  return kit;
}

/** Handlebar, fork, lamp and bell: everything that turns, but not the wheel. */
function handlebar(): Kit {
  const kit = new Kit();
  const [gx, gy, gz] = GRIP;
  const metal = (points: Vec[], radius: number, segments = 30) =>
    kit.tube("metal", points, radius, CHROME, 9, segments);
  kit.bar("metal", HEAD_TOP, [0, 0.985, 0.814], 0.0125, CHROME, 10);
  metal(
    [[-gx, gy, gz - 0.06], [-gx, gy, gz + 0.02], [-0.225, gy + 0.012, 0.79], [-0.1, 0.99, 0.835], [0, 0.985, 0.825], [0.1, 0.99, 0.835], [0.225, gy + 0.012, 0.79], [gx, gy, gz + 0.02], [gx, gy, gz - 0.06]],
    0.011,
    46,
  );
  for (const s of [-1, 1]) {
    kit.bar("paint", [s * gx, gy, gz - 0.075], [s * gx, gy, gz + 0.045], 0.0175, BLACK, 12);
    // the bars of the brakes below the grips
    metal([[s * (gx - 0.005), gy - 0.055, gz - 0.02], [s * 0.225, gy - 0.05, 0.785], [s * 0.06, 0.945, 0.845], [s * 0.02, 0.9, 0.866]], 0.0045, 22);
    // the fork
    kit.tube("shiny", [[s * 0.045, 0.7, 0.93], [s * 0.05, 0.55, 0.985], [s * 0.054, 0.41, 1.06], [s * 0.056, WHEEL, WHEELBASE]], 0.0115, GREEN, 8, 18);
    kit.bar("metal", [s * 0.056, WHEEL, WHEELBASE], [s * 0.024, 0.6, WHEELBASE + 0.265], 0.003, CHROME, 5);
  }
  kit.box("shiny", [0.115, 0.032, 0.045], [0, 0.708, 0.93], GREEN);
  kit.add("shiny", guard(-0.75, 1.95), { at: FRONT, color: GREEN });
  // the lamp on its holder, and the bell beside the left grip
  kit.bar("metal", [0, 0.87, 0.86], [0, 0.88, 0.94], 0.007, CHROME);
  kit.add("metal", new THREE.SphereGeometry(0.047, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), {
    at: [0, 0.885, 0.965],
    turn: [-Math.PI / 2, 0, 0],
    size: [1, 1.2, 1],
    color: CHROME,
  });
  kit.add("shiny", new THREE.SphereGeometry(0.043, 16, 10), {
    at: [0, 0.885, 0.966],
    size: [1, 1, 0.3],
    color: "#f3e6bd",
  });
  kit.add("metal", new THREE.SphereGeometry(0.028, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), {
    at: [0.15, 1.007, 0.822],
    color: "#e0e3e6",
  });
  kit.bar("metal", [0.15, 0.99, 0.822], [0.15, 1.01, 0.822], 0.03, "#8c9095", 14);
  return kit;
}

function pedals(): Kit {
  const kit = new Kit();
  for (const s of [-1, 1]) {
    kit.bar("metal", [s * 0.06, 0, 0], [s * 0.074, 0, s * ARM], 0.009, "#b4b8bc");
    kit.bar("metal", [s * 0.072, 0, s * ARM], [s * 0.172, 0, s * ARM], 0.006, "#8c9095");
    for (const z of [-0.028, 0.028])
      kit.box("paint", [0.085, 0.021, 0.02], [s * 0.128, 0, s * ARM + z], "#222325");
  }
  kit.bar("metal", [-0.075, 0, 0], [0.075, 0, 0], 0.013, "#8c9095", 12);
  return kit;
}

/** The stand with two legs under the hind axle. */
function stand(): Kit {
  const kit = new Kit();
  const low = -WHEEL - 0.025;
  for (const s of [-1, 1]) {
    kit.bar("metal", [s * 0.07, 0, 0], [s * 0.125, low, 0.03], 0.0075, "#9ea2a7");
    kit.bar("metal", [s * 0.125, low + 0.006, 0.03], [s * 0.125, low + 0.006, -0.05], 0.0075, "#9ea2a7");
  }
  kit.bar("metal", [-0.11, low + 0.1, 0.02], [0.11, low + 0.1, 0.02], 0.006, "#9ea2a7");
  return kit;
}
