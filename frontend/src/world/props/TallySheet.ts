import type * as THREE from "three";
import { freeMemory } from "../../engine/freeMemory";
import { foldedPage } from "./HeldSheet";
import { HAND, INK, sheet } from "./paper";

/** The paper with the result of the election, which the teacher reads aloud. */
export class TallySheet {
  readonly size = { wide: 0.21, high: 0.297 };
  readonly root: THREE.Mesh;

  constructor() {
    const map = sheet(420, 594, (c) => {
      c.textAlign = "center";
      c.fillStyle = "#33291a";
      c.font = `700 40px ${HAND}`;
      c.fillText("ফলাফল", 210, 70);
      c.font = `600 22px ${HAND}`;
      c.fillText("ভালোপুর ইউনিয়ন পরিষদ নির্বাচন", 210, 108);
      c.strokeStyle = "#33291a";
      for (let i = 0; i < 5; i++) c.strokeRect(40, 150 + i * 62, 340, 62);
      c.strokeStyle = INK;
      c.lineWidth = 3;
      for (let i = 0; i < 3; i++)
        for (const [from, long] of [[60, 130], [270, 80]]) {
          c.beginPath();
          for (let x = 0; x <= long; x += 4) c.lineTo(from + x, 245 + i * 62 + Math.sin(x * 0.5 + i) * 7);
          c.stroke();
        }
    });
    this.root = foldedPage(this.size, map);
    this.root.visible = false;
    this.root.userData.moves = true;
  }

  dispose(): void {
    freeMemory(this.root);
  }
}
