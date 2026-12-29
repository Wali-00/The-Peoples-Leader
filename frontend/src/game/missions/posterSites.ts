import * as THREE from "three";
import type { Mood } from "../../entities/Face";
import { POSTER, type Pasted } from "../../world/props/FalsePoster";
import type { Point } from "../../world/valopur/plan";
import type { Line } from "./Film";
import { SAYS } from "./posterLines";

/** Who stands beside a poster when Shanto comes. */
export type Bystander = "teacher" | "teaman" | "mitu" | "villager" | "mother" | "headman";

/** One wall with a poster, and what is said there. */
export interface PosterSite {
  who: Bystander;
  place: string;
  hint: string;
  pasted: Pasted;
  /** Where somebody stands who reads it: metres out of the wall, metres to his right. */
  at(out: number, right: number): Point;
  /** The one beside it stands on this side of him: 1 = right, -1 = left. */
  side: 1 | -1;
  parts: [who: "guest" | "shanto", line: Line, speaks: Mood, listens: Mood][];
}

/** A poster on a wall that looks this way (an angle as for rotation.y). */
function site(
  who: Bystander,
  place: string,
  hint: string,
  [x, y, z]: [number, number, number],
  turned: number,
  askew: number,
  side: 1 | -1,
  parts: PosterSite["parts"],
): PosterSite {
  const [nx, nz] = [Math.sin(turned), Math.cos(turned)];
  return {
    who,
    place,
    hint,
    side,
    parts,
    pasted: { at: new THREE.Vector3(x, y, z), turned, askew },
    at: (out, right) => [x + nx * out + nz * right, z + nz * out - nx * right],
  };
}

const HINT = "এই পোস্টারটা ছিঁড়তে লাল চিহ্নের কাছে যাও";

/** The six posters of the first step; the first one hangs at the school since the last mission. */
export const POSTER_SITES: PosterSite[] = [
  site("teacher", "স্কুলের দেয়াল", HINT, [POSTER.x, POSTER.y, POSTER.z], 0, 0.035, 1, [
    ["guest", SAYS.teacher, "calm", "happy"],
  ]),
  site("teaman", "চায়ের দোকানের পাশে", HINT, [21.45, 1.62, -1.9], -Math.PI / 2, -0.03, -1, [
    ["guest", SAYS.teaman, "angry", "happy"],
  ]),
  site("mitu", "মিতুর বাড়ি", HINT, [-49.03, 1.62, 30.5], -Math.PI / 2, 0.02, 1, [
    ["guest", SAYS.wall, "angry", "calm"],
  ]),
  site("villager", "ইউনিয়ন পরিষদের দেয়াল", HINT, [27.46, 1.62, -37.8], -Math.PI / 2, -0.04, -1, [
    ["guest", SAYS.doubt, "doubtful", "sad"],
  ]),
  site("mother", "খোকার মায়ের বাড়ি", HINT, [-49.86, 1.62, 61.9], -Math.PI / 2, 0.03, 1, [
    ["guest", SAYS.mother, "worried", "sad"],
    ["shanto", SAYS.answer, "calm", "happy"],
  ]),
  site("headman", "মাতব্বর বাড়ি", HINT, [4.25, 1.62, 33.96], 0, -0.025, 1, [
    ["guest", SAYS.headman, "calm", "calm"],
  ]),
];
