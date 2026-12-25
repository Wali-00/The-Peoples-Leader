import type { ClothShop } from "./ClothShop";
import { LitRoom } from "./LitRoom";
import { VerandaShop, verandaSpec } from "./VerandaShop";

const SPEC = verandaSpec(
  "juta",
  /lamp|fan|glass|shoe|shelf|counter|atlas|panel|white|floor|pave/,
);

/** The shoe shop "জয়নাল সু স্টোর": sandals, shoes and sneakers up to the ceiling. */
export class ShoeShop extends VerandaShop {
  /** Walls and wood look like those of the clothes shop, so it uses the same pictures. */
  static async load(twin: Promise<ClothShop>): Promise<ShoeShop> {
    const [files, cloth] = await Promise.all([LitRoom.fetch(SPEC.file), twin]);
    return new ShoeShop(SPEC, files, cloth);
  }

  protected furnish(box: ReturnType<LitRoom["solid"]>): void {
    // three steps full of shoes
    box(-3.1, -1.44, -3.64, -1.6, 0.36);
    box(-3.1, -1.96, -3.64, -1.6, 0.6);
    box(-3.1, -2.48, -3.64, -1.6, 0.85);
    // tables in the side doors, and boxes beside the middle one
    box(-2.62, -1.42, -0.98, -0.42, 0.72);
    box(1.36, 2.72, -0.92, -0.3, 0.72);
    box(0.5, 0.9, -0.92, -0.34, 0.72);
    box(2.78, 3.1, -2.46, -0.86, 2.1, 1.22); // boards on the right wall
    for (const [x, z] of [
      [2.4, -1.62],
      [1.75, -2.05],
    ])
      box(x - 0.17, x + 0.17, z - 0.17, z + 0.17, 0.46); // stools
    // slippers on their rods
    box(-2.9, -1.1, 1.86, 1.96, 1.98, 1.2);
    box(1.26, 3.04, 1.86, 1.96, 1.98, 1.2);
  }
}
