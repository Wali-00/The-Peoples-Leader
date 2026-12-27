import * as THREE from "three";

/** A lamp that can be seen, with the colour and the size (in metres) of its shine. */
export interface Bulb {
  at: THREE.Vector3;
  color: THREE.Color;
  size: number;
}

/** Soft light around lamps, as a camera sees it at night. */
export class Halos {
  private readonly picture = paint();

  /** Lamps of the same size are drawn together. */
  around(bulbs: Bulb[]): THREE.Group {
    const group = new THREE.Group();
    const sizes = new Map<number, Bulb[]>();
    for (const b of bulbs) sizes.set(b.size, [...(sizes.get(b.size) ?? []), b]);
    for (const [size, list] of sizes) {
      const g = new THREE.BufferGeometry();
      const all = (what: "at" | "color") =>
        new THREE.Float32BufferAttribute(list.flatMap((b) => b[what].toArray()), 3);
      g.setAttribute("position", all("at"));
      g.setAttribute("color", all("color"));
      const points = new THREE.Points(g, this.material(size, size > 4 ? 0.6 : 0.42));
      points.material.vertexColors = true;
      points.frustumCulled = false;
      group.add(points);
    }
    return group;
  }

  material(size: number, opacity: number): THREE.PointsMaterial {
    return new THREE.PointsMaterial({
      map: this.picture,
      size,
      opacity,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    });
  }

  dispose(): void {
    this.picture.dispose();
  }
}

/** Bright in the middle, with a long soft edge. */
function paint(): THREE.CanvasTexture {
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
