import * as THREE from "three";
import { freeMemory } from "../../engine/freeMemory";
import { Kit, type Look } from "../bazaar/Kit";
import { cutOut } from "../cutOut";
import type { Building } from "../valopur/Building";
import { Drips } from "./Drips";
import { dent, tinKinds, tinSheet, tinted } from "./tinSheet";

/** The roof of the tin school over the first class room: the middle of its ridge, and how steep it is. */
const RIDGE = new THREE.Vector3(-25.56, 4.66, -54.05);
export const STEEP = Math.atan(0.515);
/** The storm has taken this part of the roof and of the ceiling below it. */
const HOLE = new THREE.Box3(new THREE.Vector3(-25.5, 2.9, -56.05), new THREE.Vector3(-22.78, 5, -52.05));
const CEILING = new THREE.Box3(new THREE.Vector3(-25.5, 2.9, -56.05), new THREE.Vector3(-23.02, 3.6, -52.05));
/** The floor of the class room. */
const FLOOR = 0.4;
/** The new sheets: how many, how big, and from the middle of one to the next. */
export const SHEETS = 5;
export const SHEET = { wide: 0.88, long: 3.3, step: 0.81 };
/** Each sheet lies so far down from the ridge, in metres to its middle. */
const DOWN = 1.6;
/** Rows of beams across, and with them the nails: metres down from the ridge. */
export const ROWS = [0.4, 1.65, 2.9];
/** Beams from the ridge down to the wall. */
const RAFTERS = [-1.95, -0.98, 0, 0.98, 1.95];
/** Water comes through a weak roof here, on a desk or on the floor. */
export const LEAKS: [x: number, z: number, floor?: number][] = [
  [-24.92, -53.9, 1.165],
  [-23.62, -55.0, 1.165],
  [-25.42, -54.5],
  [-23.55, -52.35],
];
const NAIL = 0.055;
/** Puddles on the floor of the class room in the morning after the storm. */
const PUDDLES: [x: number, z: number, wide: number][] = [
  [-25.55, -51.55, 0.5],
  [-24.2, -51.45, 0.36],
  [-25.65, -53.8, 0.32],
  [-23.35, -53.1, 0.3],
  [-25.6, -55.2, 0.38],
];
/** Wet books lie on the desks and on the floor. */
const BOOKS: [x: number, y: number, z: number, turn: number, color: string][] = [
  [-24.7, 1.162, -52.85, 0.3, "#7b3b2f"],
  [-23.9, 1.162, -52.8, -0.4, "#2f4f6e"],
  [-24.35, 1.162, -53.95, 1.1, "#4d6b3c"],
  [-27.3, 1.162, -53.9, 0.2, "#7a6a3a"],
  [-24.95, 0.412, -51.75, 0.9, "#8a5a2c"],
];
/** The ladder leans against the edge of the veranda roof. */
export const LADDER = { foot: new THREE.Vector3(-19.05, 0, -55.6), top: new THREE.Vector3(-20.25, 3.45, -55.6) };
/** The lowest rung of the ladder, and from one to the next: metres above the ground. */
export const RUNGS = { first: 0.2, apart: 0.31, count: 11 };
/** Whatever is not on the roof yet lies here. */
const PILE = new THREE.Vector3(-17.6, 0, -57.6);

/** How the roof is: as before the storm, open, half built, or new. */
export type RoofState = "whole" | "ruined" | "works" | "done";

/** A sheet as it lies on the roof: how far it is from its place, and its three nails. */
interface Laid {
  mesh: THREE.Mesh<THREE.BufferGeometry>;
  nails: THREE.Mesh[];
}

/** The open roof of the school after the storm, and everything Shanto builds there. */
export class RoofGround {
  readonly root = new THREE.Group();
  /** Water that comes through a weak roof. */
  readonly drips: Drips;
  private readonly open = { value: 0 };
  /** Its x runs along the ridge to the north... seen from below, z runs down the slope, y stands on it. */
  private readonly slope = new THREE.Group();
  private readonly ruin = new THREE.Group();
  private readonly beams: Record<"old" | "new", THREE.Group>;
  private readonly laid: Laid[];
  private readonly rings: THREE.InstancedMesh;
  private readonly ladder: THREE.Group;
  private readonly pile: THREE.Mesh[] = [];
  private readonly plain: THREE.BufferGeometry;
  private readonly kinds: THREE.MeshStandardMaterial[];

