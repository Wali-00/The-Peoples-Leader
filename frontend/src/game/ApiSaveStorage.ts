import { ApiClient } from './ApiClient';
import type { SaveData, SaveStorage } from './SaveManager';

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

  private get path(): string {
    return `/api/players/${this.playerId}/saves`;
  }

  list(): Promise<SaveData[]> {
    return ApiClient.request<SaveData[]>('GET', this.path);
  }

  async write(save: SaveData): Promise<void> {
    // The server finds an old save with the same name and overwrites it.
    await ApiClient.request('POST', this.path, {
      name: save.name,
      chapter: save.chapter,
      mission: save.mission,
      player: save.player,
    });
  }

  async remove(id: string): Promise<void> {
    await ApiClient.request('DELETE', `${this.path}/${id}`);
  }
}
