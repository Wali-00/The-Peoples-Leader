import type * as THREE from "three";
import { Kit, type Look } from "../bazaar/Kit";

/** The boards lie so high over the field; seen from above it goes from west to east and from north to south. */
const HIGH = 0.5;
const AREA = { west: -9.2, east: -1.2, north: -67.35, south: -63.9 };
/** At its east end two steps lead up. */
const STEPS = { long: 0.8, north: -66.2, south: -64.8 };
const [BOARDS, CLOTH, STRIPE] = [18, "#1f5a41", "#e6d9b4"];

/** মঞ্চ: the wooden stage on the school field for the speech of a leader. */
export class SpeechStage {
  readonly root: THREE.Group;
  static readonly high = HIGH;

  constructor(surfaces: Record<Look, THREE.Material>, ground: number) {
    const kit = new Kit();
    const { west, east, north, south } = AREA;
    const [long, deep] = [east - west, south - north];
    const [x, z] = [(west + east) / 2, (north + south) / 2];
    const top = ground + HIGH;
    const wide = deep / BOARDS;
    for (let i = 0; i < BOARDS; i++)
      kit.box("wood", [long, 0.045, wide - 0.008], [x, top - 0.0225, north + (i + 0.5) * wide], i % 3 ? "#8f6a40" : "#80603a");
    kit.box("wood", [long, 0.06, 0.05], [x, top - 0.075, south - 0.03], "#6f4c2a");
    // cloth hangs round it down to the ground, in small folds
    const low = HIGH + 0.08;
    const hang = (at: [number, number, number], size: [number, number, number], stripe: [number, number, number]) => {
      kit.box("paint", size, at, CLOTH);
      kit.box("paint", stripe, [at[0], top - 0.1, at[2]], STRIPE);
    };
    const folds = Math.round(long / 0.16);
    for (let i = 0; i < folds; i++) {
      const out = i % 2 ? 0.012 : 0;
      const at = west + ((i + 0.5) * long) / folds;
      hang([at, top - 0.03 - low / 2, south + 0.012 + out], [long / folds, low, 0.014], [long / folds, 0.035, 0.018]);
    }
    for (const [side, way] of [[west, -1], [east, 1]] as const)
      hang([side + way * 0.012, top - 0.03 - low / 2, z], [0.014, low, deep], [0.018, 0.035, deep]);
    const count = 2;
    for (let i = 0; i < count; i++) {
      const high = (HIGH * (count - i)) / (count + 1);
      const at = east + 0.03 + ((i + 0.5) * STEPS.long) / count;
      const middle = (STEPS.north + STEPS.south) / 2;
      kit.box("wood", [STEPS.long / count, 0.05, STEPS.south - STEPS.north], [at, ground + high - 0.025, middle], "#8f6a40");
      kit.box("wood", [0.03, high + 0.05, STEPS.south - STEPS.north - 0.06], [at + STEPS.long / count / 2 - 0.03, ground + high / 2 - 0.05, middle], "#6f4c2a");
    }
    this.root = kit.build(surfaces);
    this.root.visible = false;
  }

  /** So much higher than the field one stands here. */
  over(x: number, z: number): number {
    const { west, east, north, south } = AREA;
    if (!this.root.visible || x < west || z < north || z > south) return 0;
    if (x <= east) return HIGH;
    if (z < STEPS.north || z > STEPS.south) return 0;
    return HIGH * Math.max(0, 1 - (x - east) / (STEPS.long + 0.15));
  }
}