  constructor(surfaces: Record<Look, THREE.Material>, school: Building) {
    school.root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.name.startsWith("tin")) cutOut(mesh, HOLE, this.open);
      if (mesh.name.startsWith("bamboo")) cutOut(mesh, CEILING, this.open);
    });
    this.kinds = tinKinds(surfaces.tin);
    this.slope.position.copy(RIDGE);
    this.slope.rotation.set(0, Math.PI / 2, 0);
    this.slope.rotateX(STEEP);
    this.beams = { old: frame(surfaces, "#6b5138"), new: frame(surfaces, "#c79a5e") };
    this.plain = tinSheet(SHEET.wide, SHEET.long, 36);
    const iron = new THREE.MeshStandardMaterial({ color: "#8f949a", roughness: 0.4, metalness: 0.8 });
    const head = nail();
    this.laid = Array.from({ length: SHEETS }, () => ({
      mesh: new THREE.Mesh(this.plain.clone(), this.kinds[0]),
      nails: ROWS.map(() => new THREE.Mesh(head, iron)),
    }));
    this.rings = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.017, 0.019, 0.006, 14),
      new THREE.MeshStandardMaterial({ color: "#17181a", roughness: 0.8 }),
      SHEETS * ROWS.length,
    );
    this.rings.frustumCulled = false;
    this.slope.add(this.beams.old, this.beams.new, this.rings, ...this.laid.flatMap(({ mesh, nails }) => [mesh, ...nails]));
    this.tear(surfaces);
    this.wetFloor(surfaces);
    this.ladder = ladder(surfaces);
    for (let i = 0; i < SHEETS; i++) {
      const sheet = new THREE.Mesh(this.plain, this.kinds[0]);
      sheet.position.copy(PILE);
      sheet.position.y = 0.09 + i * 0.024;
      sheet.rotation.y = 0.12 + Math.sin(i * 2.3) * 0.03;
      this.pile.push(sheet);
    }
    this.drips = new Drips(LEAKS, (x) => RIDGE.y - (x - RIDGE.x) * Math.tan(STEEP) - 0.06, FLOOR);
    this.root.add(this.slope, this.ruin, this.ladder, ...this.pile, ...this.drips.parts);
    this.root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = !this.drips.parts.includes(mesh as THREE.InstancedMesh) && !mesh.userData.flat;
      mesh.receiveShadow = true;
    });
    // one sees the sky through the hole, so the tin must not disappear at its edge
    this.root.userData.moves = true;
    this.root.updateMatrixWorld(true);
    this.set("whole");
  }

  /** wood 1 = new beams; tin = which sheets; rings = nails with rubber. */
  look({ tin, wood, nails }: { tin: number; wood: number; nails: number }): void {
    for (const { mesh } of this.laid) mesh.material = this.kinds[tin];
    for (const sheet of this.pile) sheet.material = this.kinds[tin];
    this.beams.new.userData.wanted = wood === 1;
    this.rings.userData.wanted = nails === 1;
    this.showBeams();
  }

  set(state: RoofState): void {
    const builds = state === "works" || state === "done";
    this.open.value = state === "whole" ? 0 : 1;
    this.root.visible = state !== "whole";
    this.ruin.visible = state === "ruined";
    this.ladder.visible = state === "works";
    this.slope.userData.builds = builds;
    this.showBeams();
    for (let i = 0; i < SHEETS; i++) {
      this.unlay(i);
      if (state !== "done") continue;
      this.lay(i, 0);
      ROWS.forEach((_, k) => this.drive(i, k, 1));
    }
    this.pile.forEach((sheet) => (sheet.visible = state === "works"));
    this.drips.strong = 0;
  }

  private showBeams(): void {
    const { old, new: fresh } = this.beams;
    fresh.visible = fresh.userData.wanted === true && this.slope.userData.builds === true;
    old.visible = !fresh.visible;
  }

  // ---- the work on the roof ----

  /** The place of a sheet along the ridge, as the slope sees it. */
  private along(sheet: number): number {
    // he begins in the north, beside the ladder
    return -(sheet - (SHEETS - 1) / 2) * SHEET.step;
  }

  /** A point on the new roof in the world: sheet, metres beside its middle, metres down from the ridge, metres above. */
  point(sheet: number, beside: number, down: number, high = 0): THREE.Vector3 {
    return this.slope.localToWorld(new THREE.Vector3(this.along(sheet) + beside, high, down));
  }

  /** The way straight up out of the roof. */
  get up(): THREE.Vector3 {
    return new THREE.Vector3(0, 1, 0).transformDirection(this.slope.matrixWorld);
  }

  private unlay(sheet: number): void {
    const { mesh, nails } = this.laid[sheet];
    mesh.visible = false;
    mesh.geometry.copy(this.plain);
    nails.forEach((one, k) => {
      one.visible = false;
      this.ring(sheet, k, false);
    });
  }

  /** The sheet lies there, or hangs in the air over its place: beside = metres to the north of it. */
  lay(sheet: number, beside: number, high = 0): void {
    const { mesh } = this.laid[sheet];
    if (!mesh.visible && this.pile[SHEETS - 1 - sheet].visible) this.pile[SHEETS - 1 - sheet].visible = false;
    mesh.visible = true;
    // where two sheets meet, the later one lies on top
    mesh.position.set(this.along(sheet) + beside, 0.014 + sheet * 0.0035 + high, DOWN);
    mesh.rotation.set(0, 0, 0);
  }

  /** deep: 0 = the nail stands on the tin, 1 = it is driven in. */
  drive(sheet: number, row: number, deep: number, askew = 0): void {
    const one = this.laid[sheet].nails[row];
    one.visible = true;
    one.position.set(this.along(sheet), 0.026 + sheet * 0.0035 + NAIL * (1 - deep), ROWS[row]);
    one.rotation.set(askew, 0, askew * 0.8);
    this.ring(sheet, row, deep >= 1);
  }

  /** The head of a nail, in the world. */
  head(sheet: number, row: number, deep: number): THREE.Vector3 {
    return this.point(sheet, 0, ROWS[row], 0.03 + NAIL * (1 - deep));
  }

  /** A blow beside the nail: the tin is bent there. */
  bend(sheet: number, row: number): void {
    const aside = (Math.random() < 0.5 ? -1 : 1) * (0.05 + Math.random() * 0.04);
    dent(this.laid[sheet].mesh.geometry, aside, ROWS[row] - DOWN + (Math.random() - 0.5) * 0.1);
  }

  private ring(sheet: number, row: number, on: boolean): void {
    const shown = on && this.rings.userData.wanted === true;
    const m = new THREE.Matrix4().makeScale(Number(shown), Number(shown), Number(shown));
    m.setPosition(this.along(sheet), 0.027 + sheet * 0.0035, ROWS[row]);
    this.rings.setMatrixAt(sheet * ROWS.length + row, m);
    this.rings.instanceMatrix.needsUpdate = true;
  }

  // ---- what the storm has left ----

  /** Torn sheets: one still hangs at the edge of the hole, two lie outside. */
  private tear(surfaces: Record<Look, THREE.Material>): void {
    const rusty = this.kinds[0];
    const torn = (seed: number, long: number) => {
      const g = tinSheet(SHEET.wide, long, 24);
      const { position } = g.attributes;
      for (let i = 0; i < position.count; i++) {
        const [x, z] = [position.getX(i), position.getZ(i) / long];
        const curl = Math.max(0, z + 0.1) ** 2 * 0.9;
        position.setY(i, position.getY(i) + curl + Math.sin(x * 5 + seed) * 0.05 * (z + 0.5));
      }
      g.computeVertexNormals();
      return new THREE.Mesh(g, rusty);
    };
    const hangs = torn(1, 1.9);
    hangs.position.set(-24.95, 4.12, -55.95);
    hangs.rotation.set(0.5, Math.PI / 2, 0, "YXZ");
    hangs.rotateZ(0.55);
    const near = torn(2.4, 2.6);
    near.position.set(-17.2, 0.05, -57.3);
    near.rotation.set(0, 0.7, 0);
    const far = torn(4, 2.2);
    far.position.set(-15.6, 0.05, -50.2);
    far.rotation.set(0, -0.9, 0);
    // a broken beam hangs into the room
    const kit = new Kit();
    kit.bar("wood", [-25.2, 4.3, -52.35], [-24.35, 2.55, -52.75], 0.035, "#6b5138", 6);
    kit.bar("wood", [-16.5, 0.05, -55.9], [-15.1, 0.05, -56.8], 0.035, "#6b5138", 6);
    this.ruin.add(hangs, near, far, kit.build(surfaces));
  }

  private wetFloor(surfaces: Record<Look, THREE.Material>): void {
    const water = new THREE.MeshStandardMaterial({
      color: "#2a2620",
      roughness: 0.04,
      metalness: 0.2,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    PUDDLES.forEach(([x, z, wide], n) => {
      const shape = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2);
      const { position } = shape.attributes;
      for (let i = 1; i < position.count; i++) {
        const a = Math.atan2(position.getZ(i), position.getX(i));
        const r = wide * (1 + 0.2 * Math.sin(a * 2 + n) + 0.13 * Math.sin(a * 5 + n * 2));
        position.setXYZ(i, Math.cos(a) * r, 0, Math.sin(a) * r * 0.75);
      }
      const puddle = new THREE.Mesh(shape, water);
      puddle.position.set(x, FLOOR + 0.004, z);
      puddle.userData.flat = true;
      this.ruin.add(puddle);
    });
    const kit = new Kit();
    for (const [x, y, z, turn, color] of BOOKS) {
      kit.box("paint", [0.17, 0.008, 0.23], [x, y + 0.004, z], color, [0, turn, 0]);
      kit.box("paint", [0.16, 0.018, 0.22], [x, y + 0.017, z], "#d8ccb0", [0, turn, 0]);
      kit.box("paint", [0.17, 0.006, 0.23], [x, y + 0.029, z], color, [0.02, turn + 0.05, 0.03]);
    }
    this.ruin.add(kit.build(surfaces));
  }

  dispose(): void {
    freeMemory(this.root);
    this.plain.dispose();
    for (const kind of this.kinds) kind.dispose();
  }
}

