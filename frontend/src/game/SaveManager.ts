import type { HeroState } from "./heroStore";
import type { MissionProgress } from "./missionStore";

/** Everything needed to continue the game from where it was saved. */
export interface SaveData {
  id: string;
  name: string;
  chapter: number;
  mission: number;
  /** Player position and facing in the world. */
  player: { x: number; y: number; z: number; rotY: number };
  /** Money and looks. Older saves do not have it. */
  hero?: HeroState;
  /** How far he is with the missions of ভালোপুর. */
  missions?: MissionProgress;
  savedAt: string; // ISO date
}

/**
 * Where saves are kept: the browser (LocalSaveStorage) or the
 * Spring Boot server (ApiSaveStorage). The rest of the game does not
 * change when we switch (Strategy pattern).
 */
export interface SaveStorage {
  list(): Promise<SaveData[]>;
  write(save: SaveData): Promise<void>;
  remove(id: string): Promise<void>;
}

export class LocalSaveStorage implements SaveStorage {
  private readonly key = 'tpl.saves';

  private read(): SaveData[] {
    try {
      return JSON.parse(localStorage.getItem(this.key) ?? '[]') as SaveData[];
    } catch {
      return [];
    }
  }

  async list(): Promise<SaveData[]> {
    return this.read().sort((a, b) => b.savedAt.localeCompare(a.savedAt));
  }

  async write(save: SaveData): Promise<void> {
    const all = this.read().filter((s) => s.id !== save.id);
    all.push(save);
    localStorage.setItem(this.key, JSON.stringify(all));
  }

  async remove(id: string): Promise<void> {
    localStorage.setItem(this.key, JSON.stringify(this.read().filter((s) => s.id !== id)));
  }
}

/** The game talks to this class only, never to the storage directly. */
export class SaveManager {
  private static instance: SaveManager | null = null;
  static get(): SaveManager {
    if (!SaveManager.instance) SaveManager.instance = new SaveManager(new LocalSaveStorage());
    return SaveManager.instance;
  }

  private storage: SaveStorage;

  constructor(storage: SaveStorage) {
    this.storage = storage;
  }

  /** Switches where saves go (browser when offline, server when logged in). */
  useStorage(storage: SaveStorage): void {
    this.storage = storage;
  }

  list(): Promise<SaveData[]> {
    return this.storage.list();
  }

  /** Saving with a name that already exists overwrites that save. */
  async save(name: string, state: Omit<SaveData, 'id' | 'name' | 'savedAt'>): Promise<SaveData> {
    const clean = name.trim() || 'Untitled';
    const existing = (await this.storage.list()).find((s) => s.name.toLowerCase() === clean.toLowerCase());
    const data: SaveData = {
      ...state,
      id: existing?.id ?? crypto.randomUUID(),
      name: clean,
      savedAt: new Date().toISOString(),
    };
    await this.storage.write(data);
    return data;
  }

  delete(id: string): Promise<void> {
    return this.storage.remove(id);
  }
}
