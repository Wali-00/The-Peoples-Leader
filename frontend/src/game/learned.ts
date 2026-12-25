/** What the player has already done once, so nobody explains it to him again. */
export type Skill = "getup" | "sit" | "cycle";

const KEY = "tpl.learned";

const known = new Set<string>(
  (localStorage.getItem(KEY) ?? "").split(",").filter(Boolean),
);

export const hasLearned = (skill: Skill): boolean => known.has(skill);

export function learn(skill: Skill): void {
  if (known.has(skill)) return;
  known.add(skill);
  localStorage.setItem(KEY, [...known].join(","));
}
