import * as THREE from "three";
import type { Extra } from "../engine/AssetLoader";
import type { Game } from "../engine/Game";
import { Character } from "../entities/Character";
import { Kit } from "../world/bazaar/Kit";
import type { ValopurWorld } from "../world/valopur/ValopurWorld";

/** A bed in which somebody lies. */
export interface Bed {
  /** Middle of the bed. */
  at: readonly [x: number, z: number];
  /** 0 = the head is in the north, Math.PI = in the south. */
  turn: number;
  blanket: string;
  /** He gets saline through a tube. */
  drip?: boolean;
}

/** What lies on a bed, and for how many pictures he has been seen in it. */
interface Blanket {
  bed: THREE.Group;
  cloth: THREE.Mesh;
  seed: number;
  fits: number;
}

interface Patient extends Bed {
  who: Extra;
  height: number;
}

const PATIENTS: Patient[] = [
  { who: "henna_dada", height: 1.66, at: [-75.1, -17.35], turn: 0, blanket: "#6d9c86", drip: true },
  { who: "rickshawala", height: 1.65, at: [-71.3, -17.35], turn: 0, blanket: "#b9715a" },
  { who: "apa2", height: 1.54, at: [-73.2, -9.4], turn: Math.PI, blanket: "#5f86ad", drip: true },
];

/** Height of the mattress over the floor, and from the skin of the back to the middle of the body. */
const MATTRESS = 0.58;
const BACK = 0.115;

/** The moment of the animation in which they lie, and how far they breathe to both sides of it, in seconds. */
const BREATH = { at: 1, far: 0.22, quick: 1.3 };

/** After so many pictures his body lies as it will stay; then the blanket is laid over it once more. */
const FITS = 4;

/** The blanket: half its width, its length, and how many points it has. */
const CLOTH = { half: 0.62, long: 1.38, across: 44, along: 64 };
/** The blanket ends here, just before the rail at the feet, measured from the middle of the bed. */
const FOOT_END = 0.93;
/** The mattress ends here; from there on the blanket hangs down. */
const EDGE = 0.45;

/** The sick people in the beds of the health centre. */
export class Ward {
  readonly bodies: Character[] = [];
  /** What lies on the bed of each. */
  private readonly beds = new Map<Character, Blanket>();
  private time = 0;
  private readonly things = new THREE.Group();

  static async open(game: Game, world: ValopurWorld): Promise<Ward> {
    const ward = new Ward();
    await Promise.all(PATIENTS.map((p, i) => ward.lay(game, world, p, i)));
    game.scene.add(ward.things);
    return ward;
  }

  private async lay(game: Game, world: ValopurWorld, patient: Patient, i: number): Promise<void> {
    const body = new Character({ model: `extras/${patient.who}`, height: patient.height });
    await game.addCharacter(body);
    this.bodies.push(body);
    this.things.add(this.tuckIn(world, body, patient, i));
    world.air.follow(body.root);
  }

  /** Somebody lies asleep in this bed. Gives back his blanket and his saline, for the scene. */
  tuckIn(world: ValopurWorld, body: Character, bed: Bed, seed: number): THREE.Group {
    const blanket = makeBed(world, body, bed, seed);
    this.beds.set(body, blanket);
    return blanket.bed;
  }

  /** Every frame: their chests go up and down, and nothing else moves under the blankets. */
  update(dt: number): void {
    this.time += dt;
    for (const [body, blanket] of this.beds) {
      const { bed, cloth, seed } = blanket;
      body.setAnimationTime(BREATH.at + BREATH.far * Math.sin(this.time * BREATH.quick + seed));
      if (blanket.fits > FITS || body.resting || !bed.visible) continue;
      // only now somebody sees him, and his arms lie where they really lie
      if (blanket.fits++ < FITS) continue;
      cloth.geometry.dispose();
      cloth.geometry = cover(body, bed, seed);
    }
  }

  /** Who lies nearest to this point. */
  at(x: number, z: number): Character {
    const away = ({ root: { position: p } }: Character) => Math.hypot(p.x - x, p.z - z);
    return this.bodies.reduce((a, b) => (away(b) < away(a) ? b : a));
  }

  /** His blanket is on the bed, or somebody else needs it. */
  cover(body: Character, on: boolean): void {
    this.beds.get(body)!.bed.visible = on;
  }
}

/** Lays somebody on the mattress, with a blanket over him. */
function makeBed(world: ValopurWorld, body: Character, { at: [x, z], turn, blanket, drip }: Bed, seed: number): Blanket {
  const bed = new THREE.Group();
  bed.position.set(x, world.ground(x, z, 0.5) + MATTRESS, z);
  bed.rotation.y = turn;
  bed.updateMatrixWorld(true);

  body.lying = true;
  body.play("idle", 0);
  body.setAnimationSpeed(0);
  body.setAnimationTime(BREATH.at);
  body.root.rotation.order = "YXZ";
  body.root.rotation.set(-Math.PI / 2, turn, 0);
  bed.localToWorld(body.root.position.set(0, BACK, 0.74));
  body.update(0);

  const cloth = new THREE.Mesh(
    cover(body, bed, seed),
    new THREE.MeshStandardMaterial({ color: blanket, roughness: 0.95, side: THREE.DoubleSide }),
  );
  cloth.castShadow = cloth.receiveShadow = true;
  bed.add(cloth);
  if (drip) bed.add(saline(world));
  world.air.follow(bed);
  return { bed, cloth, seed, fits: 0 };
}

