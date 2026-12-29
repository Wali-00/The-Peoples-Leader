import * as THREE from "three";
import {
  FIELDS,
  LANES,
  SHEET,
  YARDS,
  smoothLine,
  type Crop,
  type Rect,
} from "./plan";

/** Pixels per metre. */
const FINE = 7;
const WIDE = SHEET[2] - SHEET[0];
const LONG = SHEET[3] - SHEET[1];

/** What a field looks like from far away. */
const CROPS: Record<Crop, string> = {
  rice: "#6f9a3c",
  ripe: "#bda44a",
  mustard: "#d8bf1e",
  soil: "#7d6145",
  greens: "#4f8438",
};

/**
 * Pictures of the whole village from above, painted when the game starts.
 * ground: red = bare earth, green = field, blue = how much sky a roof takes away.
 * crops: the colour of the fields.
 */
export class LandPaint {
  readonly ground: THREE.CanvasTexture;
  readonly crops: THREE.CanvasTexture;
  private pixels: Uint8ClampedArray;
  private readonly width = Math.round(WIDE * FINE);
  private readonly ink: CanvasRenderingContext2D;

  /** roofs = places under a roof; the light there is dim. */
  constructor(roofs: { rect: Rect; dark: number }[]) {
    const ink = this.sheet(FINE, "#000000");
    /** Softens the edges of a whole layer at once; shape by shape takes ten times as long. */
    const layer = (soft: number, draw: (sharp: CanvasRenderingContext2D) => void) => {
      const sharp = this.sheet(FINE, "#000000");
      sharp.globalCompositeOperation = "lighter";
      draw(sharp);
      ink.save();
      ink.resetTransform();
      ink.globalCompositeOperation = "lighter";
      ink.filter = `blur(${FINE * soft}px)`;
      ink.drawImage(sharp.canvas, 0, 0);
      ink.restore();
    };
    layer(0.4, (sharp) => {
      sharp.lineCap = sharp.lineJoin = "round";
      sharp.strokeStyle = sharp.fillStyle = "#ff0000";
      for (const { points, half } of LANES) {
        sharp.lineWidth = half * 2;
        sharp.beginPath();
        for (const [x, z] of smoothLine(points)) sharp.lineTo(x, z);
        sharp.stroke();
      }
      for (const [x0, z0, x1, z1] of YARDS) {
        sharp.beginPath();
        sharp.roundRect(x0, z0, x1 - x0, z1 - z0, 3);
        sharp.fill();
      }
    });
    layer(0.15, (sharp) => {
      sharp.fillStyle = "#00ff00";
      for (const { rect } of FIELDS) fill(sharp, rect);
    });
    layer(0.55, (sharp) => {
      for (const { rect, dark } of roofs) {
        sharp.fillStyle = `rgb(0,0,${Math.round(dark * 255)})`;
        fill(sharp, rect);
      }
    });
    this.ink = ink;
    this.ground = this.texture(ink);
    this.pixels = this.read();

    const color = this.sheet(FINE / 2, "#6c8440");
    for (const { rect, crop } of FIELDS) {
      color.fillStyle = CROPS[crop];
      fill(color, rect);
    }
    this.crops = this.texture(color);
    this.crops.colorSpace = THREE.SRGBColorSpace;
  }

  /** Turns a field into trampled earth with soft, uneven edges. */
  trample([x0, z0, x1, z1]: Rect): void {
    const { ink } = this;
    ink.fillStyle = "#000000";
    fill(ink, [x0 - 0.2, z0 - 0.2, x1 + 0.2, z1 + 0.2]);
    ink.save();
    ink.filter = `blur(${FINE * 0.6}px)`;
    ink.fillStyle = "#e00000";
    ink.beginPath();
    const [x, z] = [(x0 + x1) / 2, (z0 + z1) / 2];
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      const uneven = 0.92 + Math.sin(a * 3 + 1) * 0.05 + Math.sin(a * 7) * 0.03;
      ink.lineTo(
        x + Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.7 * ((x1 - x0) / 2) * uneven,
        z + Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 0.7 * ((z1 - z0) / 2) * uneven,
      );
    }
    ink.fill();
    ink.restore();
    this.ground.needsUpdate = true;
    this.pixels = this.read();
  }

  private read(): Uint8ClampedArray {
    const { canvas } = this.ink;
    return this.ink.getImageData(0, 0, canvas.width, canvas.height).data;
  }

  /** An empty picture on which one draws in metres. */
  private sheet(fine: number, color: string): CanvasRenderingContext2D {
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(WIDE * fine);
    canvas.height = Math.round(LONG * fine);
    const ink = canvas.getContext("2d", { willReadFrequently: true })!;
    ink.fillStyle = color;
    ink.fillRect(0, 0, canvas.width, canvas.height);
    ink.scale(fine, fine);
    ink.translate(-SHEET[0], -SHEET[1]);
    return ink;
  }

  private texture(ink: CanvasRenderingContext2D): THREE.CanvasTexture {
    const t = new THREE.CanvasTexture(ink.canvas);
    t.flipY = false;
    t.anisotropy = 4;
    return t;
  }

  /** Bare earth, field and roof at a point, each from 0 to 1. */
  at(x: number, z: number): { earth: number; field: number; roof: number } {
    const px = Math.floor((x - SHEET[0]) * FINE);
    const pz = Math.floor((z - SHEET[1]) * FINE);
    const i = (pz * this.width + px) * 4;
    const known = px >= 0 && px < this.width && i >= 0 && i < this.pixels.length;
    if (!known) return { earth: 0, field: 0, roof: 0 };
    return {
      earth: this.pixels[i] / 255,
      field: this.pixels[i + 1] / 255,
      roof: this.pixels[i + 2] / 255,
    };
  }

  /** For shaders: `sheetAt(xz)` gives the place in these pictures. */
  /** Where the pictures lie, for programs that have no use for sheetAt: x, z, 1 / size. */
  static readonly PLACE = new THREE.Vector4(SHEET[0], SHEET[1], 1 / WIDE, 1 / LONG);

  static readonly GLSL = /* glsl */ `
    uniform sampler2D uSheet, uCrops;
    vec2 sheetAt(vec2 p) { return (p - vec2(${SHEET[0].toFixed(1)}, ${SHEET[1].toFixed(1)})) / vec2(${WIDE.toFixed(1)}, ${LONG.toFixed(1)}); }
  `;

  dispose(): void {
    this.ground.dispose();
    this.crops.dispose();
  }
}

function fill(ink: CanvasRenderingContext2D, [x0, z0, x1, z1]: Rect): void {
  ink.fillRect(x0, z0, x1 - x0, z1 - z0);
}
