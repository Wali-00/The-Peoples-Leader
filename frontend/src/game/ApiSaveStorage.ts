import { ApiClient } from './ApiClient';
import type { SaveData, SaveStorage } from './SaveManager';

type Details = Record<string, Pick<SaveData, 'mission' | 'hero' | 'missions'> | undefined>;

/**
 * Keeps saves in MySQL through the Spring Boot API, one list per player.
 * Same interface as LocalSaveStorage, so the game does not care which one
 * is used (Strategy pattern).
 */
export class ApiSaveStorage implements SaveStorage {
  private readonly playerId: number;

  constructor(playerId: number) {
    this.playerId = playerId;
  }

  /** The server has no room for money, clothes and the step of a mission; the browser keeps them. */
  private get details(): Details {
    try {
      return JSON.parse(localStorage.getItem(this.key) ?? '{}') as Details;
    } catch {
      return {};
    }
  }

  private get key(): string {
    return `tpl.saves.${this.playerId}`;
  }

  private get path(): string {
    return `/api/players/${this.playerId}/saves`;
  }

  async list(): Promise<SaveData[]> {
    const saves = await ApiClient.request<SaveData[]>('GET', this.path);
    const { details } = this;
    return saves.map((save) => {
      const more = details[save.name.toLowerCase()];
      // meanwhile he may have saved under this name on another computer
      return more?.mission === save.mission ? { ...save, hero: more.hero, missions: more.missions } : save;
    });
  }

  async write(save: SaveData): Promise<void> {
    // The server finds an old save with the same name and overwrites it.
    await ApiClient.request('POST', this.path, {
      name: save.name,
      chapter: save.chapter,
      mission: save.mission,
      player: save.player,
    });
    const { mission, hero, missions } = save;
    const all = { ...this.details, [save.name.toLowerCase()]: { mission, hero, missions } };
    localStorage.setItem(this.key, JSON.stringify(all));
  }

  async remove(id: string): Promise<void> {
    await ApiClient.request('DELETE', `${this.path}/${id}`);
  }
}
