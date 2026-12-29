import * as THREE from "three";
import type { CollisionWorld } from "../../engine/Collision";
import { Kit, type Look as Surface } from "../bazaar/Kit";
import { seededRandom } from "../layout";
import { Cloth, type Walker, cotton } from "../props/Cloth";

/** A clothesline: its middle, and whether it runs north and south. */
type Line = [x: number, z: number, northward: boolean];

/** In the yards of the houses, away from doors and from the ways of people. */
const LINES: Line[] = [
  [-12, 51, true], // Shanto's home
  [-38, 23.8, true], // Mitu's home
  [12.8, 29.3, false], // the headman
  [-61.3, 58.8, true],
  [-44.5, 52.8, false],
  [-68, 43.8, true],
  [-63.5, -52.5, true],
  [117, 24, false],
];
const LONG = 4.6;
const HIGH = 1.96;
/** The rope hangs through so far in the middle. */
const SAG = 0.12;
/** Farther away than this from the eye, in metres, a cloth hangs still. */
const NEAR = 30;
const BAMBOO = "#a8924f";

/** One thing on the line: how wide it is and how far it hangs down. */
interface Wash {
  wide: number;
  long: number;
  heavy: number;
  look: Look;
}
type Look = "red" | "green" | "blue" | "checked" | "towel";

const SAREES: Look[] = ["red", "green", "blue"];

/** Sarees, lungis and গামছা that dry in the yards, on ropes between two bamboo poles. */
export class Laundry {
  readonly root = new THREE.Group();
  private readonly drying = new THREE.Group();
  private readonly cloths: Cloth[] = [];
  private readonly looks: Record<Look, THREE.MeshStandardMaterial>;
  private readonly people: Walker[] = [];

  constructor(surfaces: Record<Surface, THREE.Material>, ground: (x: number, z: number) => number) {
    const kit = new Kit();
    this.looks = {
      red: cotton(saree("#a3202b", "#e0b04a", 3)),
      green: cotton(saree("#1f6b4a", "#e6d08a", 4)),
      blue: cotton(saree("#2c4f8f", "#e9e2cf", 5)),
      checked: cotton(checks("#dfe3dc", ["#29508a", "#2f7a62"], 9), 0.4),
      towel: cotton(checks("#e9dfd0", ["#b3262b", "#b3262b"], 7), 0.35),
    };
    const random = seededRandom(83);
    LINES.forEach(([x, z, northward], i) => {
      const y = ground(x, z);
      const end = (s: number): [number, number] => (northward ? [x, z + (s * LONG) / 2] : [x + (s * LONG) / 2, z]);
      const [a, b] = [end(-1), end(1)];
      for (const [px, pz] of [a, b]) kit.bar("shiny", [px, ground(px, pz) - 0.4, pz], [px, y + HIGH + 0.16, pz], 0.034, BAMBOO);
      const rope = (s: number) => HIGH - SAG * (1 - s * s);
      for (let k = 0; k < 8; k++) {
        const [s, t] = [k / 4 - 1, (k + 1) / 4 - 1];
        const [p, q] = [end(s), end(t)];
        kit.bar("paint", [p[0], y + rope(s), p[1]], [q[0], y + rope(t), q[1]], 0.006, "#c9bfa6", 4);
      }
      let from = -LONG / 2 + 0.28;
      for (const wash of washing(i, random)) {
        this.hang(wash, (along, down, to) => {
          const s = (from + along) / (LONG / 2);
          const [px, pz] = end(s);
          return to.set(px, y + rope(s) - down, pz);
        });
        from += wash.wide + 0.1 + random() * 0.08;
      }
    });
    const poles = kit.build(surfaces);
    poles.traverse((o) => (o.castShadow = o.receiveShadow = true));
    this.root.add(poles, this.drying);
  }

  private hang({ wide, long, heavy, look }: Wash, at: (along: number, down: number, to: THREE.Vector3) => void): void {
    const cloth = new Cloth(
      {
        across: Math.round(wide / 0.13) + 1,
        down: Math.round(long / 0.13) + 1,
        place: (u, v, to) => at(u * wide, v * long, to),
        // it is laid over the rope, so all of its upper edge stays there
        held: (_, k) => k === 0,
        heavy,
      },
      this.looks[look],
    );
    this.cloths.push(cloth);
    this.drying.add(cloth.mesh);
  }

