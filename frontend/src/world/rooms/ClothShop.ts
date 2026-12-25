import { LitRoom } from "./LitRoom";
import { VerandaShop, verandaSpec } from "./VerandaShop";

const SPEC = verandaSpec(
  "asha",
  /lamp|fan|glass|pack|shelf|counter|atlas|panel|white|floor|pave/,
);

/** The clothes shop "আশা বস্ত্রালয়" with its veranda, shelves and counter. */
export class ClothShop extends VerandaShop {
  static async load(): Promise<ClothShop> {
    return new ClothShop(SPEC, await LitRoom.fetch(SPEC.file));
  }

  protected furnish(box: ReturnType<LitRoom["solid"]>): void {
    box(-3.1, -1.38, -3.66, -1.58, 0.95); // the white bed
    box(-2.54, -1.5, -0.93, -0.47, 0.8); // sewing machine
    box(0.48, 0.93, -0.88, -0.28, 0.85); // cloth on the floor
    box(1.34, 2.74, -0.9, -0.3, 1); // cloth on the table
    for (const [sx, sz] of [
      [-1.98, -1.28],
      [-1.05, -0.62],
      [2.62, -1.55],
      [1.85, -2.02],
    ])
      box(sx - 0.17, sx + 0.17, sz - 0.17, sz + 0.17, 0.46);
    // lungi and saree on their rods
    box(-2.82, -0.74, 1.86, 1.94, 1.98, 0.98);
    box(1.24, 3.24, 1.86, 1.94, 1.98, 1.02);
  }
}