/** Beams from the ridge to the wall, and others across that carry the tin. */
function frame(surfaces: Record<Look, THREE.Material>, color: string): THREE.Group {
  const kit = new Kit();
  const long = 3.25;
  for (const x of RAFTERS) kit.box("wood", [0.07, 0.09, long], [x, -0.1, long / 2], color);
  for (const z of ROWS) kit.box("wood", [4.3, 0.055, 0.06], [0, -0.028, z], color);
  return kit.build({ ...surfaces, wood: tinted(surfaces.wood, "#ffffff") });
}

/** A nail that stands on its point; the origin is at the lower side of its head. */
function nail(): THREE.BufferGeometry {
  const points = [[0, -0.07], [0.0022, -0.06], [0.0022, 0], [0.0075, 0], [0.0075, 0.0025], [0, 0.0032]];
  return new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), 10);
}

/** Two poles of bamboo and rungs between them. */
function ladder(surfaces: Record<Look, THREE.Material>): THREE.Group {
  const { foot, top } = LADDER;
  const kit = new Kit();
  const at = (k: number, side: number): [number, number, number] => {
    const p = foot.clone().lerp(top, k);
    return [p.x, p.y, p.z + side * 0.21];
  };
  for (const s of [-1, 1]) kit.bar("shiny", at(-0.01, s), at(1.02, s), 0.026, "#b39a58");
  for (let i = 0; i < RUNGS.count; i++) {
    const k = (RUNGS.first + i * RUNGS.apart) / top.y;
    kit.bar("shiny", at(k, -1.15), at(k, 1.15), 0.016, "#a88c4c");
  }
  return kit.build(surfaces);
}
