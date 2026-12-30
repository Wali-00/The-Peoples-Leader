import * as THREE from "three";
import { HeldSheet, flat, picture } from "./HeldSheet";
import { HAND, INK, sheet } from "./paper";

/** Closed, metres: from its lower edge to the upper one, how thick, how wide. */
const [LONG, THICK, WIDE] = [0.33, 0.02, 0.24];
/** The page with the account, when somebody reads it. */
export const ACCOUNT = { wide: 0.23, high: 0.32 };

/** The file about the bank of the river: whoever reads it knows where forty lakh taka have gone. */
export class DamFile extends HeldSheet {
  readonly thick = THICK;

  constructor() {
    const page = new THREE.Mesh(
      new THREE.PlaneGeometry(ACCOUNT.wide, ACCOUNT.high),
      new THREE.MeshStandardMaterial({ map: account(), roughness: 0.9 }),
    );
    // nothing is written on its back
    const back = new THREE.MeshStandardMaterial({ color: "#e2d6b8", roughness: 0.95, side: THREE.BackSide });
    page.add(new THREE.Mesh(page.geometry, back));
    page.castShadow = true;
    super(LONG, page);
    const body = flat([LONG, WIDE], THICK, cover());
    body.position.set(LONG / 2, THICK / 2, 0);
    body.castShadow = true;
    this.root.add(body);
    this.hide();
  }

  /** It lies on its back; whoever stands on its +Z side can read it. */
  layDown(x: number, y: number, z: number, turned = 0): void {
    this.fold();
    this.root.position.set(x, y, z + LONG / 2);
    this.root.rotation.set(0, Math.PI / 2 + turned, 0);
  }
}

/** The cover; its upper edge is at the end that is far from the hand. */
export function cover(empty = false): THREE.CanvasTexture {
  return picture(1024, 745, "#b98a4e", (c) => {
    c.translate(512, 372);
    c.rotate(Math.PI / 2);
    for (let i = 0; i < 240; i++) {
      c.fillStyle = i % 2 ? "rgba(70,45,20,0.08)" : "rgba(255,235,200,0.09)";
      c.fillRect(-372 + ((i * 131) % 745), -512 + ((i * 197) % 1024), 30 + (i % 7) * 9, 2);
    }
    // the red tape of the office
    c.fillStyle = "#9c2f26";
    c.fillRect(-372, 250, 745, 26);
    c.fillStyle = "#f1e6cb";
    c.fillRect(-280, -330, 560, 330);
    c.strokeStyle = c.fillStyle = "#2a2118";
    c.lineWidth = 5;
    c.strokeRect(-264, -314, 528, 298);
    c.textAlign = "center";
    c.font = `600 40px ${HAND}`;
    c.fillText("ভালোপুর ইউনিয়ন পরিষদ", 0, -252);
    c.font = `700 92px ${HAND}`;
    c.fillText("নদীর বাঁধ", 0, -146);
    c.font = `700 54px ${HAND}`;
    c.fillText("৪০,০০,০০০ টাকা", 0, -56);
    if (!empty) return;
    c.fillStyle = "#8d1f18";
    c.font = `700 84px ${HAND}`;
    c.fillText("ফাইল নাই", 0, 150);
  });
}

function account(): THREE.CanvasTexture {
  return sheet(736, 1024, (c) => {
    c.fillStyle = "#1f1a14";
    c.textAlign = "center";
    c.font = `700 62px ${HAND}`;
    c.fillText("নদীর বাঁধ মেরামত", 368, 112);
    c.fillRect(60, 142, 616, 4);
    c.textAlign = "left";
    c.font = `600 44px ${HAND}`;
    const lines: [string, string][] = [
      ["বরাদ্দ", "৪০,০০,০০০ টাকা"],
      ["বালুর বস্তা", "কেনা হয় নাই"],
      ["মাটি কাটা", "হয় নাই"],
      ["কাজ শেষ", "০ ভাগ"],
    ];
    lines.forEach(([what, how], i) => {
      const y = 232 + i * 92;
      c.fillStyle = "#1f1a14";
      c.fillText(what, 64, y);
      c.fillStyle = INK;
      c.fillText(how, 330, y);
      c.fillStyle = "rgba(31,26,20,0.35)";
      c.fillRect(60, y + 22, 616, 2);
    });
    c.fillStyle = "#8d1f18";
    c.textAlign = "center";
    c.font = `700 54px ${HAND}`;
    c.fillText("সব টাকা নিয়েছে", 368, 690);
    c.fillStyle = INK;
    c.font = `700 80px ${HAND}`;
    c.fillText("মতি সর্দার", 368, 796);
    c.strokeStyle = "#8d1f18";
    c.lineWidth = 7;
    c.beginPath();
    c.ellipse(368, 768, 230, 74, -0.04, 0, 7);
    c.stroke();
  });
}
