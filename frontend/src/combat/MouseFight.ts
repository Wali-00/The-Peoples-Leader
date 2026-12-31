import type { Input } from "../engine/Input";
import type { AttackName } from "./attacks";

/** What the left button says: one click, two quick clicks, or pressed and held. */
export type Gesture = "click" | "double" | "hold";

/** Pressed for so many seconds, the button is held and not clicked. */
const HELD = 0.22;
/** The second click of two comes so soon after the first one. */
const TWICE = 0.36;

/** Reads clicks, double clicks and long presses of the left button. */
export class Clicks {
  /** Seconds that the button has been down; null = it is up, or its press is already used. */
  private down: number | null = null;
  private sinceClick = Infinity;

  update(dt: number, input: Input): Gesture | null {
    this.sinceClick += dt;
    if (input.wasPressed("MouseLeft")) {
      if (this.sinceClick < TWICE) {
        this.forget();
        return "double";
      }
      this.down = 0;
    }
    if (this.down === null) return null;
    if (!input.isDown("MouseLeft")) {
      this.down = null;
      this.sinceClick = 0;
      return "click";
    }
    this.down += dt;
    if (this.down < HELD) return null;
    this.forget();
    return "hold";
  }

  forget(): void {
    this.down = null;
    this.sinceClick = Infinity;
  }
}

/** One blow that waits for its turn. */
export interface Blow {
  attack: AttackName;
  /** Part of a combo: it follows quickly. */
  quick: boolean;
}

const PUNCHES: AttackName[] = ["jab", "cross", "hook"];
/** The first click has already struck; one of these follows. */
export const COMBOS: AttackName[][] = [
  ["cross", "hook"],
  ["hook", "kick"],
  ["jab", "cross", "kick"],
  ["cross", "jab", "hook"],
  ["jab", "hook", "kick"],
];
/** A click that came too early is forgotten after so many seconds. */
const WAITS = 0.8;

/** One of these, but not the one of just now. */
function another<T>(all: T[], last: T | null): T {
  const others = all.filter((one) => one !== last);
  return others[Math.floor(Math.random() * others.length)];
}

/**
 * Fighting with the mouse. Left button: a click is a punch, every time another one; two quick
 * clicks are a combo, chosen by chance; held it is a kick. The right button blocks while it is held.
 */
export class MouseFight {
  private readonly clicks = new Clicks();
  private blows: Blow[] = [];
  private waited = 0;
  private lastPunch: AttackName | null = null;
  private lastCombo: AttackName[] | null = null;

  /** Call it with every picture of a fight. */
  update(dt: number, input: Input): void {
    this.waited += dt;
    if (this.waited > WAITS && !this.blows[0]?.quick) this.blows = [];
    if (input.wasPressed("MouseRight")) this.blows = [];
    const said = this.clicks.update(dt, input);
    // a combo runs to its end; only the block stops it
    if (!said || this.blows[0]?.quick) return;
    this.waited = 0;
    if (said === "hold") this.blows = [{ attack: "kick", quick: false }];
    else if (said === "click") {
      this.lastPunch = another(PUNCHES, this.lastPunch);
      this.blows = [{ attack: this.lastPunch, quick: false }];
    } else {
      this.lastCombo = another(COMBOS, this.lastCombo);
      this.blows.push(...this.lastCombo.map((attack) => ({ attack, quick: true })));
    }
  }

  blocks(input: Input): boolean {
    return input.isDown("MouseRight");
  }

  /** The blow whose turn it is; take = he strikes now. */
  next(): Blow | null {
    return this.blows[0] ?? null;
  }

  take(): void {
    this.blows.shift();
    this.waited = 0;
  }

  /** He is hit or falls, or the fight is over. */
  forget(): void {
    this.blows = [];
    this.clicks.forget();
  }
}
