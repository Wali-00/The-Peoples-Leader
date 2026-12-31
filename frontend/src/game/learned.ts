/** The keys that are explained: sit down, get up from bed, get on the bicycle, ride it... */
export type Skill = "sit" | "rise" | "mount" | "cycle" | "call" | "guest" | "fetch" | "dig" | "strike" | "row" | "haul" | "nail" | "balance" | "shove";

const KEY = "tpl.learned";
/** Without these he cannot go on, so they are explained until he has used them once. */
const NEEDED = new Set<Skill>(["rise", "mount", "call", "fetch", "dig"]);
/** The others are only shown for so many seconds, even if he never uses them. */
const LONG = 8;

const known = new Set<string>(
  (localStorage.getItem(KEY) ?? "").split(",").filter(Boolean),
);
/** How long each explanation was on the screen, and when it was there last, in seconds. */
const read = new Map<Skill, { long: number; last: number }>();

/** The player has already done this once, so nobody explains it to him again. */
export function learn(skill: Skill): void {
  if (known.has(skill)) return;
  known.add(skill);
  localStorage.setItem(KEY, [...known].join(","));
}

/** The words that explain a key: only once in the whole game. Asked for with every picture. */
export function explain(skill: Skill, words: string): string | null {
  if (known.has(skill)) return null;
  if (NEEDED.has(skill)) return words;
  const now = performance.now() / 1000;
  const { long, last } = read.get(skill) ?? { long: 0, last: now };
  const seen = now - last < 0.5 ? long + now - last : long;
  read.set(skill, { long: seen, last: now });
  if (seen > LONG) learn(skill);
  return words;
}

/** A new game explains everything again: perhaps somebody else plays. */
export function forgetAll(): void {
  known.clear();
  read.clear();
  localStorage.removeItem(KEY);
}