/**
 * A blanket from the feet to the chest. It is laid over the skin of the body as it is:
 * every point is as high as what is below it, and the cloth between is stretched.
 */
function cover(
  body: Character,
  bed: THREE.Object3D,
  seed: number,
): THREE.BufferGeometry {
  const { half, long, across, along } = CLOTH;
  const wide = across + 1;
  const head = FOOT_END - long;
  const below = new Float32Array(wide * (along + 1)).fill(0.02);
  const p = new THREE.Vector3();
  body.root.updateMatrixWorld(true);
  body.root.traverse((o) => {
    const mesh = o as THREE.SkinnedMesh;
    if (!mesh.isSkinnedMesh) return;
    for (let i = 0; i < mesh.geometry.attributes.position.count; i++) {
      mesh.getVertexPosition(i, p);
      bed.worldToLocal(mesh.localToWorld(p));
      const u = Math.round(((p.x + half) / (half * 2)) * across);
      const v = Math.round(((p.z - head) / long) * along);
      for (let k = Math.max(0, v - 1); k <= Math.min(along, v + 1); k++)
        for (let n = Math.max(0, u - 1); n <= Math.min(across, u + 1); n++)
          below[k * wide + n] = Math.max(below[k * wide + n], p.y + 0.022);
    }
  });
  // like a cloth: nowhere under the skin, and as straight as it can be in between
  const high = below.slice();
  for (let turn = 0; turn < 90; turn++)
    for (let k = 0; k <= along; k++)
      for (let n = 1; n < across; n++) {
        const i = k * wide + n;
        const up = high[k > 0 ? i - wide : i];
        const down = high[k < along ? i + wide : i];
        const mean = (high[i - 1] + high[i + 1] + up + down) / 4;
        high[i] = Math.max(below[i], mean - 0.0012);
        if (k === along) high[i] = 0.02; // tucked in at the feet
      }
  const g = new THREE.PlaneGeometry(half * 2, long, across, along);
  g.rotateX(-Math.PI / 2);
  const at = g.attributes.position;
  for (let i = 0; i < at.count; i++) {
    let x = at.getX(i);
    const z = at.getZ(i) + head + long / 2;
    const fold =
      Math.sin(x * 23 + z * 5 + seed) * Math.sin(z * 13 - x * 4 + seed * 2) * 0.005 +
      Math.sin(x * 9 - z * 21 + seed) * 0.004;
    let y = high[i] + 0.006 + fold;
    const over = Math.abs(x) - EDGE;
    if (over > 0) {
      // over the edge of the bed it hangs down
      y = Math.min(y, 0.04) - over * 1.5;
      x = Math.sign(x) * (EDGE + 0.012 + Math.sin(z * 17 + seed) * 0.008 + over * 0.1);
    }
    at.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  return g;
}

/** The stand with the bag of saline, and the thin tube down to the arm. */
function saline(world: ValopurWorld): THREE.Group {
  const kit = new Kit();
  const floor = -MATTRESS;
  const [x, z] = [0.6, -0.62];
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + 0.4;
    kit.bar(
      "metal",
      [x, floor + 0.07, z],
      [x + Math.cos(a) * 0.2, floor + 0.02, z + Math.sin(a) * 0.2],
      0.011,
      "#b9bec2",
    );
  }
  kit.bar("metal", [x, floor + 0.05, z], [x, 1.32, z], 0.011, "#c9ced2");
  kit.tube(
    "metal",
    [
      [x, 1.3, z],
      [x - 0.05, 1.37, z],
      [x - 0.12, 1.34, z],
      [x - 0.12, 1.3, z],
    ],
    0.006,
    "#c9ced2",
  );
  kit.add("shiny", new THREE.CapsuleGeometry(0.045, 0.13, 6, 14), {
    at: [x - 0.12, 1.18, z],
    size: [1, 1, 0.55],
    color: "#dfeaf0",
  });
  kit.box("paint", [0.055, 0.07, 0.004], [x - 0.12, 1.19, z + 0.027], "#3f78b5");
  kit.bar("shiny", [x - 0.12, 1.0, z], [x - 0.12, 1.07, z], 0.011, "#e8f1f4");
  kit.tube(
    "shiny",
    [
      [x - 0.12, 1.0, z],
      [x - 0.1, 0.55, z + 0.1],
      [x - 0.13, 0.2, z + 0.32],
      [0.3, 0.2, 0.02],
    ],
    0.0035,
    "#e3edf0",
    5,
    40,
  );
  return kit.build(world.surfaces);
}
