import { ASPHALT } from "../asphalt.glsl";
import { seededRandom } from "../layout";
import {
  BAMBOO_BRIDGE,
  BRIDGE,
  type Crop,
  FIELDS,
  LANES,
  type Point,
  ROAD_Z,
  type Rect,
  SHEET,
  YARDS,
  insideBanks,
  smoothLine,
} from "./plan";
import { shopRects, stallRects } from "./structures";

/** Pixels of the picture for one metre. */
export const SCALE = 4;

const CROPS: Record<Crop, [string, string]> = {
  rice: ["#7fa650", "#75994a"],
  ripe: ["#c2ae55", "#b39f4a"],
  mustard: ["#dcc443", "#cdb43a"],
  soil: ["#a88a62", "#9b7e58"],
  greens: ["#5f9150", "#558548"],
};

export interface MapParts {
  /** Houses with the colour of their roofs. */
  houses: { rect: Rect; roof: string }[];
  trees: Point[];
}

/** From metres to pixels of the picture. */
export const onMap = (x: number, z: number): Point => [
  (x - SHEET[0]) * SCALE,
  (z - SHEET[1]) * SCALE,
];

/** Draws ভালোপুর from above, the way it is built from plan.ts. */
export function drawMap({ houses, trees }: MapParts): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = (SHEET[2] - SHEET[0]) * SCALE;
  canvas.height = (SHEET[3] - SHEET[1]) * SCALE;
  const c = canvas.getContext("2d")!;
  const r = seededRandom(12);
  c.setTransform(SCALE, 0, 0, SCALE, -SHEET[0] * SCALE, -SHEET[1] * SCALE);
  c.lineCap = c.lineJoin = "round";
  const box = ([x0, z0, x1, z1]: Rect, grow = 0) =>
    c.rect(x0 - grow, z0 - grow, x1 - x0 + 2 * grow, z1 - z0 + 2 * grow);
  const fill = (color: string, rect: Rect, grow = 0) => {
    c.fillStyle = color;
    c.beginPath();
    box(rect, grow);
    c.fill();
  };

  fill("#8fae63", SHEET);
  for (let i = 0; i < 900; i++) {
    c.fillStyle = r() < 0.5 ? "rgba(120,152,80,0.35)" : "rgba(168,190,120,0.3)";
    c.beginPath();
    c.arc(
      SHEET[0] + r() * (SHEET[2] - SHEET[0]),
      SHEET[1] + r() * (SHEET[3] - SHEET[1]),
      1 + r() * 5,
      0,
      7,
    );
    c.fill();
  }

  for (const { rect, crop } of FIELDS) {
    const [light, dark] = CROPS[crop];
    fill(light, rect);
    c.strokeStyle = dark;
    c.lineWidth = 0.35;
    c.beginPath();
    for (let z = rect[1] + 0.8; z < rect[3]; z += 1.5) {
      c.moveTo(rect[0], z);
      c.lineTo(rect[2], z);
    }
    c.stroke();
  }

  for (const yard of YARDS) {
    c.fillStyle = "#d3b98c";
    c.beginPath();
    c.roundRect(yard[0], yard[1], yard[2] - yard[0], yard[3] - yard[1], 2.5);
    c.fill();
  }
  water(c);

  const roads = LANES.map(({ points, half }) => {
    const path = new Path2D();
    smoothLine(points, 1).forEach(([x, z], i) =>
      i ? path.lineTo(x, z) : path.moveTo(x, z),
    );
    return { path, half };
  });
  // wider than they are, so they can still be seen on the small map
  for (const [color, more] of [
    ["#a98858", 1.1],
    ["#ead3a4", 0.4],
  ] as const)
    for (const { path, half } of roads) {
      c.strokeStyle = color;
      c.lineWidth = 2 * (half + more);
      c.stroke(path);
    }
  const main = (half: number): Rect => [SHEET[0], ROAD_Z - half, SHEET[2], ROAD_Z + half];
  fill("#c9ab7b", main(ASPHALT + 2));
  fill("#5b5f63", main(ASPHALT + 0.4));
  c.strokeStyle = "#e8e4d8";
  c.lineWidth = 0.35;
  c.setLineDash([3, 3.4]);
  c.beginPath();
  c.moveTo(SHEET[0], ROAD_Z);
  c.lineTo(SHEET[2], ROAD_Z);
  c.stroke();
  c.setLineDash([]);
  for (const z of [BRIDGE[1], BRIDGE[3]])
    fill("#d9d4c6", [BRIDGE[0], z - 0.5, BRIDGE[2], z + 0.5]);
  fill("#b58d4c", BAMBOO_BRIDGE, 0.5);

  const roof = (rect: Rect, color: string) => {
    fill("rgba(30,35,20,0.35)", [rect[0] + 0.8, rect[1] + 0.8, rect[2] + 0.8, rect[3] + 0.8]);
    fill(color, rect);
    c.strokeStyle = "rgba(40,30,20,0.55)";
    c.lineWidth = 0.3;
    c.stroke();
    // the ridge
    const [x0, z0, x1, z1] = rect;
    c.strokeStyle = "rgba(255,255,255,0.45)";
    c.beginPath();
    if (x1 - x0 > z1 - z0) {
      c.moveTo(x0, (z0 + z1) / 2);
      c.lineTo(x1, (z0 + z1) / 2);
    } else {
      c.moveTo((x0 + x1) / 2, z0);
      c.lineTo((x0 + x1) / 2, z1);
    }
    c.stroke();
  };
  for (const rect of shopRects()) roof(rect, "#9fb1ba");
  for (const rect of stallRects()) roof(rect, "#b4876b");
  for (const { rect, roof: color } of houses) roof(rect, color);

  for (const [x, z] of trees) {
    const size = 1.7 + r() * 1.2;
    c.fillStyle = "rgba(30,45,20,0.28)";
    c.beginPath();
    c.arc(x + 0.7, z + 0.7, size, 0, 7);
    c.fill();
    c.fillStyle = r() < 0.5 ? "#4f7f3b" : "#5a8a42";
    c.beginPath();
    c.arc(x, z, size, 0, 7);
    c.fill();
    c.fillStyle = "rgba(170,200,110,0.4)";
    c.beginPath();
    c.arc(x - size * 0.3, z - size * 0.3, size * 0.45, 0, 7);
    c.fill();
  }
  return canvas;
}

/** Pond, canal and river with a sandy bank, point by point. */
function water(c: CanvasRenderingContext2D): void {
  const fine = 2;
  const w = (SHEET[2] - SHEET[0]) * fine;
  const h = (SHEET[3] - SHEET[1]) * fine;
  const image = c.createImageData(w, h);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const x = SHEET[0] + (i + 0.5) / fine;
      if (x < 24) continue;
      const d = insideBanks(x, SHEET[1] + (j + 0.5) / fine);
      if (d < 0) continue;
      const k = (j * w + i) * 4;
      const deep = Math.min(1, Math.max(0, (d - 1.6) / 6));
      const color =
        d < 1.4 ? [214, 193, 142] : [96 - 30 * deep, 158 - 34 * deep, 178 - 22 * deep];
      image.data.set([...color, 255], k);
    }
  const sheet = document.createElement("canvas");
  sheet.width = w;
  sheet.height = h;
  sheet.getContext("2d")!.putImageData(image, 0, 0);
  c.drawImage(sheet, SHEET[0], SHEET[1], w / fine, h / fine);
}
