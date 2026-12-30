import * as THREE from "three";
import { HeldThing, picture } from "./HeldSheet";

const [LONG, THICK, WIDE] = [0.21, 0.028, 0.105];

/** A thick brown envelope with two lakh taka in it; nothing is written on it. */
export class Envelope extends HeldThing {
  constructor() {
    super(LONG);
    const map = picture(512, 256, "#9a6a35", (c) => {
      c.strokeStyle = "rgba(80,52,22,0.55)";
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(4, 4);
      c.lineTo(256, 118);
      c.lineTo(508, 4);
      c.stroke();
      for (let i = 0; i < 260; i++) {
        c.fillStyle = i % 2 ? "rgba(70,45,20,0.09)" : "rgba(255,235,200,0.1)";
        c.fillRect(Math.random() * 512, Math.random() * 256, 6 + Math.random() * 24, 1);
      }
    });
    const paper = new THREE.MeshStandardMaterial({ map, roughness: 0.85 });
    const edge = new THREE.MeshStandardMaterial({ color: "#8a5c2c", roughness: 0.9 });
    // fuller in its middle than at its edges
    const shape = new THREE.BoxGeometry(LONG, THICK, WIDE, 10, 1, 6);
    const at = shape.attributes.position;
    for (let i = 0; i < at.count; i++) {
      const full = (1 - (at.getX(i) / (LONG / 2)) ** 4) * (1 - (at.getZ(i) / (WIDE / 2)) ** 4);
      at.setY(i, Math.sign(at.getY(i)) * (THICK / 2) * (0.35 + 0.65 * full));
    }
    shape.computeVertexNormals();
    const body = new THREE.Mesh(shape, [edge, edge, paper, paper, edge, edge]);
    body.position.set(LONG / 2, THICK / 2, 0);
    body.castShadow = true;
    this.root.add(body);
    this.hide();
  }

  show(): void {
    this.root.visible = true;
  }

  get thick(): number {
    return THICK * 0.8;
  }
}
