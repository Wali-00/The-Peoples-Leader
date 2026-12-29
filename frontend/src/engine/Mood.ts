import * as THREE from "three";

/** The colours of the finished picture, like the work of a film lab. */
export interface Grade {
  /** Colour of the dark and of the bright parts; [1, 1, 1] changes nothing. */
  shadows: readonly [number, number, number];
  lights: readonly [number, number, number];
  /** 0 = as it is, 0.3 = hard. */
  contrast: number;
  /** 0 = grey, 1 = as it is. */
  colour: number;
  /** How much darker the corners are. */
  corners: number;
  /** Lamps, fire and bright glass shine from this brightness on, this strongly. */
  glow: { from: number; strength: number };
  /** Grains of the film in dark parts: 0.03 can just be seen. */
  grain: number;
}

/** Banks of mist that lie low over fields and water and drift with the wind. */
export interface Mist {
  /** Its colour, as bright as the sky makes it. */
  colour: THREE.Color;
  /** What a metre of it hides at the ground, and how high it lies, in metres. */
  thick: number;
  high: number;
  drift: THREE.Vector2;
  /** Where there is bare earth (red) or a roof (blue) it is thin; and where that picture lies: x, z, 1 / size. */
  ground: THREE.Texture;
  sheet: THREE.Vector4;
}

/** Dust and mist in the air: light on its way through them can be seen. */
export interface Air {
  /** Sun or moon, whose shadow picture tells where its light gets through. */
  sun: THREE.DirectionalLight;
  /** Direction to it. */
  way: THREE.Vector3;
  /** Colour of the shafts times their strength. */
  shafts: THREE.Color;
  /** The light of all lamps in the air, see LampLight, and how much of it is seen. */
  lamps?: { grid: Record<string, THREE.IUniform>; strength: number };
  mist?: Mist;
}

/** How a place looks through the camera at this moment. */
export interface Mood {
  grade: Grade;
  air?: Air;
  /** Some floor here shines: a wet road or polished tiles. */
  shining?: boolean;
}

export const DAY: Grade = {
  shadows: [0.95, 1, 1.07],
  lights: [1.035, 1.005, 0.955],
  contrast: 0.2,
  colour: 1.12,
  corners: 0.3,
  glow: { from: 1.7, strength: 0.16 },
  grain: 0.004,
};

/** An hour before the sun goes down: everything is golden, and the shade is blue. */
export const EVENING: Grade = {
  shadows: [0.95, 0.96, 1.1],
  lights: [1.1, 1, 0.86],
  contrast: 0.22,
  colour: 1.14,
  corners: 0.36,
  glow: { from: 1.3, strength: 0.24 },
  grain: 0.008,
};

/** Under dark clouds: cold and flat, a green shade as before heavy rain. */
export const STORM: Grade = {
  shadows: [0.92, 1, 1.05],
  lights: [0.97, 1.01, 1.02],
  contrast: 0.17,
  colour: 0.92,
  corners: 0.42,
  glow: { from: 1.7, strength: 0.14 },
  grain: 0.012,
};

/** The night of the storm: nearly without colour, only a lantern is warm. */
export const STORM_NIGHT: Grade = {
  shadows: [0.88, 0.98, 1.14],
  lights: [1.02, 1, 0.98],
  contrast: 0.2,
  colour: 0.62,
  corners: 0.5,
  glow: { from: 0.85, strength: 0.28 },
  grain: 0.03,
};

export const NIGHT: Grade = {
  shadows: [0.86, 0.97, 1.2],
  lights: [1.09, 1, 0.86],
  contrast: 0.16,
  colour: 1.06,
  corners: 0.42,
  glow: { from: 0.75, strength: 0.3 },
  grain: 0.022,
};

export const INDOORS: Grade = {
  shadows: [1.02, 0.99, 0.98],
  lights: [1.05, 1.005, 0.93],
  contrast: 0.16,
  colour: 1.08,
  corners: 0.36,
  glow: { from: 1.4, strength: 0.2 },
  grain: 0.01,
};

/** Without any change, for a place that has no mood of its own. */
export const PLAIN: Grade = {
  shadows: [1, 1, 1],
  lights: [1, 1, 1],
  contrast: 0,
  colour: 1.07,
  corners: 0.28,
  glow: { from: 2, strength: 0.13 },
  grain: 0.004,
};

type Three = readonly [number, number, number];

/** Between two looks: part 0 = a, 1 = b. */
export function blendGrades(a: Grade, b: Grade, part: number): Grade {
  if (part <= 0) return a;
  if (part >= 1) return b;
  const mix = (x: number, y: number) => x + (y - x) * part;
  const colour = (x: Three, y: Three): Three => [mix(x[0], y[0]), mix(x[1], y[1]), mix(x[2], y[2])];
  return {
    shadows: colour(a.shadows, b.shadows),
    lights: colour(a.lights, b.lights),
    contrast: mix(a.contrast, b.contrast),
    colour: mix(a.colour, b.colour),
    corners: mix(a.corners, b.corners),
    glow: {
      from: mix(a.glow.from, b.glow.from),
      strength: mix(a.glow.strength, b.glow.strength),
    },
    grain: mix(a.grain, b.grain),
  };
}
