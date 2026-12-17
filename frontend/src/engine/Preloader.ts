import { AssetLoader, type CharacterId } from "./AssetLoader";

/**
 * Downloads files before the menu opens, so the game never freezes later.
 * Reports progress from 0 to 1.
 */
export class Preloader {
  private readonly base = import.meta.env.BASE_URL;
  private readonly files: string[];
  private readonly characters: CharacterId[];

  constructor(files: string[], characters: CharacterId[]) {
    this.files = files;
    this.characters = characters;
  }

  async run(onProgress: (p: number) => void): Promise<void> {
    const total = this.files.length + this.characters.length;
    let done = 0;
    const tick = () => onProgress(++done / total);

    const fileJobs = this.files.map((f) =>
      fetch(this.base + f)
        .then((r) => r.blob())
        .catch(() => null) // a missing file should not stop the game
        .finally(tick),
    );
    const modelJobs = this.characters.map((c) =>
      AssetLoader.get()
        .loadCharacter(c)
        .catch(() => null)
        .finally(tick),
    );
    await Promise.all([...fileJobs, ...modelJobs]);
  }
}
