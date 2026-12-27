import type { Game } from "../../engine/Game";
import type { Character } from "../../entities/Character";
import type { Mood } from "../../entities/Face";
import type { Screen } from "../ShopVisit";
import { Film, type Line } from "./Film";

/** Her face stays like this for a moment after the last word, in seconds. */
const AFTER = 0.8;

/** Somebody says something while the player goes on playing. */
export class Calls {
  private readonly who: Character;
  private readonly film: Film;
  /** Seconds until he has finished; null = he is silent. */
  private left: number | null = null;
  private words = false;

  constructor(game: Game, screen: Screen, who: Character) {
    this.who = who;
    this.film = new Film(game, screen, [who]);
  }

  get speaking(): boolean {
    return this.left !== null;
  }

  say(line: Line, mood: Mood): void {
    this.film.feel(this.who, mood);
    this.film.speak(this.who, line);
    this.left = line.length + AFTER;
    this.words = true;
  }

  /** A film begins, or the mission is over. */
  stop(): void {
    if (this.left === null) return;
    this.left = null;
    this.film.end();
  }

  /** After everybody moved. */
  finish(dt: number): void {
    if (this.left === null) return;
    this.left -= dt;
    if (this.words && this.left < AFTER - 0.15) {
      this.words = false;
      this.film.silence();
    }
    this.film.finish(dt);
    if (this.left <= 0) this.stop();
  }
}
