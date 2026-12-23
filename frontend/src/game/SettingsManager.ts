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

/** What each graphics level changes in the renderer. */
export interface GraphicsProfile {
  pixelRatio: number;
  shadows: boolean;
  shadowSize: number;
  antialias: boolean;
  /** Amount of rice and grass: 1 = as thick as in the opening film. */
  plants: number;
}

export const GRAPHICS: Record<GraphicsLevel, GraphicsProfile> = {
  smooth: {
    pixelRatio: 0.75,
    shadows: false,
    shadowSize: 512,
    antialias: false,
    plants: 0.35,
  },
  standard: {
    pixelRatio: 1,
    shadows: true,
    shadowSize: 2048,
    antialias: true,
    plants: 0.7,
  },
  ultra: {
    pixelRatio: 1.5,
    shadows: true,
    shadowSize: 2048,
    antialias: true,
    plants: 1,
  },
  max: {
    pixelRatio: 2,
    shadows: true,
    shadowSize: 4096,
    antialias: true,
    plants: 1,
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