  /** The poles are thin, but nobody walks through them. */
  solidify(world: CollisionWorld): void {
    for (const [x, z, northward] of LINES)
      for (const s of [-1, 1])
        world.addPost(x + (northward ? 0 : (s * LONG) / 2), z + (northward ? (s * LONG) / 2 : 0), 0.05, 2.2);
  }

  /** Who is near: the cloth slides round them. */
  passBy(people: readonly THREE.Vector3[]): void {
    this.people.length = 0;
    for (const at of people) this.people.push({ at, high: 1.72 });
  }

  /** Before night and before rain somebody takes everything in. */
  set out(yes: boolean) {
    this.drying.visible = yes;
  }

  update(dt: number, eye: THREE.Vector3): void {
    if (!this.drying.visible) return;
    for (const cloth of this.cloths) {
      const far = cloth.place.distanceTo(eye);
      if (far > NEAR) continue;
      cloth.update(dt, this.people.filter(({ at }) => Math.hypot(at.x - cloth.place.x, at.z - cloth.place.z) < 1.8));
    }
  }

  dispose(): void {
    for (const look of Object.values(this.looks)) look.map?.dispose();
  }
}

/** What hangs on one rope: a saree in two folds, and two small things. */
function washing(line: number, random: () => number): Wash[] {
  const saree: Wash = { wide: 1.9 + random() * 0.25, long: 1.16, heavy: 1, look: SAREES[line % SAREES.length] };
  const lungi: Wash = { wide: 1.02, long: 1.04, heavy: 1.4, look: "checked" };
  const towel: Wash = { wide: 0.62, long: 0.78 + random() * 0.1, heavy: 1.7, look: "towel" };
  return line % 2 ? [towel, saree, lungi] : [lungi, saree, towel];
}

/** Paints a cloth of the size 256 x 256 and hands it over as a texture. */
function woven(paint: (pen: CanvasRenderingContext2D, size: number) => void): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const pen = canvas.getContext("2d")!;
  paint(pen, size);
  // threads, so that it does not look like paper
  const random = seededRandom(5);
  for (let i = 0; i < size; i += 2) {
    pen.fillStyle = `rgba(0,0,0,${random() * 0.09})`;
    pen.fillRect(i, 0, 1, size);
    pen.fillStyle = `rgba(255,255,255,${random() * 0.07})`;
    pen.fillRect(0, i, size, 1);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

/** A saree: a broad border with waves at the lower edge, and small dots on the field. */
function saree(field: string, border: string, dots: number): THREE.CanvasTexture {
  return woven((pen, size) => {
    pen.fillStyle = field;
    pen.fillRect(0, 0, size, size);
    pen.fillStyle = border;
    for (let y = 0; y < dots; y++)
      for (let x = 0; x < dots * 2; x++) {
        pen.beginPath();
        pen.arc(((x + (y % 2 ? 0.75 : 0.25)) / (dots * 2)) * size, ((y + 0.5) / dots) * size * 0.76, 2.2, 0, Math.PI * 2);
        pen.fill();
      }
    pen.fillRect(0, size * 0.81, size, 3);
    pen.fillRect(0, size * 0.85, size, size * 0.12);
    pen.strokeStyle = field;
    pen.lineWidth = 3;
    pen.beginPath();
    for (let x = 0; x <= size; x += 2) pen.lineTo(x, size * 0.91 + Math.sin((x / size) * Math.PI * 24) * 6);
    pen.stroke();
  });
}

/** Woven checks of a lungi or a গামছা: stripes one way lie over the stripes the other way. */
function checks(ground: string, colors: [string, string], many: number): THREE.CanvasTexture {
  return woven((pen, size) => {
    pen.fillStyle = ground;
    pen.fillRect(0, 0, size, size);
    const step = size / many;
    pen.globalAlpha = 0.62;
    for (let i = 0; i < many; i++) {
      pen.fillStyle = colors[i % 2];
      pen.fillRect(i * step, 0, step * 0.5, size);
      pen.fillRect(0, i * step, size, step * 0.5);
      pen.fillRect((i + 0.72) * step, 0, step * 0.07, size);
      pen.fillRect(0, (i + 0.72) * step, size, step * 0.07);
    }
    pen.globalAlpha = 1;
  });
}
