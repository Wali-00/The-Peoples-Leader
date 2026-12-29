export type GraphicsLevel = "smooth" | "standard" | "ultra" | "max";
export type FpsLimit = 30 | 60 | 0; // 0 = no limit

export interface Settings {
  master: number; // 0..1
  music: number;
  voice: number;
  effects: number;
  graphics: GraphicsLevel;
  fps: FpsLimit;
}

/** What each graphics level changes. Everything can change while the game runs. */
export interface GraphicsProfile {
  /** Points of the picture for every point of the screen. */
  pixelRatio: number;
  /** The game may use this part of them when the computer cannot keep up; 1 = never fewer. */
  least: number;
  /** Size of the sharp shadow picture round the hero; 0 = people throw no shadow. */
  shadowSize: number;
  /** Size of the wider picture round it, for people and trees farther away; 0 = only what never moves. */
  wideShadow: number;
  /** Smooth edges. */
  antialias: boolean;
  /** Amount of rice and grass: 1 = as thick as in the opening film. */
  plants: number;
  /** Blades of grass grow this far round the eye, in metres. */
  grass: number;
  /** Small things and people are drawn this much further than usual. */
  sight: number;
  /** Width of the mirror picture on the water; 0 = only the sky is mirrored. */
  mirror: number;
  /** Shade in corners, light that shines into its surroundings, and the colours of a film. */
  shade: boolean;
  glow: boolean;
  /** Steps of the sunbeams and the lamp light through the air; 0 = clear air. */
  air: number;
  /** Steps of a ray from a wet road or a polished floor to what it reflects; 0 = only the sky. */
  floors: number;
  /** The road runs past a rider in a blur. */
  blur: boolean;
  /** So many petals and leaves are in the air at most. */
  petals: number;
}

export const GRAPHICS: Record<GraphicsLevel, GraphicsProfile> = {
  smooth: {
    pixelRatio: 0.7,
    least: 0.7,
    shadowSize: 0,
    wideShadow: 0,
    antialias: false,
    plants: 0.25,
    grass: 0,
    sight: 0.55,
    mirror: 0,
    shade: false,
    glow: false,
    air: 0,
    floors: 0,
    blur: false,
    petals: 40,
  },
  standard: {
    pixelRatio: 1,
    least: 0.7,
    shadowSize: 1536,
    wideShadow: 1536,
    antialias: true,
    plants: 0.65,
    grass: 11,
    sight: 1,
    mirror: 512,
    shade: false,
    glow: true,
    air: 10,
    floors: 16,
    blur: true,
    petals: 110,
  },
  ultra: {
    pixelRatio: 1.15,
    least: 0.8,
    shadowSize: 2048,
    wideShadow: 2048,
    antialias: true,
    plants: 1,
    grass: 21,
    sight: 1.3,
    mirror: 768,
    shade: true,
    glow: true,
    air: 16,
    floors: 24,
    blur: true,
    petals: 180,
  },
  max: {
    pixelRatio: 1.5,
    least: 1,
    shadowSize: 3072,
    wideShadow: 4096,
    antialias: true,
    plants: 1,
    grass: 32,
    sight: 1.7,
    mirror: 1280,
    shade: true,
    glow: true,
    air: 24,
    floors: 36,
    blur: true,
    petals: 260,
  },
};

const DEFAULTS: Settings = {
  master: 0.9,
  music: 0.6,
  voice: 1,
  effects: 0.8,
  graphics: "standard",
  fps: 60,
};
const KEY = "tpl.settings";

type Listener = (s: Settings) => void;

/**
 * Keeps the player's settings and saves them in the browser (localStorage).
 * Other classes subscribe to hear about changes (Observer pattern).
 */
export class SettingsManager {
  private static instance: SettingsManager | null = null;
  static get(): SettingsManager {
    if (!SettingsManager.instance)
      SettingsManager.instance = new SettingsManager();
    return SettingsManager.instance;
  }

  private settings: Settings;
  private readonly listeners = new Set<Listener>();

  private constructor() {
    let saved: Partial<Settings> = {};
    try {
      saved = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    } catch {
      saved = {};
    }
    this.settings = { ...DEFAULTS, ...saved };
  }

  get value(): Settings {
    return this.settings;
  }

  update(change: Partial<Settings>): void {
    this.settings = { ...this.settings, ...change };
    localStorage.setItem(KEY, JSON.stringify(this.settings));
    this.listeners.forEach((l) => l(this.settings));
  }

  reset(): void {
    this.update(DEFAULTS);
  }

  /** Returns a function that stops listening. */
  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
}
